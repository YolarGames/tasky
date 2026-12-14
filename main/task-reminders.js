const { ipcMain, Notification, powerMonitor } = require('electron');
const { appIcon } = require('./app-icon');
const { getMainWindow, showAndFocus } = require('./widget-window');

const LONGEST_TIMER_DELAY_MS = 2 ** 31 - 1;
const LATEST_REMINDER_DELAY_MS = 60_000;
const NOTIFICATION_ICON_SIZE = 256;

let reminders = [];
let reminderTimer;
const visibleNotifications = new Set();

function showReminder(reminder) {
  const notification = new Notification({ title: reminder.title, body: reminder.body, icon: appIcon(NOTIFICATION_ICON_SIZE) });
  visibleNotifications.add(notification);
  notification.on('click', () => {
    visibleNotifications.delete(notification);
    showAndFocus();
    getMainWindow().webContents.send('reminders:task-clicked', reminder.taskId);
  });
  notification.on('close', () => visibleNotifications.delete(notification));
  notification.show();
}

function showDueReminders() {
  const now = Date.now();
  const isDueJustNow = (reminder) => reminder.dueAt <= now && now - reminder.dueAt <= LATEST_REMINDER_DELAY_MS;
  reminders.filter(isDueJustNow).forEach(showReminder);
  reminders = reminders.filter((reminder) => reminder.dueAt > now);
  scheduleNextReminder();
}

function scheduleNextReminder() {
  clearTimeout(reminderTimer);
  if (!reminders.length) return;
  const nextDueAt = Math.min(...reminders.map((reminder) => reminder.dueAt));
  reminderTimer = setTimeout(showDueReminders, Math.min(Math.max(nextDueAt - Date.now(), 0), LONGEST_TIMER_DELAY_MS));
}

function registerTaskRemindersIpc() {
  ipcMain.on('reminders:set', (_event, upcomingReminders) => {
    reminders = upcomingReminders;
    scheduleNextReminder();
  });
  powerMonitor.on('resume', showDueReminders);
}

module.exports = { registerTaskRemindersIpc };
