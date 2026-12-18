import { select } from './element-helpers.js';
import { closePatchNotes, patchNotesOpen } from './patch-notes-panel.js';
import { closeMenu } from './popup-menu.js';
import { focusAddTaskInput } from './task-actions.js';
import { closeDetail, selectedTaskIds } from './task-detail-panel.js';

export function initKeyboardShortcuts() {
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      if (select('#menuLayer').children.length) return closeMenu();
      if (selectedTaskIds.length) return closeDetail();
      if (patchNotesOpen) return closePatchNotes();
    }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'n') { event.preventDefault(); focusAddTaskInput(); }
  });
}
