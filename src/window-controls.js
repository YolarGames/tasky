import { api } from './desktop-bridge.js';
import { select } from './element-helpers.js';
import { ICONS } from './icons.js';
import { settings } from './machine-settings.js';
import { closePatchNotes } from './patch-notes-panel.js';
import { closeDetail } from './task-detail-panel.js';
import { EMPTY_LIST_HTML } from './task-list-view.js';
import { showToast } from './toast.js';

const MIN_VISIBLE_TASKS = 3;
const TASK_ROW_HEIGHT = 46;

let isMini = false;
let sceneCardSpace = 0;
let minTaskListSpace = 0;
let minHeightWithDailyProgress = 0;
let dailyProgressHeight = 0;

function renderPinButton(pinned) {
  select('#pinButton').classList.toggle('on', pinned);
  select('#pinButton').title = pinned ? 'Unpin (stop keeping on top)' : 'Keep on top';
}

async function togglePin() {
  const pinned = await api.togglePin();
  renderPinButton(pinned);
  showToast(pinned ? '📌 Pinned — stays above other apps' : 'Unpinned — other apps can cover it');
}

async function toggleMini() {
  if (!isMini) { await closeDetail(); await closePatchNotes(); }
  isMini = !isMini;
  if (isMini) { document.body.classList.add('mini'); await api.setMini(true); }
  else { await api.setMini(false); document.body.classList.remove('mini'); }
  select('#miniButton').title = isMini ? 'Expand' : 'Collapse';
  select('#miniButton').innerHTML = isMini ? ICONS.expand : ICONS.collapse;
}

function measureEmptyListHeight() {
  const list = select('#taskList');
  list.innerHTML = EMPTY_LIST_HTML;
  const listStyle = getComputedStyle(list);
  const height = list.firstElementChild.offsetHeight + parseFloat(listStyle.paddingTop) + parseFloat(listStyle.paddingBottom);
  list.innerHTML = '';
  return height;
}

function measureMinHeights() {
  const sceneCard = select('#sceneCard');
  const taskList = select('#taskList');
  sceneCardSpace = sceneCard.offsetHeight + parseFloat(getComputedStyle(sceneCard).marginTop);
  sceneCard.style.setProperty('--scene-card-height', `${sceneCard.offsetHeight}px`);
  minTaskListSpace = Math.max(MIN_VISIBLE_TASKS * TASK_ROW_HEIGHT, measureEmptyListHeight());
  minHeightWithDailyProgress = Math.ceil(window.innerHeight - taskList.offsetHeight - sceneCardSpace + minTaskListSpace);
  dailyProgressHeight = select('#dailyProgress').offsetHeight + parseFloat(getComputedStyle(taskList).marginTop);
}

function fitSceneCard() {
  const sceneCard = select('#sceneCard');
  const spaceTakenByScene = sceneCard.offsetHeight + parseFloat(getComputedStyle(sceneCard).marginTop);
  const listSpaceWithoutScene = select('#taskList').offsetHeight + spaceTakenByScene;
  sceneCard.classList.toggle('no-room', listSpaceWithoutScene - sceneCardSpace < minTaskListSpace);
}

export function renderDailyProgress() {
  select('#dailyProgress').hidden = !settings.showDailyProgress;
  api.setMinHeight(minHeightWithDailyProgress - (settings.showDailyProgress ? 0 : dailyProgressHeight));
  fitSceneCard();
}

function initResizeEdge() {
  const resizeEdge = select('#resizeEdge');
  resizeEdge.addEventListener('pointerdown', (event) => {
    resizeEdge.setPointerCapture(event.pointerId);
    resizeEdge.classList.add('dragging');
    api.startResize();
  });
  resizeEdge.addEventListener('lostpointercapture', () => {
    resizeEdge.classList.remove('dragging');
    api.endResize();
  });
}

export async function initWindowControls() {
  measureMinHeights();
  api.setMinHeight(minHeightWithDailyProgress);
  fitSceneCard();
  window.addEventListener('resize', fitSceneCard);
  select('#pinButton').onclick = togglePin;
  api.onPinChanged(renderPinButton);
  select('#hideButton').onclick = () => api.hide();
  select('#miniButton').onclick = toggleMini;
  select('#header').addEventListener('dblclick', (event) => { if (!event.target.closest('button')) toggleMini(); });
  initResizeEdge();
  renderPinButton(await api.isPinned());
}
