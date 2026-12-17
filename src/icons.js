export const ICONS = {
  check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  close: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  more: '<svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg>',
  collapse: '<svg viewBox="0 0 24 24"><path d="M5 12h14"/></svg>',
  expand: '<svg viewBox="0 0 24 24"><path d="M6 15l6-6 6 6"/></svg>',
  chevronLeft: '<svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg>',
  chevronRight: '<svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>',
  subtasks: '<svg viewBox="0 0 24 24"><path d="M5 12l4 4 10-10"/></svg>',
  notes: '<svg viewBox="0 0 24 24"><path d="M6 3h9l4 4v14H6z M14 3v5h5 M9 13h7 M9 17h5"/></svg>',
  broom: '<svg viewBox="0 0 24 24"><path transform="rotate(20 12 12)" d="M12 1v8 M8 9h8v3H8z M8 12l-3 9h14l-3-9 M10 16l-1 5 M14 16l1 5"/></svg>',
  download: '<svg viewBox="0 0 24 24"><path class="download-arrow" d="M12 4v10 M7.5 9.5L12 14l4.5-4.5"/><path d="M4.5 15v2.5a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V15"/></svg>',
};

export function fillIconPlaceholders() {
  document.querySelectorAll('[data-icon]').forEach((element) => { element.innerHTML = ICONS[element.dataset.icon]; });
}
