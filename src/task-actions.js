import { popCheckbox } from './celebration-effects.js';
import { todayIsoDate } from './date-time-format.js';
import { select } from './element-helpers.js';
import { settings } from './machine-settings.js';
import { renderProgressSummary } from './progress-summary.js';
import { parseQuickAddText } from './quick-add-parser.js';
import { closeDetail, openTaskId, renderDetailPriority, renderDetailStatus } from './task-detail-panel.js';
import { fadeOutRow, getTaskRow, renderTaskList, rerenderTaskRow, scheduleResort, statusPillHtml } from './task-list-view.js';
import { createId, getCategory, getTask, scheduleSave, state } from './task-store.js';
import { showToast } from './toast.js';
import { refreshAfterChange } from './view-refresh.js';

const TOAST_TITLE_MAX_CHARS = 28;
const RESORT_DELAY_AFTER_DONE_MS = 650;
const RESORT_DELAY_AFTER_UNDONE_MS = 200;
const RESORT_DELAY_AFTER_CHANGE_MS = 150;
function moveTaskToEnd(task) {
  state.tasks.splice(state.tasks.indexOf(task), 1);
  state.tasks.push(task);
}
function setTaskStatus(task, status) {
  if (task.status === status) return;
  task.status = status;
  task.done = status === 'done';
  task.doneAt = task.done ? Date.now() : null;
  moveTaskToEnd(task);
}
export function changeTaskStatus(taskId, status) {
  const task = getTask(taskId);
  const wasDone = task.status === 'done';
  setTaskStatus(task, status);
  scheduleSave();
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
  scheduleSave();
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
  state.tasks.push(task);
  refreshAfterChange({ animateList: true });
  getTaskRow(task.id)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
export function deleteTask(taskId) {
  const index = state.tasks.findIndex((task) => task.id === taskId);
  if (index < 0) return;
  const [removedTask] = state.tasks.splice(index, 1);
  scheduleSave();
  if (openTaskId === taskId) closeDetail();
  const row = getTaskRow(taskId);
  const rerender = () => { renderTaskList({ animate: true }); renderProgressSummary(); };
  if (row) fadeOutRow(row, rerender); else rerender();
  showToast(`Deleted “${removedTask.title.slice(0, TOAST_TITLE_MAX_CHARS)}”`, () => {
    state.tasks.splice(index, 0, removedTask);
    refreshAfterChange({ animateList: true });
  });
}
export function duplicateTask(taskId) {
  const task = getTask(taskId);
  const copy = { ...structuredClone(task), id: createId(), title: task.title + ' (copy)', status: 'todo', done: false, doneAt: null, createdAt: Date.now() };
  copy.subtasks.forEach((subtask) => (subtask.id = createId()));
  state.tasks.splice(state.tasks.indexOf(task) + 1, 0, copy);
  refreshAfterChange({ animateList: true });
}
export function moveTaskToCategory(taskId, categoryId) {
  const task = getTask(taskId);
  task.categoryId = categoryId;
  moveTaskToEnd(task);
  if (openTaskId === taskId) closeDetail();
  refreshAfterChange({ animateList: true });
  const category = getCategory(categoryId);
  showToast(`Moved to ${category.icon} ${category.name}`);
}
export function setTaskPriority(taskId, priority) {
  const task = getTask(taskId);
  if (!task || task.priority === priority) return;
  task.priority = priority;
  scheduleSave();
  if (openTaskId === taskId) renderDetailPriority();
  rerenderTaskRow(taskId);
  scheduleResort(taskId, RESORT_DELAY_AFTER_CHANGE_MS);
}
export function clearCompleted() {
  const isCompletedInCurrentCategory = (task) => task.categoryId === settings.activeCategoryId && task.done;
  const removedTasks = state.tasks.filter(isCompletedInCurrentCategory);
  if (!removedTasks.length) return showToast('Nothing to clear ✨');
  const tasksBefore = state.tasks.slice();
  state.tasks = state.tasks.filter((task) => !isCompletedInCurrentCategory(task));
  if (openTaskId && !getTask(openTaskId)) closeDetail();
  refreshAfterChange();
  showToast(`Cleared ${removedTasks.length} completed`, () => { state.tasks = tasksBefore; refreshAfterChange(); });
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
