import { renderTabs } from './category-tabs.js';
import { renderProgressSummary } from './progress-summary.js';
import { renderTaskList } from './task-list-view.js';

export function refreshAfterChange({ tabs = false, animateList = false } = {}) {
  if (tabs) renderTabs();
  renderTaskList({ animate: animateList });
  renderProgressSummary();
}
