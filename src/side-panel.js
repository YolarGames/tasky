import { nextFrame, wait } from './animation-timing.js';
import { api } from './desktop-bridge.js';

const SIDE_PANEL_FADE_OUT_MS = 200;

export async function expandSidePanel() {
  const side = await api.getExpandSide();
  document.body.classList.toggle('side-left', side === 'left');
  await api.setExpanded(true);
  document.body.classList.add('expanded');
  await nextFrame();
  await nextFrame();
  document.body.classList.add('open');
}

export async function fadeOutSidePanel() {
  document.body.classList.remove('open');
  await wait(SIDE_PANEL_FADE_OUT_MS);
}

export async function collapseSidePanel() {
  document.body.classList.remove('expanded');
  await api.setExpanded(false);
}
