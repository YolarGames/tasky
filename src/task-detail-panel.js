import { formatDateForDisplay, formatTimeForDisplay } from './date-time-format.js';
import { fitTextareaHeight, select, textOffsetFromPoint } from './element-helpers.js';
import { settings } from './machine-settings.js';
import { isDateOverdue } from './overdue-tasks.js';
import { closePatchNotes, patchNotesOpen } from './patch-notes-panel.js';
import { showDatePicker } from './pickers/date-picker.js';
import { showTimePicker } from './pickers/time-picker.js';
import { collapseSidePanel, expandSidePanel, fadeOutSidePanel } from './side-panel.js';
import { renderSubtasks } from './subtask-list.js';
import { setTasksSchedule } from './task-actions.js';
import { markSelectedRows, updateTaskRow, statusPillHtml } from './task-list-view.js';
import { showPriorityMenu, showStatusMenu, showTaskMenu } from './task-menus.js';
import { PRIORITIES, getTask, priorityOf, recordChange } from './task-store.js';
import { linkAt, linkifiedHtml, openLink } from './text-links.js';

const DETAIL_SWAP_OPACITY = 0.4;
const MIXED_LABEL = 'Mixed';
const MIXED_VALUES = Symbol('mixed values');
const CHEVRON_HTML = '<svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>';

export let openTaskId = null;
export let selectedTaskIds = [];
let selectionAnchorId = null;
let detailAnimation = Promise.resolve();

export const isTaskSelected = (taskId) => selectedTaskIds.includes(taskId);
const isBulkSelection = () => selectedTaskIds.length > 1;
export const tasksActedOnFrom = (taskId) => (isBulkSelection() && isTaskSelected(taskId) ? selectedTaskIds : [taskId]);

export function openDetail(taskId) {
  selectionAnchorId = taskId;
  return showSelection([taskId]);
}

export function toggleTaskSelected(taskId) {
  selectionAnchorId = taskId;
  return showSelection(isTaskSelected(taskId) ? selectedTaskIds.filter((id) => id !== taskId) : [...selectedTaskIds, taskId]);
}

export function selectRangeTo(taskId, visibleTaskIds) {
  if (!selectedTaskIds.length) return openDetail(taskId);
  const anchorIndex = visibleTaskIds.indexOf(selectionAnchorId);
  const clickedIndex = visibleTaskIds.indexOf(taskId);
  const anchorIsVisible = anchorIndex >= 0;
  const rangeIds = anchorIsVisible ? visibleTaskIds.slice(Math.min(anchorIndex, clickedIndex), Math.max(anchorIndex, clickedIndex) + 1) : [taskId];
  selectionAnchorId = taskId;
  return showSelection([...selectedTaskIds, ...rangeIds.filter((id) => !isTaskSelected(id))]);
}

export function selectTasks(taskIds) {
  selectionAnchorId = taskIds.at(-1);
  return showSelection(taskIds);
}

export function deselectTasks(taskIds) {
  if (!taskIds.some(isTaskSelected)) return;
  return showSelection(selectedTaskIds.filter((id) => !taskIds.includes(id)));
}

async function showSelection(taskIds) {
  if (!taskIds.length) return closeDetail();
  if (patchNotesOpen) await closePatchNotes();
  acceptFocusedField();
  selectedTaskIds = taskIds;
  openTaskId = isBulkSelection() ? null : taskIds[0];
  markSelectedRows();
  fillDetail();
  const detailAlreadyOpen = document.body.classList.contains('expanded');
  if (detailAlreadyOpen) {
    const detailPanel = select('#detailPanel');
    detailPanel.style.opacity = DETAIL_SWAP_OPACITY;
    requestAnimationFrame(() => { detailPanel.style.opacity = ''; });
    return;
  }
  await detailAnimation;
  detailAnimation = (async () => {
    await expandSidePanel();
    fitDetailTextareas();
  })();
  await detailAnimation;
  const task = openTaskId && getTask(openTaskId);
  if (task && task.title === '') select('#detailTitle').focus();
}

