import { formatHHMM, padTimePart, parseHHMM } from '../date-time-format.js';
import { closeMenu, showMenu } from '../popup-menu.js';
import { settings } from '../machine-settings.js';
import { HOURS_PER_DAY, HOURS_PER_HALF_DAY, MINUTES_PER_HOUR } from '../time-units.js';

const PICKER_MINUTES = [0, 15, 30, 45];
const PICKER_HOURS_12 = [...Array(HOURS_PER_HALF_DAY).keys()].map((hour) => hour || HOURS_PER_HALF_DAY);
const PICKER_HOURS_24 = [...Array(HOURS_PER_DAY).keys()];
function parseTypedTime(digits) {
  const readings = {
    1: [[digits, '0']],
    2: [[digits, '0'], [digits[0], digits[1] + '0']],
    3: [[digits.slice(0, 2), digits[2] + '0'], [digits[0], digits.slice(1)]],
    4: [[digits.slice(0, 2), digits.slice(2)]],
  }[digits.length] ?? [];
  return readings
    .map(([hourText, minuteText]) => ({ hour: +hourText, minute: +minuteText }))
    .find(({ hour, minute }) => hour < HOURS_PER_DAY && minute < MINUTES_PER_HOUR) ?? null;
}
export function showTimePicker(anchor, selectedTime, onPick) {
  const twelveHour = !settings.use24HourTime;
  let pickedTime = selectedTime;
  let isPm = (selectedTime ? parseHHMM(selectedTime).hour : new Date().getHours()) >= HOURS_PER_HALF_DAY;
  let acceptedDigits = '';
  const container = document.createElement('div');
  container.className = 'time-picker';
  const pickerHours = twelveHour ? PICKER_HOURS_12 : PICKER_HOURS_24;
  container.innerHTML = `
    <div class="time-field-row">
      <input class="time-field" inputmode="numeric" maxlength="4" placeholder="Type a time">
      <button class="clear-button">Clear</button>
    </div>
    ${twelveHour ? '<div class="quick-picks meridiem-picks"><button data-meridiem="am">AM</button><button data-meridiem="pm">PM</button></div>' : ''}
    <div class="hour-grid ${twelveHour ? 'twelve-hour' : ''}">${pickerHours.map((hour) => `<button class="picker-cell" data-hour="${hour}">${twelveHour ? hour : padTimePart(hour)}</button>`).join('')}</div>
    <div class="minute-grid">${PICKER_MINUTES.map((minute) => `<button class="picker-cell" data-minute="${minute}">:${padTimePart(minute)}</button>`).join('')}</div>`;
  const field = container.querySelector('.time-field');

  const hourOfCell = (cellHour) => (twelveHour ? (cellHour % HOURS_PER_HALF_DAY) + (isPm ? HOURS_PER_HALF_DAY : 0) : cellHour);
  const isTwelveHourReading = (hour) => twelveHour && hour >= 1 && hour <= HOURS_PER_HALF_DAY;
  const typedTime = () => {
    const reading = parseTypedTime(field.value);
    if (!reading) return null;
    return { hour: isTwelveHourReading(reading.hour) ? hourOfCell(reading.hour) : reading.hour, minute: reading.minute };
  };
  const shownTime = () => typedTime() ?? (pickedTime ? parseHHMM(pickedTime) : null);
  const pickAndClose = (time) => { closeMenu(); onPick(formatHHMM(time.hour, time.minute)); };

  const paint = () => {
    const shown = shownTime();
    container.querySelectorAll('[data-meridiem]').forEach((button) => button.classList.toggle('on', (button.dataset.meridiem === 'pm') === isPm));
    container.querySelectorAll('[data-hour]').forEach((button) => button.classList.toggle('selected', !!shown && hourOfCell(+button.dataset.hour) === shown.hour));
    container.querySelectorAll('[data-minute]').forEach((button) => {
      button.classList.toggle('selected', !!shown && shown.minute === +button.dataset.minute);
      button.disabled = !shown;
    });
  };

  container.querySelectorAll('[data-meridiem]').forEach((button) => button.onclick = () => { isPm = button.dataset.meridiem === 'pm'; paint(); });
  container.querySelectorAll('[data-hour]').forEach((button) => button.onclick = () => {
    pickedTime = formatHHMM(hourOfCell(+button.dataset.hour), 0);
    field.value = acceptedDigits = '';
    onPick(pickedTime);
    paint();
  });
  container.querySelectorAll('[data-minute]').forEach((button) => button.onclick = () => pickAndClose({ hour: shownTime().hour, minute: +button.dataset.minute }));
  container.querySelector('.clear-button').onclick = () => { closeMenu(); onPick(''); };

  field.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      const time = typedTime();
      if (time) pickAndClose(time);
    } else if (twelveHour && /^[ap]$/i.test(event.key)) {
      event.preventDefault();
      isPm = event.key.toLowerCase() === 'p';
      paint();
    }
  });
  field.addEventListener('input', () => {
    const reading = parseTypedTime(field.value);
    const isValidDigits = /^\d+$/.test(field.value) && reading;
    if (field.value !== '' && !isValidDigits) { field.value = acceptedDigits; return; }
    acceptedDigits = field.value;
    if (reading && twelveHour && !isTwelveHourReading(reading.hour)) isPm = reading.hour >= HOURS_PER_HALF_DAY;
    paint();
  });

  showMenu(anchor, [{ custom: () => container }]);
  paint();
  field.focus();
}
