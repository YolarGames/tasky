import { formatHHMM } from './date-time-format.js';
import { HOURS_PER_DAY, HOURS_PER_HALF_DAY, MINUTES_PER_HOUR } from './time-units.js';

const QUICK_ADD_PRIORITIES = { high: 'high', med: 'medium', medium: 'medium', low: 'low' };
export function parseQuickAddText(text) {
  let title = text.trim(), time = '', priority = 'none';
  const priorityMatch = title.match(/\s!(high|med|medium|low)\b/i);
  if (priorityMatch) {
    priority = QUICK_ADD_PRIORITIES[priorityMatch[1].toLowerCase()];
    title = title.replace(priorityMatch[0], '');
  }
  const timeMatch = title.match(/\s+(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)\s*$/i) || title.match(/\s+(?:at\s+)?([01]?\d|2[0-3]):([0-5]\d)\s*$/);
  if (timeMatch) {
    const [, hourText, minuteText, meridiemText] = timeMatch;
    let hour = +hourText;
    const minute = minuteText ? +minuteText : 0;
    const meridiem = meridiemText?.toLowerCase();
    if (meridiem === 'pm' && hour < HOURS_PER_HALF_DAY) hour += HOURS_PER_HALF_DAY;
    if (meridiem === 'am' && hour === HOURS_PER_HALF_DAY) hour = 0;
    if (hour < HOURS_PER_DAY && minute < MINUTES_PER_HOUR) { time = formatHHMM(hour, minute); title = title.slice(0, timeMatch.index); }
  }
  return { title: title.trim() || text.trim(), time, priority };
}
