import { showMenu } from './popup-menu.js';
import { changeTasksStatus, deleteTasks, duplicateTasks, moveTasksToCategory, setTasksPriority } from './task-actions.js';
import { openDetail } from './task-detail-panel.js';
import { PRIORITIES, STATUSES, getTask, priorityOf, state } from './task-store.js';

const statusIconHtml = (status) => `<span class="status-pill status-${status} icon-only"><span class="status-dot"></span></span>`;
export const priorityDotHtml = (priority) => `<span class="priority-dot" style="background:${PRIORITIES[priority].color}"></span>`;

const allTasksHave = (taskIds, readValue, value) => taskIds.every((taskId) => readValue(getTask(taskId)) === value);

const statusMenuItems = (taskIds) => Object.keys(STATUSES).map((status) => ({
  icon: statusIconHtml(status),
  label: STATUSES[status].label,
  checked: allTasksHave(taskIds, (task) => task.status, status),
  onClick: () => changeTasksStatus(taskIds, status),
}));

const priorityMenuItems = (taskIds) => Object.keys(PRIORITIES).map((priority) => ({
  icon: priorityDotHtml(priority),
  label: PRIORITIES[priority].label,
  checked: allTasksHave(taskIds, priorityOf, priority),
  onClick: () => setTasksPriority(taskIds, priority),
}));

export const showStatusMenu = (anchor, taskIds) => showMenu(anchor, statusMenuItems(taskIds));
export const showPriorityMenu = (anchor, taskIds) => showMenu(anchor, priorityMenuItems(taskIds));

function moveToCategoryMenuItems(taskIds) {
  const currentCategoryId = getTask(taskIds[0]).categoryId;
  const otherCategories = state.categories.filter((category) => category.id !== currentCategoryId);
  if (!otherCategories.length) return [];
  return [
    { separator: true },
    { label: 'Move to', header: true },
    ...otherCategories.map((category) => ({ icon: category.icon, label: category.name, onClick: () => moveTasksToCategory(taskIds, category.id) })),
  ];
}

export function showTaskMenu(taskIds, anchor, { offerOpenDetails = true } = {}) {
  showMenu(anchor, [
    ...(offerOpenDetails ? [{ icon: '📄', label: 'Open details', onClick: () => openDetail(taskIds[0]) }] : []),
    { label: 'Status', header: true },
    ...statusMenuItems(taskIds),
    { label: 'Priority', header: true },
    ...priorityMenuItems(taskIds),
    { separator: true },
    { icon: '📋', label: 'Duplicate', onClick: () => duplicateTasks(taskIds) },
    ...moveToCategoryMenuItems(taskIds),
    { separator: true },
    { icon: '🗑️', label: 'Delete', danger: true, onClick: () => deleteTasks(taskIds) },
  ]);
}
