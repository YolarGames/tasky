import { select } from './element-helpers.js';
import { escapeHtml } from './html-escaping.js';

const TOAST_DURATION_MS = 4000;
let toastTimer;
const hideToast = () => select('#toast').classList.remove('show');
function displayToast(contentHtml) {
  const toast = select('#toast');
  toast.innerHTML = contentHtml;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, TOAST_DURATION_MS);
  return toast;
}
export function showToast(message, undo) {
  const toast = displayToast(`<span>${escapeHtml(message)}</span>${undo ? '<button>Undo</button>' : ''}`);
  if (undo) toast.querySelector('button').onclick = () => { undo(); hideToast(); };
}
export function showToastStartingWithLink(linkText, restOfMessage, onLinkClick) {
  const toast = displayToast(`<span><button class="toast-link">${escapeHtml(linkText)}</button> ${escapeHtml(restOfMessage)}</span>`);
  toast.querySelector('.toast-link').onclick = () => { onLinkClick(); hideToast(); };
}
