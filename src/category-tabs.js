import { glideFromOffset } from './animation-timing.js';
import { select } from './element-helpers.js';
import { escapeHtml } from './html-escaping.js';
import { enableRowReordering, findItemToFollow } from './list-reordering.js';
import { saveSettings, settings } from './machine-settings.js';
import { closeMenu, showMenu } from './popup-menu.js';
import { renderProgressSummary } from './progress-summary.js';
import { moveTasksToCategory } from './task-actions.js';
import { closeDetail, isBeingEdited, tasksActedOnFrom } from './task-detail-panel.js';
import { endTaskDrag, getDraggedTask, renderTaskList } from './task-list-view.js';
import { categoryIndex, createId, getCategory, idBeforeIndex, lastIdOf, recordChange, state } from './task-store.js';
import { showToast } from './toast.js';
import { refreshAfterChange } from './view-refresh.js';

const CATEGORY_ICONS = ['💼', '🏠', '📚', '🏡', '💪', '🎨', '🛒', '✈️', '💡', '🎯', '🌱', '💰', '🧘', '🎮', '🍳', '❤️', '🐾', '📝'];
const NEW_LIST_ICON_OFFSET = 4;
const TAB_GLIDE_MS = 380;
const TAB_EDGE_SCROLL_ZONE_PX = 30;
const TAB_EDGE_SCROLL_STEP_PX = 8;
const CATEGORY_TAB_SELECTOR = '.tab[data-id]';

const tabsElement = select('#tabs');
let categoryReordering = null;

export function renderTabs() {
  const renameInput = tabsElement.querySelector('input');
  if (renameInput && isBeingEdited(renameInput)) return;
  tabsElement.innerHTML = state.categories.map((category) => `
    <button class="tab ${category.id === settings.activeCategoryId ? 'active' : ''}" data-id="${category.id}" draggable="true" title="Drag to reorder · right-click for options">
      <span class="emoji">${category.icon}</span><span class="name">${escapeHtml(category.name)}</span><span class="count"></span>
    </button>`).join('') + `<button class="tab add" title="New category">+</button>`;

  tabsElement.querySelectorAll(CATEGORY_TAB_SELECTOR).forEach((tab) => {
    tab.onclick = () => selectCategory(tab.dataset.id);
    tab.ondblclick = () => startRenamingCategory(tab.dataset.id);
    tab.oncontextmenu = (event) => { event.preventDefault(); showCategoryMenu(tab.dataset.id, tab); };
  });
  tabsElement.querySelector('.tab.add').onclick = addCategory;
  tabsElement.querySelector('.tab.active')?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
}
function moveCategoryAfter(id, afterCategoryId) {
  const leftBeforeMove = new Map([...tabsElement.querySelectorAll(CATEGORY_TAB_SELECTOR)].map((tab) => [tab.dataset.id, tab.getBoundingClientRect().left]));
  recordChange({ type: 'categoryMoved', categoryId: id, afterCategoryId });
  refreshTabsAfterChange();
  tabsElement.querySelectorAll(CATEGORY_TAB_SELECTOR).forEach((tab) => {
    glideFromOffset(tab, 'X', leftBeforeMove.get(tab.dataset.id) - tab.getBoundingClientRect().left, TAB_GLIDE_MS);
  });
}
export const clearTabDropIntoMarks = () => tabsElement.querySelectorAll('.tab.drop-into').forEach((tab) => tab.classList.remove('drop-into'));
function scrollTabsNearEdges(event) {
  const tabsRect = tabsElement.getBoundingClientRect();
  if (event.clientX < tabsRect.left + TAB_EDGE_SCROLL_ZONE_PX) tabsElement.scrollLeft -= TAB_EDGE_SCROLL_STEP_PX;
  if (event.clientX > tabsRect.right - TAB_EDGE_SCROLL_ZONE_PX) tabsElement.scrollLeft += TAB_EDGE_SCROLL_STEP_PX;
}
const findTaskDropTab = (event) => {
  const tab = event.target.closest(CATEGORY_TAB_SELECTOR);
  return tab && tab.dataset.id !== getDraggedTask().categoryId ? tab : null;
};

function enableTaskDropIntoTabs() {
  tabsElement.addEventListener('dragover', (event) => {
    if (!getDraggedTask()) return;
    clearTabDropIntoMarks();
    const tab = findTaskDropTab(event); if (!tab) return;
    event.preventDefault();
    tab.classList.add('drop-into');
  });
  tabsElement.addEventListener('dragleave', (event) => {
    if (getDraggedTask() && !tabsElement.contains(event.relatedTarget)) clearTabDropIntoMarks();
  });
  tabsElement.addEventListener('drop', (event) => {
    if (!getDraggedTask()) return;
    event.preventDefault();
    const taskIds = tasksActedOnFrom(getDraggedTask().id);
    const categoryId = findTaskDropTab(event).dataset.id;
    endTaskDrag();
    moveTasksToCategory(taskIds, categoryId);
  });
}

