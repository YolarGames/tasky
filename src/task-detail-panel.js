import { formatDateForDisplay, formatTimeForDisplay } from './date-time-format.js';
import { fitTextareaHeight, select, textOffsetFromPoint } from './element-helpers.js';
import { settings } from './machine-settings.js';
import { isDateOverdue } from './overdue-tasks.js';
import { closePatchNotes, patchNotesOpen } from './patch-notes-panel.js';
import { showDatePicker } from './pickers/date-picker.js';
import { showTimePicker } from './pickers/time-picker.js';
import { collapseSidePanel, expandSidePanel, fadeOutSidePanel } from './side-panel.js';
import { renderSubtasks } from './subtask-list.js';
import { RESORT_DELAY_AFTER_CHANGE_MS, warnIfOverdue } from './task-actions.js';
import { scheduleResort, updateTaskRow, statusPillHtml } from './task-list-view.js';
import { showPriorityMenu, showStatusMenu, showTaskMenu } from './task-menus.js';
import { PRIORITIES, getTask, priorityOf, recordChange } from './task-store.js';
import { linkAt, linkifiedHtml, openLink } from './text-links.js';

const DETAIL_SWAP_OPACITY = 0.4;

export let openTaskId = null;
let detailAnimation = Promise.resolve();

export async function openDetail(taskId) {
  if (patchNotesOpen) await closePatchNotes();
  acceptFocusedField();
  openTaskId = taskId;
  document.querySelectorAll('.task').forEach((row) => row.classList.toggle('selected', row.dataset.id === taskId));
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
  const task = getTask(taskId);
  if (task && task.title === '') select('#detailTitle').focus();
}

export async function closeDetail() {
  if (patchNotesOpen || (!openTaskId && !document.body.classList.contains('expanded'))) return;
  acceptFocusedField();
  openTaskId = null;
  document.querySelectorAll('.task.selected').forEach((row) => row.classList.remove('selected'));
  await detailAnimation;
  detailAnimation = (async () => {
    await fadeOutSidePanel();
    const reopenedWhileClosing = openTaskId;
    if (reopenedWhileClosing) { document.body.classList.add('open'); return; }
    await collapseSidePanel();
  })();
  await detailAnimation;
}

export function refreshDetail() {
  if (!openTaskId) return;
  if (!getTask(openTaskId)) return closeDetail();
  fillDetail();
}

const fitDetailTextareas = () => ['#detailTitle', '#detailDescription', '#detailNotes'].forEach((selector) => fitTextareaHeight(select(selector)));

function fillDetail() {
  const task = getTask(openTaskId);

  showUnlessFocused(select('#detailTitle'), task.title);
  showLinkedTextUnlessFocused(select('#detailDescription'), select('#detailDescriptionView'), task.description || '');
  showLinkedTextUnlessFocused(select('#detailNotes'), select('#detailNotesView'), task.notes || '');

  requestAnimationFrame(fitDetailTextareas);

  renderDetailStatus();
  renderDetailPriority();
  renderDateTime();
  renderSubtasks();
  renderCreated();
}

export function renderCreated() {
  const task = getTask(openTaskId);
  const createdText = new Date(task.createdAt).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', hour12: !settings.use24HourTime });
  select('#detailCreated').textContent = 'Created ' + createdText;
}

export function renderDateTime() {
  const task = getTask(openTaskId);
  select('#detailDateLabel').textContent = task.date ? formatDateForDisplay(task.date) : 'Empty';
  select('#detailDateButton').classList.toggle('empty', !task.date);
  select('#detailDateButton').classList.toggle('overdue', isDateOverdue(task));
  select('#detailTimeLabel').textContent = task.time ? formatTimeForDisplay(task.time) : 'Empty';
  select('#detailTimeButton').classList.toggle('empty', !task.time);
}

export function renderDetailStatus() {
  const task = getTask(openTaskId);
  select('#detailStatus').innerHTML = statusPillHtml(task.status, 'large');
}

export function renderDetailPriority() {
  const priority = priorityOf(getTask(openTaskId));
  const label = priority === 'none' ? 'Set priority' : PRIORITIES[priority].label;
  select('#detailPriority').innerHTML = `<span class="chip priority-${priority}">${label}<svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg></span>`;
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

function updateOpenTaskSchedule(fields) {
  recordChange({ type: 'taskUpdated', taskId: openTaskId, fields });
  renderDateTime();
  updateTaskRow(openTaskId);
  scheduleResort(openTaskId, RESORT_DELAY_AFTER_CHANGE_MS);
  warnIfOverdue(openTaskId);
}

export function initTaskDetailPanel() {
  select('#detailStatus').onclick = (event) => showStatusMenu(event.currentTarget, getTask(openTaskId));
  bindDetailTextField(select('#detailTitle'), 'title');
  bindLinkedTextField('#detailDescription', '#detailDescriptionView', 'description');
  bindLinkedTextField('#detailNotes', '#detailNotesView', 'notes');
  select('#detailTitle').addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    const description = select('#detailDescription');
    startEditingLinkedText(description, select('#detailDescriptionView'), description.value.length);
  });
  select('#detailDateButton').onclick = (event) => showDatePicker(event.currentTarget, getTask(openTaskId).date, (date) => updateOpenTaskSchedule({ date }));
  select('#detailTimeButton').onclick = (event) => showTimePicker(event.currentTarget, getTask(openTaskId).time, (time) => updateOpenTaskSchedule({ time }));
  select('#detailPriority').onclick = (event) => showPriorityMenu(event.currentTarget, getTask(openTaskId));
  select('#detailCloseButton').onclick = closeDetail;
  select('#detailMoreButton').onclick = (event) => showTaskMenu(openTaskId, event.currentTarget, { offerOpenDetails: false });
}
