import { renderTabs } from './app.js';
import { renderProgressSummary } from './progress-summary.js';
import { renderTaskList } from './task-list-view.js';
import { scheduleSave } from './task-store.js';

export function refreshAfterChange({ tabs = false, animateList = false } = {}) {
  scheduleSave();
  if (tabs) renderTabs();
  renderTaskList({ animate: animateList });
  renderProgressSummary();
}

export function refreshTabsAfterChange() {
  scheduleSave();
  renderTabs();
  renderProgressSummary();
}
