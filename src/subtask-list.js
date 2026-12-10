import { popCheckbox } from './celebration-effects.js';
import { fitTextareaHeight, select } from './element-helpers.js';
import { escapeHtml } from './html-escaping.js';
import { enableRowReordering } from './list-reordering.js';
import { openTaskId } from './task-detail-panel.js';
import { ICON_CHECK, ICON_CLOSE, rerenderTaskRow } from './task-list-view.js';
import { createId, getTask, scheduleSave } from './task-store.js';

const subtaskCountText = (task) => `${task.subtasks.filter((subtask) => subtask.done).length} / ${task.subtasks.length}`;

function refreshSubtasksAfterChange() {
  scheduleSave();
  renderSubtasks();
  rerenderTaskRow(openTaskId);
}

export function renderSubtasks() {
  const task = getTask(openTaskId);
  select('#detailSubtaskCount').textContent = subtaskCountText(task);
  select('#detailSubtasks').innerHTML = task.subtasks.map((subtask) => `
    <li class="subtask ${subtask.done ? 'done' : ''}" data-id="${subtask.id}" draggable="true">
      <button class="checkbox ${subtask.done ? 'on' : ''}">${ICON_CHECK}</button>
      <span class="subtask-text" spellcheck="false">${escapeHtml(subtask.text)}</span>
      <button class="delete-button" title="Remove">${ICON_CLOSE}</button>
    </li>`).join('');
}

const subtaskListElement = select('#detailSubtasks');
const getOpenTaskSubtask = (subtaskId) => getTask(openTaskId).subtasks.find((subtask) => subtask.id === subtaskId);

function startEditingSubtask(row, textElement, clickEvent) {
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
    onReorder: () => { scheduleSave(); renderSubtasks(); },
  });
}

export function initSubtaskList() {
  select('#detailSubtaskForm').addEventListener('submit', (event) => {
    event.preventDefault();
    const input = select('#detailSubtaskInput');
    const text = input.value.trim(); if (!text) return;
    getTask(openTaskId).subtasks.push({ id: createId(), text, done: false });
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
      subtask.done = !subtask.done;
      row.classList.toggle('done', subtask.done);
      const checkbox = row.querySelector('.checkbox');
      checkbox.classList.toggle('on', subtask.done);
      popCheckbox(checkbox, subtask.done);
      select('#detailSubtaskCount').textContent = subtaskCountText(task);
      scheduleSave(); rerenderTaskRow(openTaskId);
    } else if (event.target.closest('.delete-button')) {
      task.subtasks = task.subtasks.filter((other) => other.id !== subtask.id);
      refreshSubtasksAfterChange();
    } else if (event.target.closest('.subtask-text') && !event.target.isContentEditable) {
      startEditingSubtask(row, event.target.closest('.subtask-text'), event);
    }
  });
  subtaskListElement.addEventListener('focusout', (event) => {
    if (!event.target.classList.contains('subtask-text')) return;
    event.target.removeAttribute('contenteditable');
    event.target.closest('.subtask').draggable = true;
  });
  subtaskListElement.addEventListener('input', (event) => {
    const row = event.target.closest('.subtask'); if (!row) return;
    getOpenTaskSubtask(row.dataset.id).text = event.target.textContent;
    scheduleSave();
  });
  subtaskListElement.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && event.target.classList.contains('subtask-text')) { event.preventDefault(); event.target.blur(); }
  });
  enableSubtaskRowReordering();
}
