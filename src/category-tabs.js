import { glideFromOffset } from './animation-timing.js';
import { select } from './element-helpers.js';
import { escapeHtml } from './html-escaping.js';
import { saveSettings, settings } from './machine-settings.js';
import { closeMenu, showMenu } from './popup-menu.js';
import { renderProgressSummary } from './progress-summary.js';
import { moveTaskToCategory } from './task-actions.js';
import { closeDetail, isBeingEdited } from './task-detail-panel.js';
import { endTaskDrag, getDraggedTask, renderTaskList } from './task-list-view.js';
import { categoryIndex, createId, getCategory, idBeforeIndex, lastIdOf, recordChange, state } from './task-store.js';
import { showToast } from './toast.js';
import { refreshAfterChange } from './view-refresh.js';

const CATEGORY_ICONS = ['💼', '🏠', '📚', '🏡', '💪', '🎨', '🛒', '✈️', '💡', '🎯', '🌱', '💰', '🧘', '🎮', '🍳', '❤️', '🐾', '📝'];
const NEW_LIST_ICON_OFFSET = 4;
const TAB_GLIDE_MS = 380;
const TAB_EDGE_SCROLL_ZONE_PX = 30;
const TAB_EDGE_SCROLL_STEP_PX = 8;

export function renderTabs() {
  const tabs = select('#tabs');
  const renameInput = tabs.querySelector('input');
  if (renameInput && isBeingEdited(renameInput)) return;
  tabs.innerHTML = state.categories.map((category) => `
    <button class="tab ${category.id === settings.activeCategoryId ? 'active' : ''}" data-id="${category.id}" draggable="true" title="Drag to reorder · right-click for options">
      <span class="emoji">${category.icon}</span><span class="name">${escapeHtml(category.name)}</span><span class="count"></span>
    </button>`).join('') + `<button class="tab add" id="addCategoryTab" title="New category">+</button>`;

  tabs.querySelectorAll('.tab[data-id]').forEach((tab) => {
    tab.onclick = () => selectCategory(tab.dataset.id);
    tab.ondblclick = () => startRenamingCategory(tab.dataset.id);
    tab.oncontextmenu = (event) => { event.preventDefault(); showCategoryMenu(tab.dataset.id, tab); };
  });
  select('#addCategoryTab').onclick = addCategory;
  tabs.querySelector('.tab.active')?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
}
function moveCategory(id, targetIndex) {
  const currentIndex = categoryIndex(id);
  if (currentIndex < 0) return;
  targetIndex = Math.max(0, Math.min(state.categories.length - 1, targetIndex));
  if (currentIndex === targetIndex) return;
  const leftBeforeMove = new Map([...document.querySelectorAll('.tab[data-id]')].map((tab) => [tab.dataset.id, tab.getBoundingClientRect().left]));
  const otherCategories = state.categories.filter((category) => category.id !== id);
  recordChange({ type: 'categoryMoved', categoryId: id, afterCategoryId: idBeforeIndex(otherCategories, targetIndex) });
  refreshTabsAfterChange();
  document.querySelectorAll('.tab[data-id]').forEach((tab) => {
    const offsetX = (leftBeforeMove.get(tab.dataset.id) ?? 0) - tab.getBoundingClientRect().left;
    glideFromOffset(tab, 'X', offsetX, TAB_GLIDE_MS);
  });
}
let draggedCategoryId = null;
const tabsElement = select('#tabs');
const clearTabDropMarks = () => tabsElement.querySelectorAll('.tab').forEach((tab) => tab.classList.remove('drop-before', 'drop-after', 'dragging'));
export const clearTabDropIntoMarks = () => tabsElement.querySelectorAll('.tab.drop-into').forEach((tab) => tab.classList.remove('drop-into'));
const isInRightHalf = (event, element) => { const rect = element.getBoundingClientRect(); return event.clientX >= rect.left + rect.width / 2; };
function scrollTabsNearEdges(event) {
  const tabsRect = tabsElement.getBoundingClientRect();
  if (event.clientX < tabsRect.left + TAB_EDGE_SCROLL_ZONE_PX) tabsElement.scrollLeft -= TAB_EDGE_SCROLL_STEP_PX;
  if (event.clientX > tabsRect.right - TAB_EDGE_SCROLL_ZONE_PX) tabsElement.scrollLeft += TAB_EDGE_SCROLL_STEP_PX;
}
const findTaskDropTab = (event) => {
  const tab = event.target.closest('.tab[data-id]');
  return tab && tab.dataset.id !== getDraggedTask().categoryId ? tab : null;
};

