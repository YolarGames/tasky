import { saveSettings, settings } from './machine-settings.js';
import { renderTaskList } from './task-list-view.js';

const SORT_FIELDS = [
  { name: 'status', label: 'Status' },
  { name: 'priority', label: 'Priority' },
  { name: 'dateTime', label: 'Date & Time' },
];

export function createSortingMenuRow() {
  const row = document.createElement('div');
  row.className = 'menu-item menu-switch-row sorting-row';
  row.innerHTML = SORT_FIELDS.map((field) => `<button data-sort-field="${field.name}">${field.label}</button>`).join('');
  const paint = () => row.querySelectorAll('[data-sort-field]').forEach((button) => button.classList.toggle('on', settings.sortBy[button.dataset.sortField]));
  row.querySelectorAll('[data-sort-field]').forEach((button) => button.onclick = () => {
    const field = button.dataset.sortField;
    settings.sortBy[field] = !settings.sortBy[field];
    saveSettings();
    paint();
    renderTaskList({ animate: true });
  });
  paint();
  return row;
}
