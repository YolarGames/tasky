import { api } from './desktop-bridge.js';
import { state } from './task-store.js';
import { HOURS_PER_HALF_DAY, ISO_DATE_LENGTH, MS_PER_DAY } from './time-units.js';

const TIME_PART_DIGITS = 2;
export const padTimePart = (value) => String(value).padStart(TIME_PART_DIGITS, '0');
export const parseHHMM = (hhmm) => { const [hour, minute] = hhmm.split(':').map(Number); return { hour, minute }; };
export const todayIsoDate = () => {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().slice(0, ISO_DATE_LENGTH);
};
export const parseIsoDate = (isoDate) => new Date(isoDate + 'T00:00:00');
export const toIsoDate = (date) => `${date.getFullYear()}-${padTimePart(date.getMonth() + 1)}-${padTimePart(date.getDate())}`;
export const formatHHMM = (hour, minute) => `${padTimePart(hour)}:${padTimePart(minute)}`;
export function formatTimeForDisplay(hhmm) {
  if (!hhmm) return '';
  const { hour, minute } = parseHHMM(hhmm);
  if (state.use24HourTime) return formatHHMM(hour, minute);
  return `${hour % HOURS_PER_HALF_DAY || HOURS_PER_HALF_DAY}:${padTimePart(minute)} ${hour < HOURS_PER_HALF_DAY ? 'AM' : 'PM'}`;
}
export function systemUses24HourTime() {
  const { hourCycle } = new Intl.DateTimeFormat(api.systemLocale, { hour: 'numeric' }).resolvedOptions();
  return hourCycle === 'h23' || hourCycle === 'h24';
}
export function formatDateForDisplay(isoDate) {
  if (!isoDate) return '';
  const date = parseIsoDate(isoDate);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const daysFromToday = Math.round((date - today) / MS_PER_DAY);
  const monthDay = date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  if (daysFromToday === 0) return `Today, ${monthDay}`;
  if (daysFromToday === 1) return `Tomorrow, ${monthDay}`;
  if (daysFromToday === -1) return `Yesterday, ${monthDay}`;
  return date.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}
