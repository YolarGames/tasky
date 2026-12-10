import { select } from './element-helpers.js';
import { escapeHtml } from './html-escaping.js';

const TOAST_DURATION_MS = 4000;
let toastTimer;
export function showToast(message, undo) {
  const toast = select('#toast');
  toast.innerHTML = `<span>${escapeHtml(message)}</span>${undo ? '<button>Undo</button>' : ''}`;
  if (undo) toast.querySelector('button').onclick = () => { undo(); toast.classList.remove('show'); };
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), TOAST_DURATION_MS);
}
