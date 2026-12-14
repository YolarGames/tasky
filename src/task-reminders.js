import { selectCategory } from './category-tabs.js';
import { formatTimeForDisplay } from './date-time-format.js';
import { api } from './desktop-bridge.js';
import { settings } from './machine-settings.js';
import { openDetail } from './task-detail-panel.js';
import { STATUSES, getTask, isDone, state } from './task-store.js';

const dueMomentOf = (task) => new Date(`${task.date}T${task.time}`).getTime();
const canRemind = (task) => Boolean(task.date && task.time) && !isDone(task);

const reminderFor = (task) => ({
  taskId: task.id,
  title: task.title,
  body: `${STATUSES[task.status].label} · ${formatTimeForDisplay(task.time)}`,
  dueAt: dueMomentOf(task),
});

export function scheduleTaskReminders() {
  if (!settings.showNotifications) return api.setReminders([]);
  const now = Date.now();
  api.setReminders(state.tasks.filter(canRemind).map(reminderFor).filter((reminder) => reminder.dueAt > now));
}

function openRemindedTask(taskId) {
  const task = getTask(taskId);
  if (!task) return;
  selectCategory(task.categoryId);
  openDetail(taskId);
}

export function initTaskReminders() {
  api.onReminderClicked(openRemindedTask);
}
