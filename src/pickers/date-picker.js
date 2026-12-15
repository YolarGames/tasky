import { parseIsoDate, toIsoDate, todayIsoDate } from '../date-time-format.js';
import { api } from '../desktop-bridge.js';
import { ICONS } from '../icons.js';
import { closeMenu, showMenu } from '../popup-menu.js';
import { DAYS_PER_WEEK } from '../time-units.js';

const CALENDAR_CELLS = 6 * DAYS_PER_WEEK;
const WEEKDAY_LABELS_FROM_SUNDAY = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
export function showDatePicker(anchor, selectedIsoDate, onPick) {
  const firstWeekdayFromSunday = new Intl.Locale(api.systemLocale).getWeekInfo().firstDay % DAYS_PER_WEEK;
  const weekdayLabels = [...WEEKDAY_LABELS_FROM_SUNDAY.slice(firstWeekdayFromSunday), ...WEEKDAY_LABELS_FROM_SUNDAY.slice(0, firstWeekdayFromSunday)];
  const daysSinceWeekStart = (date) => (date.getDay() - firstWeekdayFromSunday + DAYS_PER_WEEK) % DAYS_PER_WEEK;
  const shownMonth = selectedIsoDate ? parseIsoDate(selectedIsoDate) : new Date();
  shownMonth.setDate(1);
  const container = document.createElement('div');
  container.className = 'calendar';
  const today = todayIsoDate();
  const isoDateInDays = (days) => { const date = new Date(); date.setDate(date.getDate() + days); return toIsoDate(date); };
  const draw = (monthStep = 0) => {
    const firstCell = new Date(shownMonth); firstCell.setDate(1 - daysSinceWeekStart(firstCell));
    let cellsHtml = '';
    for (let cellIndex = 0; cellIndex < CALENDAR_CELLS; cellIndex++) {
      const date = new Date(firstCell); date.setDate(firstCell.getDate() + cellIndex);
      const isoDate = toIsoDate(date);
      const cellClasses = [
        date.getMonth() !== shownMonth.getMonth() && 'outside-month',
        isoDate === today && 'is-today',
        isoDate === selectedIsoDate && 'selected',
      ].filter(Boolean).join(' ');
      cellsHtml += `<button class="picker-cell ${cellClasses}" data-date="${isoDate}">${date.getDate()}</button>`;
    }
    const slideClass = monthStep < 0 ? 'from-left' : monthStep > 0 ? 'from-right' : '';
    container.innerHTML = `
      <div class="quick-picks">
        <button data-date="${isoDateInDays(0)}">Today</button><button data-date="${isoDateInDays(1)}">Tomorrow</button><button data-date="${isoDateInDays(DAYS_PER_WEEK)}">Next week</button>
      </div>
      <div class="calendar-header">
        <div class="calendar-month-nav">
          <span class="calendar-month">${shownMonth.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</span>
          <button class="month-nav" data-month-step="-1">${ICONS.chevronLeft}</button><button class="month-nav" data-month-step="1">${ICONS.chevronRight}</button>
        </div>
        <button class="clear-button">Clear</button>
      </div>
      <div class="calendar-grid ${slideClass}">
        ${weekdayLabels.map((weekday) => `<span class="weekday">${weekday}</span>`).join('')}${cellsHtml}
      </div>`;
    container.querySelectorAll('[data-date]').forEach((button) => button.onclick = () => { closeMenu(); onPick(button.dataset.date); });
    container.querySelectorAll('[data-month-step]').forEach((button) => button.onclick = () => {
      const step = +button.dataset.monthStep;
      shownMonth.setMonth(shownMonth.getMonth() + step);
      draw(step);
    });
    container.querySelector('.clear-button').onclick = () => { closeMenu(); onPick(''); };
  };
  draw();
  showMenu(anchor, [{ custom: () => container }]);
}
