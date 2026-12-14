import { todayIsoDate } from './date-time-format.js';
import { api } from './desktop-bridge.js';
import { saveSettings, settings } from './machine-settings.js';
import { applyChange, recordRestoreSnapshots } from './task-changes.js';
import { scheduleTaskReminders } from './task-reminders.js';

const RANDOM_ID_RADIX = 36;
const RANDOM_ID_LENGTH = 8;
export const createId = () => Math.random().toString(RANDOM_ID_RADIX).slice(2, 2 + RANDOM_ID_LENGTH);
export const STATUSES = {
  todo: { label: 'To do' },
  progress: { label: 'Doing' },
  done: { label: 'Done' },
};
export const PRIORITIES = {
  high: { label: 'High', color: 'var(--priority-high)' },
  medium: { label: 'Medium', color: 'var(--priority-medium)' },
  low: { label: 'Low', color: 'var(--priority-low)' },
  none: { label: 'None', color: 'var(--priority-none)' },
};
export let state = null;
let savingEnabled = false;
let pendingChanges = [];
let fileSyncInProgress = false;
let onTasksReplacedFromFile = () => {};
export function createSampleData() {
  const categories = [
    { id: createId(), name: 'Work', icon: '💼' },
    { id: createId(), name: 'Personal', icon: '🏠' },
    { id: createId(), name: 'Study', icon: '📚' },
    { id: createId(), name: 'Home', icon: '🏡' },
  ];
  const [work, personal, study, home] = categories;
  const sampleTask = (category, title, time, status = 'todo', overrides = {}) => ({
    id: createId(), categoryId: category.id, title, time, status, doneAt: status === 'done' ? Date.now() : null, date: todayIsoDate(),
    description: '', priority: 'none', subtasks: [], notes: '', createdAt: Date.now(), ...overrides,
  });
  return {
    categories,
    tasks: [
      sampleTask(work, 'Reply to client emails', '09:00', 'done'),
      sampleTask(work, 'Finish project proposal', '11:00', 'todo', {
        description: 'Finalize the proposal. Include timeline, scope and pricing details.',
        priority: 'high',
        subtasks: [
          { id: createId(), text: 'Outline key points', done: true },
          { id: createId(), text: 'Add timeline and milestones', done: true },
          { id: createId(), text: 'Include pricing details', done: false },
          { id: createId(), text: 'Proofread and polish', done: false },
        ],
        notes: 'Keep it concise and focus on business value. ✨',
      }),
      sampleTask(work, 'Team sync meeting', '13:00', 'done'),
      sampleTask(work, 'Update roadmap', '15:00'),
      sampleTask(personal, 'Call mom', '18:00', 'todo', { priority: 'medium' }),
      sampleTask(study, 'Read one chapter', ''),
      sampleTask(home, 'Water the plants 🌿', '08:00'),
    ],
  };
}
export function recordChange(change) {
  applyChange(state, change);
  recordRestoreSnapshots(state, change);
  scheduleTaskReminders();
  pendingChanges.push(change);
  syncWithFile();
}
export async function syncWithFile() {
  if (!savingEnabled || fileSyncInProgress) return;
  fileSyncInProgress = true;
  const sentChanges = pendingChanges;
  pendingChanges = [];
  const result = await api.applyChanges(sentChanges);
  fileSyncInProgress = false;
  if (result.status !== 'ok') { pendingChanges = [...sentChanges, ...pendingChanges]; return; }
  adoptFileData(result.data);
  if (pendingChanges.length) syncWithFile();
}
function adoptFileData(data) {
  pendingChanges.forEach((change) => applyChange(data, change));
  if (JSON.stringify(data) === JSON.stringify(state)) return;
  adoptData(data);
  onTasksReplacedFromFile();
}
export function savePendingChangesNow() {
  if (!savingEnabled || !pendingChanges.length) return;
  if (api.applyChangesSync(pendingChanges).status === 'ok') pendingChanges = [];
}
export function whenTasksReplacedFromFile(listener) { onTasksReplacedFromFile = listener; }
export const lastIdOf = (items) => items.at(-1)?.id ?? null;
export const idBeforeIndex = (items, index) => items[index - 1]?.id ?? null;
export const getCategory = (id) => state.categories.find((category) => category.id === id);
export const getTask = (id) => state.tasks.find((task) => task.id === id);
export const getCurrentCategoryTasks = () => state.tasks.filter((task) => task.categoryId === settings.activeCategoryId);
export const categoryIndex = (id) => state.categories.findIndex((category) => category.id === id);
export const priorityOf = (task) => task.priority || 'none';
export const isDone = (task) => task.status === 'done';
export function adoptData(data) {
  state = data;
  if (!getCategory(settings.activeCategoryId)) { settings.activeCategoryId = state.categories[0].id; saveSettings(); }
  scheduleTaskReminders();
}
export function enableSaving() { savingEnabled = true; }
