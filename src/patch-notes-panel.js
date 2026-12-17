import { foundUpdate } from './app-update.js';
import { select } from './element-helpers.js';
import { cleanReleaseNotes } from './release-notes-cleaner.js';
import { collapseSidePanel, expandSidePanel, fadeOutSidePanel } from './side-panel.js';
import { closeDetail } from './task-detail-panel.js';

export let patchNotesOpen = false;
let patchNotesAnimation = Promise.resolve();

function createVersionNotes({ version, note }) {
  const versionNotes = document.createElement('section');
  versionNotes.className = 'version-notes';
  const heading = document.createElement('div');
  heading.className = 'section-header';
  heading.textContent = version;
  versionNotes.append(heading);
  if (note) versionNotes.append(cleanReleaseNotes(note));
  return versionNotes;
}

function fillPatchNotes() {
  select('#patchNotesTitle').textContent = `What’s new in ${foundUpdate.version}`;
  select('#patchNotesList').replaceChildren(...foundUpdate.releaseNotes.map(createVersionNotes));
}

export async function openPatchNotes() {
  if (patchNotesOpen) return;
  await closeDetail();
  patchNotesOpen = true;
  await patchNotesAnimation;
  patchNotesAnimation = (async () => {
    fillPatchNotes();
    select('#patchNotesScroll').scrollTop = 0;
    document.body.classList.add('patch-notes-shown');
    await expandSidePanel();
  })();
  await patchNotesAnimation;
}

export async function closePatchNotes() {
  if (!patchNotesOpen) return;
  patchNotesOpen = false;
  await patchNotesAnimation;
  patchNotesAnimation = (async () => {
    await fadeOutSidePanel();
    document.body.classList.remove('patch-notes-shown');
    await collapseSidePanel();
  })();
  await patchNotesAnimation;
}

export function initPatchNotesPanel() {
  select('#patchNotesCloseButton').onclick = closePatchNotes;
}
