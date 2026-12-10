import { renderTabs, renderTaskList } from './app.js';
import { renderProgressSummary } from './progress-summary.js';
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
