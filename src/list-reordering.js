const clearRowDropMarks = (list) => list.querySelectorAll('.drop-above, .drop-below').forEach((row) => row.classList.remove('drop-above', 'drop-below'));
const isBefore = (items, first, second) => items.indexOf(first) < items.indexOf(second);

function findItemToFollow(items, item, target) {
  if (isBefore(items, item, target)) return target;
  const itemsWithoutMoved = items.filter((other) => other !== item);
  return itemsWithoutMoved[itemsWithoutMoved.indexOf(target) - 1] ?? null;
}

export function enableRowReordering({ list, rowSelector, getItems, findItem, canReorder = (dragged, target) => dragged !== target, onReorder, onDragEnd = () => {} }) {
  let draggedItem = null;
  const endDrag = () => {
    draggedItem = null;
    clearRowDropMarks(list);
    list.querySelectorAll(`${rowSelector}.dragging`).forEach((row) => row.classList.remove('dragging'));
    onDragEnd();
  };
  list.addEventListener('dragstart', (event) => {
    const row = event.target.closest(rowSelector); if (!row) return;
    draggedItem = findItem(row.dataset.id);
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', row.dataset.id);
    row.addEventListener('dragend', endDrag, { once: true });
    requestAnimationFrame(() => row.classList.add('dragging'));
  });
  list.addEventListener('dragover', (event) => {
    if (!draggedItem) return;
    clearRowDropMarks(list);
    const row = event.target.closest(rowSelector); if (!row) return;
    const target = findItem(row.dataset.id);
    if (!canReorder(draggedItem, target)) return;
    event.preventDefault();
    row.classList.add(isBefore(getItems(), draggedItem, target) ? 'drop-below' : 'drop-above');
  });
  list.addEventListener('drop', (event) => {
    if (!draggedItem) return;
    event.preventDefault();
    const dragged = draggedItem;
    const target = findItem(event.target.closest(rowSelector).dataset.id);
    endDrag();
    onReorder(dragged, findItemToFollow(getItems(), dragged, target));
  });
  return { getDraggedItem: () => draggedItem, endDrag };
}
