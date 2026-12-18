import { popCheckbox } from './celebration-effects.js';
import { caretOffsetWithin, fitTextareaHeight, placeCaret, select, textOffsetFromPoint } from './element-helpers.js';
import { ICONS } from './icons.js';
import { enableRowReordering, findItemToFollow } from './list-reordering.js';
import { isBeingEdited, openTaskId } from './task-detail-panel.js';
import { updateTaskRow } from './task-list-view.js';
import { createId, getTask, lastIdOf, recordChange } from './task-store.js';
import { linkAt, linkifiedHtml, openLink } from './text-links.js';

const subtaskListElement = select('#detailSubtasks');
let subtaskRedrawSkippedWhileEditing = false;
const subtaskCountText = (task) => `${task.subtasks.filter((subtask) => subtask.done).length} / ${task.subtasks.length}`;

function refreshSubtasksAfterChange() {
  renderSubtasks();
  updateTaskRow(openTaskId);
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
      <span class="subtask-text" spellcheck="false">${linkifiedHtml(subtask.text)}</span>
      <button class="delete-button" title="Remove">${ICONS.close}</button>
    </li>`).join('');
}

const getOpenTaskSubtask = (subtaskId) => getTask(openTaskId).subtasks.find((subtask) => subtask.id === subtaskId);
let subtaskTextWhenEditingStarted = '';

function startEditingSubtask(row, textElement, clickEvent) {
  subtaskTextWhenEditingStarted = textElement.textContent;
  const caretOffset = textOffsetFromPoint(textElement, clickEvent.clientX, clickEvent.clientY);
  textElement.textContent = subtaskTextWhenEditingStarted;
  row.draggable = false;
  textElement.contentEditable = 'plaintext-only';
  textElement.focus();
  placeCaret(textElement, caretOffset);
}

function handleSubtaskTextClick(row, textElement, event) {
  if (textElement.isContentEditable) {
    const url = event.ctrlKey && linkAt(textElement.textContent, caretOffsetWithin(textElement));
    if (url) openLink(url);
    return;
  }
  const link = event.target.closest('.text-link');
  if (link && event.ctrlKey) return openLink(link.dataset.url);
  startEditingSubtask(row, textElement, event);
}

function openSubtaskLinkOnDoubleClick(event) {
  const textElement = event.target.closest('.subtask-text');
  const isDoubleClickWhileEditing = event.detail === 2 && textElement?.isContentEditable;
  const url = isDoubleClickWhileEditing && linkAt(textElement.textContent, caretOffsetWithin(textElement)); if (!url) return;
  event.preventDefault();
  openLink(url);
  textElement.blur();
}

function enableSubtaskRowReordering() {
  enableRowReordering({
    list: subtaskListElement,
    rowSelector: '.subtask',
    getItems: () => getTask(openTaskId).subtasks,
    findItem: getOpenTaskSubtask,
    onReorder: (subtask, dropTarget) => {
      const subtaskToFollow = findItemToFollow(getTask(openTaskId).subtasks, subtask, dropTarget);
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
      updateTaskRow(openTaskId);
    } else if (event.target.closest('.delete-button')) {
      recordChange({ type: 'subtaskDeleted', taskId: openTaskId, subtaskId: subtask.id });
      refreshSubtasksAfterChange();
    } else if (event.target.closest('.subtask-text')) {
      handleSubtaskTextClick(row, event.target.closest('.subtask-text'), event);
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
    event.target.innerHTML = linkifiedHtml(event.target.textContent);
    if (subtaskRedrawSkippedWhileEditing) renderSubtasks();
  });
  subtaskListElement.addEventListener('mousedown', openSubtaskLinkOnDoubleClick);
  subtaskListElement.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && event.target.classList.contains('subtask-text')) { event.preventDefault(); event.target.blur(); }
  });
  enableSubtaskRowReordering();
}