export async function closeDetail() {
  if (patchNotesOpen || (!selectedTaskIds.length && !document.body.classList.contains('expanded'))) return;
  acceptFocusedField();
  openTaskId = null;
  selectedTaskIds = [];
  selectionAnchorId = null;
  markSelectedRows();
  await detailAnimation;
  detailAnimation = (async () => {
    await fadeOutSidePanel();
    const reopenedWhileClosing = selectedTaskIds.length > 0;
    if (reopenedWhileClosing) { document.body.classList.add('open'); return; }
    await collapseSidePanel();
  })();
  await detailAnimation;
}

export function refreshDetail() {
  if (!selectedTaskIds.length) return;
  const isInActiveList = (taskId) => getTask(taskId)?.categoryId === settings.activeCategoryId;
  const goneTaskIds = selectedTaskIds.filter((taskId) => !isInActiveList(taskId));
  if (goneTaskIds.length) return deselectTasks(goneTaskIds);
  fillDetail();
}

const fitDetailTextareas = () => ['#detailTitle', '#detailDescription', '#detailNotes'].forEach((selector) => fitTextareaHeight(select(selector)));

function fillDetail() {
  select('#detailPanel').classList.toggle('bulk-selection', isBulkSelection());
  if (isBulkSelection()) select('#detailSelectionCount').textContent = `${selectedTaskIds.length} tasks selected`;
  else fillSingleTaskFields();
  renderDetailStatus();
  renderDetailPriority();
  renderDateTime();
}

function fillSingleTaskFields() {
  const task = getTask(openTaskId);

  showUnlessFocused(select('#detailTitle'), task.title);
  showLinkedTextUnlessFocused(select('#detailDescription'), select('#detailDescriptionView'), task.description || '');
  showLinkedTextUnlessFocused(select('#detailNotes'), select('#detailNotesView'), task.notes || '');

  requestAnimationFrame(fitDetailTextareas);

  renderSubtasks();
  renderCreated();
}

const selectedTasks = () => selectedTaskIds.map(getTask);

function sharedValueOfSelected(readValue) {
  const values = new Set(selectedTasks().map(readValue));
  return values.size === 1 ? [...values][0] : MIXED_VALUES;
}

function sharedValueOrEmpty(readValue) {
  const value = sharedValueOfSelected(readValue);
  return value === MIXED_VALUES ? '' : value;
}

const dateOf = (task) => task.date || '';
const timeOf = (task) => task.time || '';
const mixedChipHtml = (chevronHtml) => `<span class="chip mixed-values">${MIXED_LABEL}${chevronHtml}</span>`;

export function renderCreated() {
  const task = getTask(openTaskId);
  const createdText = new Date(task.createdAt).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', hour12: !settings.use24HourTime });
  select('#detailCreated').textContent = 'Created ' + createdText;
}

function renderScheduleButton(button, label, sharedValue, formatValue) {
  const isMixed = sharedValue === MIXED_VALUES;
  label.textContent = isMixed ? MIXED_LABEL : sharedValue ? formatValue(sharedValue) : 'Empty';
  button.classList.toggle('empty', isMixed || !sharedValue);
}

export function renderDateTime() {
  const sharedDate = sharedValueOfSelected(dateOf);
  renderScheduleButton(select('#detailDateButton'), select('#detailDateLabel'), sharedDate, formatDateForDisplay);
  select('#detailDateButton').classList.toggle('overdue', sharedDate !== MIXED_VALUES && selectedTasks().every(isDateOverdue));
  renderScheduleButton(select('#detailTimeButton'), select('#detailTimeLabel'), sharedValueOfSelected(timeOf), formatTimeForDisplay);
}

export function renderDetailStatus() {
  const sharedStatus = sharedValueOfSelected((task) => task.status);
  select('#detailStatus').innerHTML = sharedStatus === MIXED_VALUES ? mixedChipHtml('') : statusPillHtml(sharedStatus, 'large');
}

export function renderDetailPriority() {
  const sharedPriority = sharedValueOfSelected(priorityOf);
  if (sharedPriority === MIXED_VALUES) { select('#detailPriority').innerHTML = mixedChipHtml(CHEVRON_HTML); return; }
  const label = sharedPriority === 'none' ? 'Set priority' : PRIORITIES[sharedPriority].label;
  select('#detailPriority').innerHTML = `<span class="chip priority-${sharedPriority}">${label}${CHEVRON_HTML}</span>`;
}

