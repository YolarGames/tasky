import { formatHHMM, toIsoDate, todayIsoDate } from './date-time-format.js';
import { api } from './desktop-bridge.js';
import { HOURS_PER_DAY, HOURS_PER_HALF_DAY, MINUTES_PER_HOUR } from './time-units.js';

const QUICK_ADD_PRIORITIES = { h: 'high', high: 'high', m: 'medium', med: 'medium', medium: 'medium', l: 'low', low: 'low' };
const CENTURY_START_YEAR = 2000;
const TWO_DIGIT_YEAR_LENGTH = 2;

function systemWritesDayBeforeMonth() {
  const partTypes = new Intl.DateTimeFormat(api.systemLocale).formatToParts(new Date()).map((part) => part.type);
  return partTypes.indexOf('day') < partTypes.indexOf('month');
}

function takeTrailingTime(title) {
  const timeMatch = title.match(/\s+(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)\s*$/i) || title.match(/\s+(?:at\s+)?([01]?\d|2[0-3]):([0-5]\d)\s*$/);
  if (!timeMatch) return null;
  const [, hourText, minuteText, meridiemText] = timeMatch;
  let hour = +hourText;
  const minute = minuteText ? +minuteText : 0;
  const meridiem = meridiemText?.toLowerCase();
  if (meridiem === 'pm' && hour < HOURS_PER_HALF_DAY) hour += HOURS_PER_HALF_DAY;
  if (meridiem === 'am' && hour === HOURS_PER_HALF_DAY) hour = 0;
  if (hour >= HOURS_PER_DAY || minute >= MINUTES_PER_HOUR) return null;
  return { time: formatHHMM(hour, minute), title: title.slice(0, timeMatch.index) };
}

function dateIfItExists(year, month, day) {
  const date = new Date(year, month - 1, day);
  return date.getMonth() === month - 1 && date.getDate() === day ? date : null;
}

function upcomingDate(month, day) {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const thisYearDate = dateIfItExists(today.getFullYear(), month, day);
  if (thisYearDate && thisYearDate >= today) return thisYearDate;
  return dateIfItExists(today.getFullYear() + 1, month, day);
}

function takeTrailingDate(title) {
  const dateMatch = title.match(/\s+(\d{1,2})\.(\d{1,2})(?:\.(\d{4}|\d{2}))?\s*$/);
  if (!dateMatch) return null;
  const [, firstNumberText, secondNumberText, yearText] = dateMatch;
  const [day, month] = systemWritesDayBeforeMonth() ? [+firstNumberText, +secondNumberText] : [+secondNumberText, +firstNumberText];
  const year = yearText?.length === TWO_DIGIT_YEAR_LENGTH ? CENTURY_START_YEAR + +yearText : +yearText;
  const date = yearText ? dateIfItExists(year, month, day) : upcomingDate(month, day);
  if (!date) return null;
  return { date: toIsoDate(date), title: title.slice(0, dateMatch.index) };
}

export function parseQuickAddText(text) {
  let title = text.trim(), time = '', date = '', priority = 'none';
  const priorityMatch = title.match(/\s!(high|medium|med|low|h|m|l)\b/i);
  if (priorityMatch) {
    priority = QUICK_ADD_PRIORITIES[priorityMatch[1].toLowerCase()];
    title = title.replace(priorityMatch[0], '');
  }
  const timeAfterDate = takeTrailingTime(title);
  if (timeAfterDate) ({ title, time } = timeAfterDate);
  const trailingDate = takeTrailingDate(title);
  if (trailingDate) ({ title, date } = trailingDate);
  const timeBeforeDate = !time && trailingDate && takeTrailingTime(title);
  if (timeBeforeDate) ({ title, time } = timeBeforeDate);
  return { title: title.trim() || text.trim(), time, date: date || todayIsoDate(), priority };
}
