import { select } from './element-helpers.js';
import { escapeHtml } from './html-escaping.js';

const MENU_ANCHOR_GAP_PX = 4;
const MENU_VIEWPORT_MARGIN_PX = 12;
const DISABLED_MENU_ITEM_OPACITY = 0.4;
export function closeMenu() { select('#menuLayer').innerHTML = ''; }
function createMenuButton(item) {
  const button = document.createElement('button');
  button.className = 'menu-item' + (item.danger ? ' danger' : '');
  button.innerHTML = `<span class="menu-item-icon">${item.icon || ''}</span><span>${escapeHtml(item.label)}</span>${item.checked ? '<span class="checkmark">✓</span>' : ''}`;
  if (item.disabled) { button.disabled = true; button.style.opacity = DISABLED_MENU_ITEM_OPACITY; button.style.cursor = 'default'; }
  button.onclick = () => { closeMenu(); item.onClick?.(); };
  return button;
}
export function showMenu(anchor, items) {
  closeMenu();
  const menu = document.createElement('div');
  menu.className = 'menu';
  for (const item of items) {
    if (item.separator) menu.insertAdjacentHTML('beforeend', '<div class="menu-separator"></div>');
    else if (item.header) menu.insertAdjacentHTML('beforeend', `<div class="menu-label">${escapeHtml(item.label)}</div>`);
    else if (item.custom) menu.appendChild(item.custom());
    else menu.appendChild(createMenuButton(item));
  }
  select('#menuLayer').appendChild(menu);
  const anchorRect = anchor.getBoundingClientRect ? anchor.getBoundingClientRect() : { left: anchor.x, bottom: anchor.y, right: anchor.x, top: anchor.y };
  let x = anchorRect.left, y = anchorRect.bottom + MENU_ANCHOR_GAP_PX;
  const menuWidth = menu.offsetWidth, menuHeight = menu.offsetHeight;
  if (x + menuWidth > innerWidth - MENU_VIEWPORT_MARGIN_PX) x = Math.max(MENU_VIEWPORT_MARGIN_PX, (anchorRect.right ?? anchorRect.left) - menuWidth);
  if (y + menuHeight > innerHeight - MENU_VIEWPORT_MARGIN_PX) y = Math.max(MENU_VIEWPORT_MARGIN_PX, anchorRect.top - menuHeight - MENU_ANCHOR_GAP_PX);
  menu.style.left = x + 'px'; menu.style.top = y + 'px';
}
export function initPopupMenu() {
  document.addEventListener('mousedown', (event) => { if (!event.target.closest('.menu')) closeMenu(); });
}
