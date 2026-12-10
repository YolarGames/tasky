import { select } from './element-helpers.js';
import { HOURS_PER_DAY } from './time-units.js';

const GREETINGS = [
  { untilHour: 12, text: 'Good morning', icon: '☀️' },
  { untilHour: 17, text: 'Good afternoon', icon: '🌤️' },
  { untilHour: 21, text: 'Good evening', icon: '🌙' },
  { untilHour: HOURS_PER_DAY, text: 'Good night', icon: '🌙' },
];
const SUN_ICON = '☀️';
export function renderGreeting() {
  const hour = new Date().getHours();
  const { text, icon } = GREETINGS.find((greeting) => hour < greeting.untilHour);
  select('#greeting').textContent = text;
  const greetingIcon = select('#greetingIcon');
  greetingIcon.textContent = icon;
  greetingIcon.classList.toggle('moon', icon !== SUN_ICON);
}