export function initCategoryTabs() {
  tabsElement.addEventListener('dragstart', (event) => {
    const tab = event.target.closest('.tab[data-id]'); if (!tab) return;
    draggedCategoryId = tab.dataset.id;
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', draggedCategoryId);
    requestAnimationFrame(() => tab.classList.add('dragging'));
  });
  tabsElement.addEventListener('dragover', (event) => {
    if (getDraggedTask()) {
      scrollTabsNearEdges(event);
      clearTabDropIntoMarks();
      const tab = findTaskDropTab(event); if (!tab) return;
      event.preventDefault();
      tab.classList.add('drop-into');
      return;
    }
    if (!draggedCategoryId) return;
    event.preventDefault();
    const tab = event.target.closest('.tab[data-id]');
    tabsElement.querySelectorAll('.tab').forEach((otherTab) => otherTab.classList.remove('drop-before', 'drop-after'));
    if (!tab || tab.dataset.id === draggedCategoryId) return;
    tab.classList.add(isInRightHalf(event, tab) ? 'drop-after' : 'drop-before');
    scrollTabsNearEdges(event);
  });
  tabsElement.addEventListener('dragleave', (event) => {
    if (getDraggedTask() && !tabsElement.contains(event.relatedTarget)) clearTabDropIntoMarks();
  });
  tabsElement.addEventListener('drop', (event) => {
    if (getDraggedTask()) {
      event.preventDefault();
      const taskId = getDraggedTask().id;
      const categoryId = findTaskDropTab(event).dataset.id;
      endTaskDrag();
      moveTaskToCategory(taskId, categoryId);
      return;
    }
    if (!draggedCategoryId) return;
    event.preventDefault();
    const targetTab = event.target.closest('.tab[data-id]');
    const movedId = draggedCategoryId;
    clearTabDropMarks();
    draggedCategoryId = null;
    if (!targetTab || targetTab.dataset.id === movedId) return;
    const otherCategories = state.categories.filter((category) => category.id !== movedId);
    const targetIndex = otherCategories.findIndex((category) => category.id === targetTab.dataset.id) + (isInRightHalf(event, targetTab) ? 1 : 0);
    moveCategory(movedId, targetIndex);
  });
  tabsElement.addEventListener('dragend', () => { draggedCategoryId = null; clearTabDropMarks(); });
}
function selectCategory(id) {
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
  const nameElement = document.querySelector(`.tab[data-id="${id}"] .name`);
  if (!nameElement) return;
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
  const isFirst = state.categories[0].id === id;
  const isLast = state.categories[state.categories.length - 1].id === id;
  showMenu(anchor, [
    { icon: '✏️', label: 'Rename', onClick: () => startRenamingCategory(id) },
    { icon: '⬅️', label: 'Move left', disabled: isFirst, onClick: () => moveCategory(id, categoryIndex(id) - 1) },
    { icon: '➡️', label: 'Move right', disabled: isLast, onClick: () => moveCategory(id, categoryIndex(id) + 1) },
    { custom: () => createIconPicker(category) },
    { separator: true },
    { icon: '🗑️', label: 'Delete list', danger: true, disabled: state.categories.length <= 1, onClick: () => deleteCategory(id) },
  ]);
}
function deleteCategory(id) {
  if (state.categories.length <= 1) return;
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
