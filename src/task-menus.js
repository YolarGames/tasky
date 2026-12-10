import { showMenu } from './popup-menu.js';
import { changeTaskStatus, deleteTask, duplicateTask, moveTaskToCategory, setTaskPriority } from './task-actions.js';
import { openDetail } from './task-detail-panel.js';
import { PRIORITIES, PRIORITY_ORDER, STATUSES, STATUS_ORDER, getTask, priorityOf, state } from './task-store.js';

const statusIconHtml = (status) => `<span class="status-pill status-${status} icon-only"><span class="status-dot"></span></span>`;
const priorityDotHtml = (priority) => `<span class="priority-dot" style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${PRIORITIES[priority].color}"></span>`;

const statusMenuItems = (task) => STATUS_ORDER.map((status) => ({
  icon: statusIconHtml(status),
  label: STATUSES[status].label,
  checked: task.status === status,
  onClick: () => changeTaskStatus(task.id, status),
}));

const priorityMenuItems = (task) => PRIORITY_ORDER.map((priority) => ({
  icon: priorityDotHtml(priority),
  label: PRIORITIES[priority].label,
  checked: priorityOf(task) === priority,
  onClick: () => setTaskPriority(task.id, priority),
}));

export const showStatusMenu = (anchor, task) => showMenu(anchor, statusMenuItems(task));
export const showPriorityMenu = (anchor, task) => showMenu(anchor, priorityMenuItems(task));

function moveToCategoryMenuItems(task) {
  const otherCategories = state.categories.filter((category) => category.id !== task.categoryId);
  if (!otherCategories.length) return [];
  return [
    { separator: true },
    { label: 'Move to', header: true },
    ...otherCategories.map((category) => ({ icon: category.icon, label: category.name, onClick: () => moveTaskToCategory(task.id, category.id) })),
  ];
}

export function showTaskMenu(taskId, anchor, { offerOpenDetails = true } = {}) {
  const task = getTask(taskId);
  showMenu(anchor, [
    ...(offerOpenDetails ? [{ icon: '📄', label: 'Open details', onClick: () => openDetail(taskId) }] : []),
    { label: 'Status', header: true },
    ...statusMenuItems(task),
    { label: 'Priority', header: true },
    ...priorityMenuItems(task),
    { separator: true },
    { icon: '📋', label: 'Duplicate', onClick: () => duplicateTask(taskId) },
    ...moveToCategoryMenuItems(task),
    { separator: true },
    { icon: '🗑️', label: 'Delete', danger: true, onClick: () => deleteTask(taskId) },
  ]);
}
