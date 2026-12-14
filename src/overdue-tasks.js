import { parseIsoDate, todayIsoDate } from './date-time-format.js';
import { isDone } from './task-store.js';

const LONGEST_TIMER_DELAY_MS = 2 ** 31 - 1;

function overdueFrom(task) {
  if (task.time) return new Date(`${task.date}T${task.time}`);
  const dayAfterDate = parseIsoDate(task.date);
  dayAfterDate.setDate(dayAfterDate.getDate() + 1);
  return dayAfterDate;
}

const canBecomeOverdue = (task) => Boolean(task.date) && !isDone(task);

export const isOverdue = (task) => canBecomeOverdue(task) && overdueFrom(task) <= new Date();
export const isDateOverdue = (task) => canBecomeOverdue(task) && task.date < todayIsoDate();

let overdueTimer;
export function refreshWhenNextTaskIsOverdue(tasks, refresh) {
  clearTimeout(overdueTimer);
  const now = new Date();
  const upcomingMoments = tasks.filter(canBecomeOverdue).map(overdueFrom).filter((moment) => moment > now);
  if (!upcomingMoments.length) return;
  const nextMoment = Math.min(...upcomingMoments);
  overdueTimer = setTimeout(refresh, Math.min(nextMoment - now, LONGEST_TIMER_DELAY_MS));
}
