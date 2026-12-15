import { nextFrame, wait } from './animation-timing.js';
import { formatDateForDisplay, formatTimeForDisplay } from './date-time-format.js';
import { api } from './desktop-bridge.js';
import { fitTextareaHeight, select } from './element-helpers.js';
import { settings } from './machine-settings.js';
import { isDateOverdue } from './overdue-tasks.js';
import { showDatePicker } from './pickers/date-picker.js';
import { showTimePicker } from './pickers/time-picker.js';
import { renderSubtasks } from './subtask-list.js';
import { RESORT_DELAY_AFTER_CHANGE_MS } from './task-actions.js';
import { scheduleResort, updateTaskRow, statusPillHtml } from './task-list-view.js';
import { showPriorityMenu, showStatusMenu, showTaskMenu } from './task-menus.js';
import { PRIORITIES, getTask, priorityOf, recordChange } from './task-store.js';

const DETAIL_CLOSE_MS = 200;
const DETAIL_SWAP_OPACITY = 0.4;

export let openTaskId = null;
let detailAnimation = Promise.resolve();

export async function openDetail(taskId) {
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
    const side = await api.getExpandSide();
    document.body.classList.toggle('side-left', side === 'left');
    await api.setExpanded(true);
    document.body.classList.add('expanded');
    await nextFrame();
    await nextFrame();
    document.body.classList.add('open');
    fitDetailTextareas();
  })();
  await detailAnimation;
  const task = getTask(taskId);
  if (task && task.title === '') select('#detailTitle').focus();
}

export async function closeDetail() {
  if (!openTaskId && !document.body.classList.contains('expanded')) return;
  acceptFocusedField();
  openTaskId = null;
  document.querySelectorAll('.task.selected').forEach((row) => row.classList.remove('selected'));
  await detailAnimation;
  detailAnimation = (async () => {
    document.body.classList.remove('open');
    await wait(DETAIL_CLOSE_MS);
    const reopenedWhileClosing = openTaskId;
    if (reopenedWhileClosing) { document.body.classList.add('open'); return; }
    document.body.classList.remove('expanded');
    await api.setExpanded(false);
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
  showUnlessFocused(select('#detailDescription'), task.description || '');
  showUnlessFocused(select('#detailNotes'), task.notes || '');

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

function bindDetailTextField(selector, field) {
  const textarea = select(selector);
  let textWhenFocused = '';
  textarea.addEventListener('focus', () => { textWhenFocused = textarea.value; });
  textarea.addEventListener('input', () => fitTextareaHeight(textarea));
  textarea.addEventListener('blur', () => {
    const task = getTask(openTaskId); if (!task) return;
    if (textarea.value === textWhenFocused) { textarea.value = task[field] ?? ''; fitTextareaHeight(textarea); return; }
    const text = field === 'title' ? textarea.value.replace(/\n/g, ' ') : textarea.value;
    recordChange({ type: 'taskUpdated', taskId: openTaskId, fields: { [field]: text } });
    updateTaskRow(openTaskId);
  });
}

export const isBeingEdited = (element) => document.hasFocus() && element.contains(document.activeElement);
const showUnlessFocused = (textarea, text) => { if (!isBeingEdited(textarea)) textarea.value = text; };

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
}

export function initTaskDetailPanel() {
  select('#detailStatus').onclick = (event) => showStatusMenu(event.currentTarget, getTask(openTaskId));
  bindDetailTextField('#detailTitle', 'title');
  bindDetailTextField('#detailDescription', 'description');
  bindDetailTextField('#detailNotes', 'notes');
  select('#detailDescription').addEventListener('keydown', blurOnCtrlEnter);
  select('#detailNotes').addEventListener('keydown', blurOnCtrlEnter);
  select('#detailTitle').addEventListener('keydown', (event) => {
    if (event.key === 'Enter') { event.preventDefault(); select('#detailDescription').focus(); }
  });
  select('#detailDateButton').onclick = (event) => showDatePicker(event.currentTarget, getTask(openTaskId).date, (date) => updateOpenTaskSchedule({ date }));
  select('#detailTimeButton').onclick = (event) => showTimePicker(event.currentTarget, getTask(openTaskId).time, (time) => updateOpenTaskSchedule({ time }));
  select('#detailPriority').onclick = (event) => showPriorityMenu(event.currentTarget, getTask(openTaskId));
  select('#detailCloseButton').onclick = closeDetail;
  select('#detailMoreButton').onclick = (event) => showTaskMenu(openTaskId, event.currentTarget, { offerOpenDetails: false });
}
