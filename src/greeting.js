import { select } from './element-helpers.js';
import { HOURS_PER_DAY } from './time-units.js';

const GREETINGS = [
  { untilHour: 12, text: 'Good morning', icon: '☀️', spins: true },
  { untilHour: 17, text: 'Good afternoon', icon: '🌤️', spins: false },
  { untilHour: 21, text: 'Good evening', icon: '🌙', spins: false },
  { untilHour: HOURS_PER_DAY, text: 'Good night', icon: '🌙', spins: false },
];
export function renderGreeting() {
  const hour = new Date().getHours();
  const { text, icon, spins } = GREETINGS.find((greeting) => hour < greeting.untilHour);
  select('#greeting').textContent = text;
  const greetingIcon = select('#greetingIcon');
  greetingIcon.textContent = icon;
  greetingIcon.classList.toggle('bobbing', !spins);
}
