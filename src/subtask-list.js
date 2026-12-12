import { popCheckbox } from './celebration-effects.js';
import { fitTextareaHeight, select } from './element-helpers.js';
import { escapeHtml } from './html-escaping.js';
import { ICONS } from './icons.js';
import { enableRowReordering } from './list-reordering.js';
import { isBeingEdited, openTaskId } from './task-detail-panel.js';
import { rerenderTaskRow } from './task-list-view.js';
import { createId, getTask, lastIdOf, recordChange } from './task-store.js';

const subtaskListElement = select('#detailSubtasks');
let subtaskRedrawSkippedWhileEditing = false;
const subtaskCountText = (task) => `${task.subtasks.filter((subtask) => subtask.done).length} / ${task.subtasks.length}`;

function refreshSubtasksAfterChange() {
  renderSubtasks();
  rerenderTaskRow(openTaskId);
}

export function renderSubtasks() {
  const task = getTask(openTaskId);
  select('#detailSubtaskCount').textContent = subtaskCountText(task);
  const editedSubtaskText = subtaskListElement.querySelector('[contenteditable]');
  subtaskRedrawSkippedWhileEditing = !!editedSubtaskText && isBeingEdited(editedSubtaskText);
  if (subtaskRedrawSkippedWhileEditing) return;
  subtaskListElement.innerHTML = task.subtasks.map((subtask) => `
    <li class="subtask ${subtask.done ? 'done' : ''}" data-id="${subtask.id}" draggable="true">
      <button class="checkbox ${subtask.done ? 'on' : ''}">${ICONS.check}</button>
      <span class="subtask-text" spellcheck="false">${escapeHtml(subtask.text)}</span>
      <button class="delete-button" title="Remove">${ICONS.close}</button>
    </li>`).join('');
}

const getOpenTaskSubtask = (subtaskId) => getTask(openTaskId).subtasks.find((subtask) => subtask.id === subtaskId);
let subtaskTextWhenEditingStarted = '';

function startEditingSubtask(row, textElement, clickEvent) {
  subtaskTextWhenEditingStarted = textElement.textContent;
  row.draggable = false;
  textElement.contentEditable = 'plaintext-only';
  textElement.focus();
  const caret = document.caretRangeFromPoint(clickEvent.clientX, clickEvent.clientY);
  getSelection().removeAllRanges();
  getSelection().addRange(caret);
}

function enableSubtaskRowReordering() {
  enableRowReordering({
    list: subtaskListElement,
    rowSelector: '.subtask',
    getItems: () => getTask(openTaskId).subtasks,
    findItem: getOpenTaskSubtask,
    onReorder: (subtask, subtaskToFollow) => {
      recordChange({ type: 'subtaskMoved', taskId: openTaskId, subtaskId: subtask.id, afterSubtaskId: subtaskToFollow?.id ?? null });
      renderSubtasks();
    },
  });
}

export function initSubtaskList() {
  select('#detailSubtaskForm').addEventListener('submit', (event) => {
    event.preventDefault();
    const input = select('#detailSubtaskInput');
    const text = input.value.trim(); if (!text) return;
    const subtask = { id: createId(), text, done: false };
    recordChange({ type: 'subtaskAdded', taskId: openTaskId, subtask, afterSubtaskId: lastIdOf(getTask(openTaskId).subtasks) });
    input.value = '';
    fitTextareaHeight(input);
    refreshSubtasksAfterChange();
  });
  const subtaskInput = select('#detailSubtaskInput');
  subtaskInput.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' || event.isComposing) return;
    event.preventDefault();
    select('#detailSubtaskForm').requestSubmit();
  });
  subtaskInput.addEventListener('input', () => {
    if (subtaskInput.value.includes('\n')) subtaskInput.value = subtaskInput.value.replace(/\n/g, ' ');
    fitTextareaHeight(subtaskInput);
  });
  subtaskListElement.addEventListener('click', (event) => {
    const row = event.target.closest('.subtask'); if (!row) return;
    const task = getTask(openTaskId);
    const subtask = getOpenTaskSubtask(row.dataset.id);
    if (event.target.closest('.checkbox')) {
      recordChange({ type: 'subtaskUpdated', taskId: openTaskId, subtaskId: subtask.id, fields: { done: !subtask.done } });
      row.classList.toggle('done', subtask.done);
      const checkbox = row.querySelector('.checkbox');
      checkbox.classList.toggle('on', subtask.done);
      popCheckbox(checkbox, subtask.done);
      select('#detailSubtaskCount').textContent = subtaskCountText(task);
      rerenderTaskRow(openTaskId);
    } else if (event.target.closest('.delete-button')) {
      recordChange({ type: 'subtaskDeleted', taskId: openTaskId, subtaskId: subtask.id });
      refreshSubtasksAfterChange();
    } else if (event.target.closest('.subtask-text') && !event.target.isContentEditable) {
      startEditingSubtask(row, event.target.closest('.subtask-text'), event);
    }
  });
  subtaskListElement.addEventListener('focusout', (event) => {
    if (!event.target.classList.contains('subtask-text')) return;
    const row = event.target.closest('.subtask');
    event.target.removeAttribute('contenteditable');
    row.draggable = true;
    const subtask = getOpenTaskSubtask(row.dataset.id);
    const textChanged = event.target.textContent !== subtaskTextWhenEditingStarted;
    if (subtask && textChanged) recordChange({ type: 'subtaskUpdated', taskId: openTaskId, subtaskId: subtask.id, fields: { text: event.target.textContent } });
    if (subtaskRedrawSkippedWhileEditing) renderSubtasks();
  });
  subtaskListElement.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && event.target.classList.contains('subtask-text')) { event.preventDefault(); event.target.blur(); }
  });
  enableSubtaskRowReordering();
}
