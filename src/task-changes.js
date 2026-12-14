const findById = (items, id) => items.find((item) => item.id === id);
const indexById = (items, id) => items.findIndex((item) => item.id === id);

function removeById(items, id) {
  const index = indexById(items, id);
  if (index >= 0) items.splice(index, 1);
}

function insertAfter(items, item, afterId) {
  removeById(items, item.id);
  const copy = structuredClone(item);
  if (afterId === null) return items.unshift(copy);
  const anchorIndex = indexById(items, afterId);
  if (anchorIndex < 0) return items.push(copy);
  items.splice(anchorIndex + 1, 0, copy);
}

function moveAfter(items, id, afterId) {
  const item = findById(items, id);
  const anchorMissing = afterId !== null && !findById(items, afterId);
  if (!item || anchorMissing) return;
  removeById(items, id);
  if (afterId === null) return items.unshift(item);
  items.splice(indexById(items, afterId) + 1, 0, item);
}

function arrangeInOwnPlaces(items, orderedIds) {
  const places = items.flatMap((item, index) => (orderedIds.includes(item.id) ? [index] : []));
  const orderedItems = orderedIds.map((id) => findById(items, id)).filter(Boolean);
  places.forEach((place, orderIndex) => { items[place] = orderedItems[orderIndex]; });
}

const CHANGES_THAT_RESTORE_DELETED_PARENTS = new Set(['taskAdded', 'taskUpdated', 'subtaskAdded', 'subtaskUpdated', 'categoryUpdated']);

function restoreDeletedParents(data, change) {
  if (!CHANGES_THAT_RESTORE_DELETED_PARENTS.has(change.type)) return;
  if (change.category && !findById(data.categories, change.category.id)) data.categories.push(structuredClone(change.category));
  if (change.task && !findById(data.tasks, change.task.id)) data.tasks.push(structuredClone(change.task));
}

const CHANGE_APPLIERS = {
  taskAdded: (data, change) => insertAfter(data.tasks, change.task, change.afterTaskId),
  taskDeleted: (data, change) => removeById(data.tasks, change.taskId),
  taskUpdated: (data, change) => Object.assign(findById(data.tasks, change.taskId), change.fields),
  taskMoved: (data, change) => moveAfter(data.tasks, change.taskId, change.afterTaskId),
  tasksArranged: (data, change) => arrangeInOwnPlaces(data.tasks, change.taskIds),
  subtaskAdded: (data, change) => insertAfter(findById(data.tasks, change.taskId).subtasks, change.subtask, change.afterSubtaskId),
  subtaskDeleted: (data, change) => {
    const task = findById(data.tasks, change.taskId);
    if (task) removeById(task.subtasks, change.subtaskId);
  },
  subtaskUpdated: (data, change) => {
    const subtasks = findById(data.tasks, change.taskId).subtasks;
    if (!findById(subtasks, change.subtaskId)) subtasks.push(structuredClone(findById(change.task.subtasks, change.subtaskId)));
    Object.assign(findById(subtasks, change.subtaskId), change.fields);
  },
  subtaskMoved: (data, change) => {
    const task = findById(data.tasks, change.taskId);
    if (task) moveAfter(task.subtasks, change.subtaskId, change.afterSubtaskId);
  },
  categoryAdded: (data, change) => insertAfter(data.categories, change.category, change.afterCategoryId),
  categoryDeleted: (data, change) => {
    removeById(data.categories, change.categoryId);
    data.tasks = data.tasks.filter((task) => task.categoryId !== change.categoryId);
  },
  categoryUpdated: (data, change) => Object.assign(findById(data.categories, change.categoryId), change.fields),
  categoryMoved: (data, change) => moveAfter(data.categories, change.categoryId, change.afterCategoryId),
};

export function applyChange(data, change) {
  restoreDeletedParents(data, change);
  CHANGE_APPLIERS[change.type](data, change);
}

export function recordRestoreSnapshots(data, change) {
  const taskId = change.taskId ?? change.task?.id;
  const task = taskId && findById(data.tasks, taskId);
  if (task) change.task = structuredClone(task);
  const categoryId = task ? task.categoryId : change.categoryId ?? change.category?.id;
  const category = categoryId && findById(data.categories, categoryId);
  if (category) change.category = structuredClone(category);
}