export function initCategoryTabs() {
  categoryReordering = enableRowReordering({
    list: tabsElement,
    rowSelector: CATEGORY_TAB_SELECTOR,
    getItems: () => state.categories,
    findItem: getCategory,
    onReorder: (category, dropTarget) => moveCategoryAfter(category.id, findItemToFollow(state.categories, category, dropTarget)?.id ?? null),
  });
  enableTaskDropIntoTabs();
  tabsElement.addEventListener('dragover', (event) => {
    if (getDraggedTask() || categoryReordering.getDraggedItem()) scrollTabsNearEdges(event);
  });
}
export function selectCategory(id) {
  if (settings.activeCategoryId === id) return;
  settings.activeCategoryId = id;
  saveSettings();
  closeDetail();
  renderTabs();
  renderTaskList();
  renderProgressSummary();
}
function addCategory() {
  const category = { id: createId(), name: 'New list', icon: CATEGORY_ICONS[(state.categories.length + NEW_LIST_ICON_OFFSET) % CATEGORY_ICONS.length] };
  recordChange({ type: 'categoryAdded', category, afterCategoryId: lastIdOf(state.categories) });
  settings.activeCategoryId = category.id;
  saveSettings();
  refreshAfterChange({ tabs: true });
  startRenamingCategory(category.id);
}
function startRenamingCategory(id) {
  const nameElement = tabsElement.querySelector(`.tab[data-id="${id}"] .name`);
  const alreadyRenaming = !nameElement;
  if (alreadyRenaming) return;
  const nameWhenRenameStarted = getCategory(id).name;
  const input = document.createElement('input');
  input.value = nameWhenRenameStarted;
  nameElement.replaceWith(input);
  input.focus(); input.select();
  const finish = (keepTypedName) => {
    const typedName = input.value.trim();
    if (keepTypedName && typedName && typedName !== nameWhenRenameStarted) recordChange({ type: 'categoryUpdated', categoryId: id, fields: { name: typedName } });
    refreshTabsAfterChange();
  };
  input.onkeydown = (event) => {
    if (event.key === 'Enter') input.blur();
    if (event.key === 'Escape') { input.onblur = null; finish(false); }
  };
  input.onblur = () => finish(true);
  input.onclick = (event) => event.stopPropagation();
}
function createIconPicker(category) {
  const container = document.createElement('div');
  container.innerHTML = `<div class="menu-label">Icon</div><div class="emoji-grid">${CATEGORY_ICONS.map((icon) => `<button>${icon}</button>`).join('')}</div>`;
  container.querySelectorAll('.emoji-grid button').forEach((button) => button.onclick = () => {
    recordChange({ type: 'categoryUpdated', categoryId: category.id, fields: { icon: button.textContent } });
    refreshTabsAfterChange();
    closeMenu();
  });
  return container;
}
function showCategoryMenu(id, anchor) {
  const category = getCategory(id);
  const index = categoryIndex(id);
  const isFirst = index === 0;
  const isLast = index === state.categories.length - 1;
  showMenu(anchor, [
    { icon: '✏️', label: 'Rename', onClick: () => startRenamingCategory(id) },
    { icon: '⬅️', label: 'Move left', disabled: isFirst, onClick: () => moveCategoryAfter(id, idBeforeIndex(state.categories, index - 1)) },
    { icon: '➡️', label: 'Move right', disabled: isLast, onClick: () => moveCategoryAfter(id, state.categories[index + 1].id) },
    { custom: () => createIconPicker(category) },
    { separator: true },
    { icon: '🗑️', label: 'Delete list', danger: true, disabled: state.categories.length <= 1, onClick: () => deleteCategory(id) },
  ]);
}
function deleteCategory(id) {
  const index = categoryIndex(id);
  const removedCategory = state.categories[index];
  const removedTasks = state.tasks.filter((task) => task.categoryId === id);
  const afterCategoryId = idBeforeIndex(state.categories, index);
  recordChange({ type: 'categoryDeleted', categoryId: id });
  if (settings.activeCategoryId === id) { settings.activeCategoryId = state.categories[Math.max(0, index - 1)].id; saveSettings(); }
  closeDetail();
  refreshAfterChange({ tabs: true });
  showToast(`Deleted “${removedCategory.name}”`, () => {
    recordChange({ type: 'categoryAdded', category: removedCategory, afterCategoryId });
    removedTasks.forEach((task) => recordChange({ type: 'taskAdded', task, afterTaskId: lastIdOf(state.tasks) }));
    settings.activeCategoryId = removedCategory.id;
    saveSettings();
    refreshAfterChange({ tabs: true });
  });
}
function refreshTabsAfterChange() {
  renderTabs();
  renderProgressSummary();
}
