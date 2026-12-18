const DROP_MARK_CLASSES = ['drop-before', 'drop-after'];
const isBefore = (items, first, second) => items.indexOf(first) < items.indexOf(second);

export function orderAfterDrop(items, item, target, movedItems = [item]) {
  const itemsWithoutMoved = items.filter((other) => !movedItems.includes(other));
  const targetIndex = itemsWithoutMoved.indexOf(target);
  const dropIndex = isBefore(items, item, target) ? targetIndex + 1 : targetIndex;
  itemsWithoutMoved.splice(dropIndex, 0, ...items.filter((other) => movedItems.includes(other)));
  return itemsWithoutMoved;
}

export function findItemToFollow(items, item, target) {
  const reorderedItems = orderAfterDrop(items, item, target);
  return reorderedItems[reorderedItems.indexOf(item) - 1] ?? null;
}

export function enableRowReordering({ list, rowSelector, getItems, findItem, canReorder = (dragged, target) => dragged !== target, onReorder, onDragEnd = () => {} }) {
  let draggedItem = null;
  let dropTarget = null;
  let markedRow = null;

  const markDropTarget = (row, target) => {
    if (row === markedRow) return;
    markedRow?.classList.remove(...DROP_MARK_CLASSES);
    markedRow = row;
    dropTarget = target;
    row?.classList.add(isBefore(getItems(), draggedItem, target) ? 'drop-after' : 'drop-before');
  };
  const endDrag = () => {
    markDropTarget(null, null);
    draggedItem = null;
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
    const row = event.target.closest(rowSelector);
    if (!row) {
      if (dropTarget) event.preventDefault();
      return;
    }
    const target = findItem(row.dataset.id);
    if (!canReorder(draggedItem, target)) { markDropTarget(null, null); return; }
    event.preventDefault();
    markDropTarget(row, target);
  });
  list.addEventListener('dragleave', (event) => {
    if (draggedItem && !list.contains(event.relatedTarget)) markDropTarget(null, null);
  });
  list.addEventListener('drop', (event) => {
    if (!draggedItem || !dropTarget) return;
    event.preventDefault();
    const dragged = draggedItem;
    const target = dropTarget;
    endDrag();
    onReorder(dragged, target);
  });
  return { getDraggedItem: () => draggedItem, endDrag };
}
