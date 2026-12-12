import { popCheckbox } from './celebration-effects.js';
import { todayIsoDate } from './date-time-format.js';
import { select } from './element-helpers.js';
import { settings } from './machine-settings.js';
import { renderProgressSummary } from './progress-summary.js';
import { parseQuickAddText } from './quick-add-parser.js';
import { closeDetail, openTaskId, renderDetailPriority, renderDetailStatus } from './task-detail-panel.js';
import { fadeOutRow, getTaskRow, renderTaskList, rerenderTaskRow, scheduleResort, statusPillHtml } from './task-list-view.js';
import { createId, getCategory, getTask, idBeforeIndex, lastIdOf, recordChange, state } from './task-store.js';
import { showToast } from './toast.js';
import { refreshAfterChange } from './view-refresh.js';

const TOAST_TITLE_MAX_CHARS = 28;
const RESORT_DELAY_AFTER_DONE_MS = 650;
const RESORT_DELAY_AFTER_UNDONE_MS = 200;
const RESORT_DELAY_AFTER_CHANGE_MS = 150;
function moveTaskToEnd(task) {
  if (lastIdOf(state.tasks) === task.id) return;
  recordChange({ type: 'taskMoved', taskId: task.id, afterTaskId: lastIdOf(state.tasks) });
}
function setTaskStatus(task, status) {
  if (task.status === status) return;
  const done = status === 'done';
  recordChange({ type: 'taskUpdated', taskId: task.id, fields: { status, done, doneAt: done ? Date.now() : null } });
  moveTaskToEnd(task);
}
export function changeTaskStatus(taskId, status) {
  const task = getTask(taskId);
  const wasDone = task.status === 'done';
  setTaskStatus(task, status);
  onStatusChanged(taskId, status, wasDone);
}
function onStatusChanged(taskId, status, wasDone) {
  const justCompleted = status === 'done' && !wasDone;
  if (getTaskRow(taskId)) {
    rerenderTaskRow(taskId);
    if (justCompleted) popCheckbox(getTaskRow(taskId).querySelector('.checkbox'), true);
  }
  if (openTaskId === taskId) renderDetailStatus();
  renderProgressSummary(justCompleted);
  scheduleResort(taskId, status === 'done' ? RESORT_DELAY_AFTER_DONE_MS : RESORT_DELAY_AFTER_CHANGE_MS);
}
export function toggleTaskDone(taskId, row) {
  const task = getTask(taskId);
  setTaskStatus(task, task.status === 'done' ? 'todo' : 'done');
  row = row || getTaskRow(taskId);
  if (row) {
    row.classList.toggle('done', task.done);
    popCheckbox(row.querySelector('.checkbox'), task.done);
    row.querySelector('.status-pill').outerHTML = statusPillHtml(task.status, 'swap');
  }
  if (openTaskId === taskId) renderDetailStatus();
  renderProgressSummary(task.done);
  scheduleResort(taskId, task.done ? RESORT_DELAY_AFTER_DONE_MS : RESORT_DELAY_AFTER_UNDONE_MS);
}
function addTask(text) {
  const { title, time, priority } = parseQuickAddText(text);
  const task = {
    id: createId(), categoryId: settings.activeCategoryId, title, time, status: 'todo', done: false, date: todayIsoDate(),
    description: '', priority, subtasks: [], notes: '', createdAt: Date.now(),
  };
  recordChange({ type: 'taskAdded', task, afterTaskId: lastIdOf(state.tasks) });
  refreshAfterChange({ animateList: true });
  getTaskRow(task.id)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
export function deleteTask(taskId) {
  const index = state.tasks.findIndex((task) => task.id === taskId);
  if (index < 0) return;
  const removedTask = state.tasks[index];
  const afterTaskId = idBeforeIndex(state.tasks, index);
  recordChange({ type: 'taskDeleted', taskId });
  if (openTaskId === taskId) closeDetail();
  const row = getTaskRow(taskId);
  const rerender = () => { renderTaskList({ animate: true }); renderProgressSummary(); };
  if (row) fadeOutRow(row, rerender); else rerender();
  showToast(`Deleted “${removedTask.title.slice(0, TOAST_TITLE_MAX_CHARS)}”`, () => {
    recordChange({ type: 'taskAdded', task: removedTask, afterTaskId });
    refreshAfterChange({ animateList: true });
  });
}
export function duplicateTask(taskId) {
  const task = getTask(taskId);
  const copy = { ...structuredClone(task), id: createId(), title: task.title + ' (copy)', status: 'todo', done: false, doneAt: null, createdAt: Date.now() };
  copy.subtasks.forEach((subtask) => (subtask.id = createId()));
  recordChange({ type: 'taskAdded', task: copy, afterTaskId: task.id });
  refreshAfterChange({ animateList: true });
}
export function moveTaskToCategory(taskId, categoryId) {
  const task = getTask(taskId);
  recordChange({ type: 'taskUpdated', taskId, fields: { categoryId } });
  moveTaskToEnd(task);
  if (openTaskId === taskId) closeDetail();
  refreshAfterChange({ animateList: true });
  const category = getCategory(categoryId);
  showToast(`Moved to ${category.icon} ${category.name}`);
}
export function setTaskPriority(taskId, priority) {
  const task = getTask(taskId);
  if (!task || task.priority === priority) return;
  recordChange({ type: 'taskUpdated', taskId, fields: { priority } });
  if (openTaskId === taskId) renderDetailPriority();
  rerenderTaskRow(taskId);
  scheduleResort(taskId, RESORT_DELAY_AFTER_CHANGE_MS);
}
export function clearCompleted() {
  const isCompletedInCurrentCategory = (task) => task.categoryId === settings.activeCategoryId && task.done;
  const removedTasks = state.tasks.filter(isCompletedInCurrentCategory);
  if (!removedTasks.length) return showToast('Nothing to clear ✨');
  const tasksBefore = state.tasks.slice();
  removedTasks.forEach((task) => recordChange({ type: 'taskDeleted', taskId: task.id }));
  if (openTaskId && !getTask(openTaskId)) closeDetail();
  refreshAfterChange();
  showToast(`Cleared ${removedTasks.length} completed`, () => {
    removedTasks.forEach((task) => recordChange({ type: 'taskAdded', task, afterTaskId: idBeforeIndex(tasksBefore, tasksBefore.indexOf(task)) }));
    refreshAfterChange();
  });
}
export const focusAddTaskInput = () => select('#addTaskInput').focus();

export function initAddTaskForm() {
  select('#addTaskForm').addEventListener('submit', (event) => {
    event.preventDefault();
    const input = select('#addTaskInput');
    if (!input.value.trim()) return;
    addTask(input.value);
    input.value = '';
  });
}