function bindDetailTextField(textarea, field, onEditingEnded = () => {}) {
  let textWhenFocused = '';
  textarea.addEventListener('focus', () => { textWhenFocused = textarea.value; });
  textarea.addEventListener('input', () => fitTextareaHeight(textarea));
  textarea.addEventListener('blur', () => {
    saveDetailTextField(textarea, field, textWhenFocused);
    onEditingEnded();
  });
}

function saveDetailTextField(textarea, field, textWhenFocused) {
  const task = getTask(openTaskId); if (!task) return;
  if (textarea.value === textWhenFocused) { textarea.value = task[field] ?? ''; fitTextareaHeight(textarea); return; }
  const text = field === 'title' ? textarea.value.replace(/\n/g, ' ') : textarea.value;
  recordChange({ type: 'taskUpdated', taskId: openTaskId, fields: { [field]: text } });
  updateTaskRow(openTaskId);
}

export const isBeingEdited = (element) => document.hasFocus() && element.contains(document.activeElement);
const showUnlessFocused = (textarea, text) => { if (!isBeingEdited(textarea)) textarea.value = text; };

function showLinkedTextView(textarea, view) {
  const hasText = textarea.value !== '';
  view.innerHTML = linkifiedHtml(textarea.value);
  view.hidden = !hasText;
  textarea.hidden = hasText;
}

function showLinkedTextUnlessFocused(textarea, view, text) {
  showUnlessFocused(textarea, text);
  if (document.activeElement !== textarea) showLinkedTextView(textarea, view);
}

function startEditingLinkedText(textarea, view, caretOffset) {
  view.hidden = true;
  textarea.hidden = false;
  fitTextareaHeight(textarea);
  textarea.focus();
  textarea.setSelectionRange(caretOffset, caretOffset);
}

function bindLinkedTextField(textareaSelector, viewSelector, field) {
  const textarea = select(textareaSelector);
  const view = select(viewSelector);
  bindDetailTextField(textarea, field, () => showLinkedTextView(textarea, view));
  textarea.addEventListener('keydown', blurOnCtrlEnter);
  textarea.addEventListener('mousedown', (event) => {
    const isDoubleClick = event.detail === 2;
    const url = isDoubleClick && linkAt(textarea.value, textarea.selectionStart); if (!url) return;
    event.preventDefault();
    openLink(url);
    textarea.blur();
  });
  textarea.addEventListener('click', (event) => {
    const url = event.ctrlKey && linkAt(textarea.value, textarea.selectionStart);
    if (url) openLink(url);
  });
  view.addEventListener('mousedown', (event) => event.preventDefault());
  view.addEventListener('click', (event) => {
    const link = event.target.closest('.text-link');
    if (link && event.ctrlKey) return openLink(link.dataset.url);
    startEditingLinkedText(textarea, view, textOffsetFromPoint(view, event.clientX, event.clientY));
  });
  view.addEventListener('focus', () => startEditingLinkedText(textarea, view, textarea.value.length));
}

const blurOnCtrlEnter = (event) => {
  if (event.key === 'Enter' && event.ctrlKey) { event.preventDefault(); event.target.blur(); }
};

export function acceptFocusedField() {
  document.activeElement.blur();
}

export function initTaskDetailPanel() {
  select('#detailStatus').onclick = (event) => showStatusMenu(event.currentTarget, selectedTaskIds);
  bindDetailTextField(select('#detailTitle'), 'title');
  bindLinkedTextField('#detailDescription', '#detailDescriptionView', 'description');
  bindLinkedTextField('#detailNotes', '#detailNotesView', 'notes');
  select('#detailTitle').addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    const description = select('#detailDescription');
    startEditingLinkedText(description, select('#detailDescriptionView'), description.value.length);
  });
  select('#detailDateButton').onclick = (event) => showDatePicker(event.currentTarget, sharedValueOrEmpty(dateOf), (date) => setTasksSchedule(selectedTaskIds, { date }));
  select('#detailTimeButton').onclick = (event) => showTimePicker(event.currentTarget, sharedValueOrEmpty(timeOf), (time) => setTasksSchedule(selectedTaskIds, { time }));
  select('#detailPriority').onclick = (event) => showPriorityMenu(event.currentTarget, selectedTaskIds);
  select('#detailCloseButton').onclick = closeDetail;
  select('#detailMoreButton').onclick = (event) => showTaskMenu([openTaskId], event.currentTarget, { offerOpenDetails: false });
}
