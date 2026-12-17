import { api } from './desktop-bridge.js';
import { select } from './element-helpers.js';

export let foundUpdate = null;

function renderNewVersionDot() {
  select('#menuButton').classList.toggle('has-new-version', !!foundUpdate && !foundUpdate.seen);
}

async function loadFoundUpdate() {
  foundUpdate = await api.getUpdate();
  renderNewVersionDot();
}

export function markFoundUpdateSeen() {
  if (!foundUpdate || foundUpdate.seen) return;
  foundUpdate.seen = true;
  api.markUpdateSeen();
  renderNewVersionDot();
}

export function initAppUpdate() {
  api.onUpdateFound(loadFoundUpdate);
  loadFoundUpdate();
}
