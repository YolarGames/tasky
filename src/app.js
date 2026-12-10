const IN_APP = navigator.userAgent.includes('Electron');
const BROWSER_PREVIEW_STORAGE_KEY = 'tasky';
const api = window.tasky || (IN_APP ? null : {
  load: async () => {
    try {
      const data = JSON.parse(localStorage.getItem(BROWSER_PREVIEW_STORAGE_KEY));
      return data ? { status: 'ok', data } : { status: 'empty' };
    } catch { return { status: 'empty' }; }
  },
  save: (data) => localStorage.setItem(BROWSER_PREVIEW_STORAGE_KEY, JSON.stringify(data)),
  getExpandSide: async () => 'right',
  setExpanded: async () => 'right',
  setMini: async (mini) => mini,
  setMinHeight: () => {},
  startResize: () => {},
  endResize: () => {},
  hide: () => {},
  togglePin: async () => false,
  isPinned: async () => false,
  onPinChanged: () => {},
  getAutoStart: async () => false,
  setAutoStart: async (enabled) => enabled,
  quit: () => {},
  openDataFolder: () => {},
  systemLocale: navigator.language,
  changeDataFolder: async () => ({ status: 'canceled' }),
  onChangeFolderRequested: () => {},
});

const select = (selector) => document.querySelector(selector);
const RANDOM_ID_RADIX = 36;
const RANDOM_ID_LENGTH = 8;
const ISO_DATE_LENGTH = 10;
const TIME_PART_DIGITS = 2;
const HOURS_PER_HALF_DAY = 12;
const HOURS_PER_DAY = 24;
const MINUTES_PER_HOUR = 60;
const MS_PER_MINUTE = 60_000;
const MS_PER_DAY = 86_400_000;
const PERCENT = 100;
const DAYS_PER_WEEK = 7;
const CALENDAR_CELLS = 6 * DAYS_PER_WEEK;

const SAVE_DELAY_MS = 250;
const CLOCK_REFRESH_MS = 60_000;
const LOAD_ATTEMPTS = 6;
const LOAD_RETRY_BACKOFF_MS = 500;
const TOAST_DURATION_MS = 4000;
const TOAST_TITLE_MAX_CHARS = 28;
const ROW_LEAVE_MS = 260;
const DETAIL_CLOSE_MS = 200;
const DETAIL_SWAP_OPACITY = 0.4;
const DISABLED_MENU_ITEM_OPACITY = 0.4;
const RESORT_DELAY_AFTER_DONE_MS = 650;
const RESORT_DELAY_AFTER_UNDONE_MS = 200;
const RESORT_DELAY_AFTER_CHANGE_MS = 150;
const GLIDE_EASING = 'cubic-bezier(.2,.8,.2,1)';
const TAB_GLIDE_MS = 380;
const ROW_GLIDE_MS = 420;
const MIN_GLIDE_DISTANCE_PX = 1;
const TAB_EDGE_SCROLL_ZONE_PX = 30;
const TAB_EDGE_SCROLL_STEP_PX = 8;
const MENU_ANCHOR_GAP_PX = 4;
const MENU_VIEWPORT_MARGIN_PX = 12;
const NEW_LIST_ICON_OFFSET = 4;

const BURST_COLORS = ['#8CC79A', '#F2A7BB', '#F6C86B', '#9CC3F0', '#5DA271', '#C5A8F0'];
const BURST_PARTICLES = 8;
const BURST_ANGLE_STEP_DEG = 45;
const BURST_ANGLE_JITTER_DEG = 20;
const BURST_LIFETIME_MS = 650;

const FLOAT_HEARTS = 5;
const FLOAT_HEART_LEFT_PX = 60;
const FLOAT_HEART_SPREAD_PX = 240;
const FLOAT_HEART_BOTTOM_PX = 8;
const FLOAT_HEART_STAGGER_MS = 120;
const FLOAT_HEART_MIN_SIZE_PX = 12;
const FLOAT_HEART_SIZE_JITTER_PX = 8;
const FLOAT_HEART_LIFETIME_MS = 1800;
const FLOAT_HEART_EXTRA_MARKS = ['✿', '♡'];

const GREETINGS = [
  { untilHour: 12, text: 'Good morning', icon: '☀️' },
  { untilHour: 17, text: 'Good afternoon', icon: '🌤️' },
  { untilHour: 21, text: 'Good evening', icon: '🌙' },
  { untilHour: HOURS_PER_DAY, text: 'Good night', icon: '🌙' },
];
const SUN_ICON = '☀️';

const padTimePart = (value) => String(value).padStart(TIME_PART_DIGITS, '0');
const parseHHMM = (hhmm) => { const [hour, minute] = hhmm.split(':').map(Number); return { hour, minute }; };
const createId = () => Math.random().toString(RANDOM_ID_RADIX).slice(2, 2 + RANDOM_ID_LENGTH);
const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escapeHtml = (text) => String(text).replace(/[&<>"']/g, (character) => HTML_ESCAPES[character]);
const todayIsoDate = () => {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().slice(0, ISO_DATE_LENGTH);
};
const restartAnimation = (element, className) => { element.classList.remove(className); void element.offsetWidth; element.classList.add(className); };

const CATEGORY_ICONS = ['💼', '🏠', '📚', '🏡', '💪', '🎨', '🛒', '✈️', '💡', '🎯', '🌱', '💰', '🧘', '🎮', '🍳', '❤️', '🐾', '📝'];
const PRIORITIES = {
  high: { label: 'High', color: 'var(--priority-high)' },
  medium: { label: 'Medium', color: 'var(--priority-medium)' },
  low: { label: 'Low', color: 'var(--priority-low)' },
  none: { label: 'None', color: 'var(--priority-none)' },
};
const PRIORITY_ORDER = ['high', 'medium', 'low', 'none'];
const QUICK_ADD_PRIORITIES = { high: 'high', med: 'medium', medium: 'medium', low: 'low' };

let state = null;
let openTaskId = null;
let saveTimer = null;

function createSampleData() {
  const categories = [
    { id: createId(), name: 'Work', icon: '💼' },
    { id: createId(), name: 'Personal', icon: '🏠' },
    { id: createId(), name: 'Study', icon: '📚' },
    { id: createId(), name: 'Home', icon: '🏡' },
  ];
  const [work, personal, study, home] = categories;
  const sampleTask = (category, title, time, done = false, overrides = {}) => ({
    id: createId(), categoryId: category.id, title, time, done, date: todayIsoDate(), description: '', priority: 'none',
    subtasks: [], notes: '', createdAt: Date.now(), ...overrides,
  });
  return {
    version: 1,
    activeCategoryId: work.id,
    categories,
    tasks: [
      sampleTask(work, 'Reply to client emails', '09:00', true),
      sampleTask(work, 'Finish project proposal', '11:00', false, {
        description: 'Finalize the proposal. Include timeline, scope and pricing details.',
        priority: 'high',
        subtasks: [
          { id: createId(), text: 'Outline key points', done: true },
          { id: createId(), text: 'Add timeline and milestones', done: true },
          { id: createId(), text: 'Include pricing details', done: false },
          { id: createId(), text: 'Proofread and polish', done: false },
        ],
        notes: 'Keep it concise and focus on business value. ✨',
      }),
      sampleTask(work, 'Team sync meeting', '13:00', true),
      sampleTask(work, 'Update roadmap', '15:00'),
      sampleTask(personal, 'Call mom', '18:00', false, { priority: 'medium' }),
      sampleTask(study, 'Read one chapter', '', false),
      sampleTask(home, 'Water the plants 🌿', '08:00', false),
    ],
  };
}

let savingEnabled = false;
function scheduleSave() {
  if (!savingEnabled || !state) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => api.save(state), SAVE_DELAY_MS);
}
function saveNow() {
  clearTimeout(saveTimer);
  if (state && savingEnabled) (api.saveSync || api.save)(state);
}
window.addEventListener('beforeunload', saveNow);

const getCategory = (id) => state.categories.find((category) => category.id === id);
const getTask = (id) => state.tasks.find((task) => task.id === id);
const getCurrentCategoryTasks = () => state.tasks.filter((task) => task.categoryId === state.activeCategoryId);
const getTaskRow = (id) => document.querySelector(`.task[data-id="${id}"]`);

const formatHHMM = (hour, minute) => `${padTimePart(hour)}:${padTimePart(minute)}`;
function formatTimeForDisplay(hhmm) {
  if (!hhmm) return '';
  const { hour, minute } = parseHHMM(hhmm);
  if (state.use24HourTime) return formatHHMM(hour, minute);
  return `${hour % HOURS_PER_HALF_DAY || HOURS_PER_HALF_DAY}:${padTimePart(minute)} ${hour < HOURS_PER_HALF_DAY ? 'AM' : 'PM'}`;
}
function systemUses24HourTime() {
  const { hourCycle } = new Intl.DateTimeFormat(api.systemLocale, { hour: 'numeric' }).resolvedOptions();
  return hourCycle === 'h23' || hourCycle === 'h24';
}
const parseIsoDate = (isoDate) => new Date(isoDate + 'T00:00:00');
function formatDateForDisplay(isoDate) {
  if (!isoDate) return '';
  const date = parseIsoDate(isoDate);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const daysFromToday = Math.round((date - today) / MS_PER_DAY);
  const monthDay = date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  if (daysFromToday === 0) return `Today, ${monthDay}`;
  if (daysFromToday === 1) return `Tomorrow, ${monthDay}`;
  if (daysFromToday === -1) return `Yesterday, ${monthDay}`;
  return date.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}

function parseQuickAddText(text) {
  let title = text.trim(), time = '', priority = 'none';
  const priorityMatch = title.match(/\s!(high|med|medium|low)\b/i);
  if (priorityMatch) {
    priority = QUICK_ADD_PRIORITIES[priorityMatch[1].toLowerCase()];
    title = title.replace(priorityMatch[0], '');
  }
  const timeMatch = title.match(/\s+(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)\s*$/i) || title.match(/\s+(?:at\s+)?([01]?\d|2[0-3]):([0-5]\d)\s*$/);
  if (timeMatch) {
    const [, hourText, minuteText, meridiemText] = timeMatch;
    let hour = +hourText;
    const minute = minuteText ? +minuteText : 0;
    const meridiem = meridiemText?.toLowerCase();
    if (meridiem === 'pm' && hour < HOURS_PER_HALF_DAY) hour += HOURS_PER_HALF_DAY;
    if (meridiem === 'am' && hour === HOURS_PER_HALF_DAY) hour = 0;
    if (hour < HOURS_PER_DAY && minute < MINUTES_PER_HOUR) { time = formatHHMM(hour, minute); title = title.slice(0, timeMatch.index); }
  }
  return { title: title.trim() || text.trim(), time, priority };
}

function renderGreeting() {
  const hour = new Date().getHours();
  const { text, icon } = GREETINGS.find((greeting) => hour < greeting.untilHour);
  select('#greeting').textContent = text;
  const greetingIcon = select('#greetingIcon');
  greetingIcon.textContent = icon;
  greetingIcon.classList.toggle('moon', icon !== SUN_ICON);
}

function renderStats(celebrate = false) {
  const categoryTasks = getCurrentCategoryTasks();
  const completedCount = categoryTasks.filter((task) => task.done).length;
  const percent = categoryTasks.length ? Math.round((completedCount / categoryTasks.length) * PERCENT) : 0;
  select('#progressSummary').textContent = categoryTasks.length ? `${completedCount} of ${categoryTasks.length} tasks completed` : 'No tasks yet';
  select('#progressFill').style.width = percent + '%';
  select('#progressPercent').textContent = percent + '%';

  const allDone = categoryTasks.length > 0 && completedCount === categoryTasks.length;
  select('#sceneText').innerHTML = allDone ? 'All done!<br/>You bloomed today 🌸' : SCENES[getSceneIndex()].text;
  if (celebrate && allDone) {
    restartAnimation(select('#sceneCard'), 'grow');
    releaseFloatingHearts();
  }
  document.querySelectorAll('.tab[data-id]').forEach((tab) => {
    const openCount = state.tasks.filter((task) => task.categoryId === tab.dataset.id && !task.done).length;
    const countElement = tab.querySelector('.count');
    if (countElement) countElement.textContent = openCount || '';
  });
  const openCount = state.tasks.filter((task) => !task.done).length;
  select('#miniCount').textContent = openCount ? `· ${openCount} left` : '· all done 🌸';
}

const EMPTY_LIST_HTML = `<li class="empty"><span class="empty-icon">🌱</span>Nothing here yet.<br/>Add your first task below.</li>`;

const SCENES = [
  { name: 'sprout', mark: '♡',
    text: 'Small steps,<br/>big progress.',
    svg: `<ellipse cx="30" cy="54" rx="14" ry="3" style="fill:var(--scene-sprout-ground)"/>
      <g class="sway" style="transform-origin:30px 54px"><path d="M30 54V30" stroke="#6FAE7E" stroke-width="3" stroke-linecap="round"/>
      <path d="M30 36c-2-9-9-13-18-12 1 9 8 13 18 12Z" fill="#8CC79A"/><path d="M30 31c1-9 8-14 17-14 0 9-7 14-17 14Z" fill="#6FAE7E"/></g>` },
  { name: 'sunny', mark: '✦',
    text: 'Slow progress<br/>is still progress.',
    svg: `<g class="spin" style="transform-origin:24px 24px">${[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => `<rect x="23" y="7" width="2.4" height="6" rx="1.2" fill="#F6C86B" transform="rotate(${angle} 24 24)"/>`).join('')}</g>
      <circle cx="24" cy="24" r="9" fill="#F6C86B"/>
      <g class="drift"><path d="M20 46a8 8 0 0 1 3-15.5A10 10 0 0 1 42 30a7.5 7.5 0 0 1 2 16Z" fill="#fff"/><path d="M20 46a8 8 0 0 1 3-15.5A10 10 0 0 1 42 30a7.5 7.5 0 0 1 2 16Z" fill="none" stroke="#DCE6F2" stroke-width="1.5"/></g>` },
  { name: 'coffee', mark: '☕︎',
    text: 'One task<br/>at a time.',
    svg: `<g class="steam" fill="none" stroke="#CDB59C" stroke-width="2.2" stroke-linecap="round"><path d="M22 22c-3-4 3-6 0-10"/><path d="M30 22c-3-4 3-6 0-10" style="animation-delay:.6s"/><path d="M38 22c-3-4 3-6 0-10" style="animation-delay:1.2s"/></g>
      <path d="M14 27h32v12a10 10 0 0 1-10 10H24a10 10 0 0 1-10-10Z" fill="#E7C7A6"/><path d="M46 31h3a5 5 0 0 1 0 10h-3" fill="none" stroke="#E7C7A6" stroke-width="3.5"/>
      <ellipse cx="30" cy="27" rx="16" ry="3" fill="#A87B55"/><ellipse cx="30" cy="54" rx="16" ry="2.5" style="fill:var(--scene-coffee-ground)"/>` },
  { name: 'night', mark: '☾',
    text: 'Rest is part<br/>of the work.',
    svg: `<g class="bob"><path d="M36 12a18 18 0 1 0 12 30A15 15 0 0 1 36 12Z" fill="#F3D98B"/><circle cx="30" cy="34" r="2" fill="#E7C66E"/><circle cx="37" cy="41" r="1.4" fill="#E7C66E"/></g>
      <path class="twinkle" d="M14 14l1.5 3.5L19 19l-3.5 1.5L14 24l-1.5-3.5L9 19l3.5-1.5Z" fill="#B9A8EA"/>
      <path class="twinkle" style="animation-delay:.8s" d="M50 10l1 2.2 2.2.8-2.2.8-1 2.2-1-2.2-2.2-.8 2.2-.8Z" fill="#B9A8EA"/>
      <circle class="twinkle" style="animation-delay:1.4s" cx="48" cy="50" r="1.6" fill="#B9A8EA"/>` },
  { name: 'cactus', mark: '✿',
    text: 'Stay sharp,<br/>stay kind.',
    svg: `<g class="wiggle" style="transform-origin:30px 42px"><rect x="24" y="14" width="12" height="30" rx="6" fill="#7DB88A"/>
      <path d="M24 30h-4a4 4 0 0 1-4-4v-5a3 3 0 0 1 6 0v3h2" fill="#7DB88A"/><path d="M36 26h3v-4a3 3 0 0 1 6 0v6a4 4 0 0 1-4 4h-5" fill="#7DB88A"/>
      <circle cx="30" cy="13" r="3.4" fill="#F2A7BB"/><circle cx="30" cy="13" r="1.3" fill="#F6C86B"/></g>
      <path d="M18 42h24l-3 13H21Z" fill="#E7A98A"/><rect x="16" y="40" width="28" height="5" rx="2" fill="#DB957A"/>` },
  { name: 'peaks', mark: '▲',
    text: 'Little by little,<br/>a lot gets done.',
    svg: `<circle class="rise" cx="40" cy="22" r="7" fill="#F6B98E"/>
      <path d="M4 52l18-26 10 13 6-7 18 20Z" fill="#D9A08A"/><path d="M22 26l5 7-5-2-4 3Z" fill="#fff" opacity=".8"/>
      <path d="M22 52l14-16 20 16Z" fill="#C48370"/><path class="drift" d="M8 18h10M12 14h8" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>` },
  { name: 'tulip', mark: '♥',
    text: 'Bloom at<br/>your own pace.',
    svg: `<ellipse cx="30" cy="55" rx="13" ry="2.6" style="fill:var(--scene-tulip-ground)"/>
      <g class="sway" style="transform-origin:30px 55px"><path d="M30 55V28" stroke="#7DB88A" stroke-width="3" stroke-linecap="round"/>
      <path d="M30 46c-8-1-12-7-12-12 7 0 11 5 12 12Z" fill="#8CC79A"/>
      <path d="M20 16c0 10 4 15 10 15s10-5 10-15l-5 4-5-7-5 7Z" fill="#F29BB5"/><path d="M30 13l-5 7 5 11 5-11Z" fill="#E77F9F"/></g>` },
];

let scenePeekOffset = 0;
function getSceneIndex() {
  const now = new Date();
  const localDayNumber = Math.floor((now - now.getTimezoneOffset() * MS_PER_MINUTE) / MS_PER_DAY);
  return (localDayNumber + scenePeekOffset) % SCENES.length;
}
let renderedSceneIndex = -1;
function renderScene(force = false) {
  const sceneIndex = getSceneIndex();
  if (sceneIndex === renderedSceneIndex && !force) return;
  renderedSceneIndex = sceneIndex;
  const scene = SCENES[sceneIndex];
  const sceneCard = select('#sceneCard');
  sceneCard.dataset.scene = scene.name;
  sceneCard.style.background = `linear-gradient(135deg, var(--scene-${scene.name}-gradient-start), var(--scene-${scene.name}-gradient-end))`;
  sceneCard.style.setProperty('--text', `var(--scene-${scene.name}-text)`);
  sceneCard.style.setProperty('--accent', `var(--scene-${scene.name}-accent)`);
  select('#sceneArt').innerHTML = `<svg viewBox="0 0 60 60" aria-hidden="true">${scene.svg}</svg>`;
  select('#sceneMark').textContent = scene.mark;
  restartAnimation(sceneCard, 'swap');
  if (state) renderStats();
}
select('#sceneCard').addEventListener('click', () => { scenePeekOffset++; renderScene(true); });

function releaseFloatingHearts() {
  const sceneCard = select('#sceneCard');
  const marks = [SCENES[getSceneIndex()].mark, ...FLOAT_HEART_EXTRA_MARKS];
  for (let heartIndex = 0; heartIndex < FLOAT_HEARTS; heartIndex++) {
    const heart = document.createElement('span');
    heart.className = 'float-heart';
    heart.textContent = marks[heartIndex % marks.length];
    heart.style.left = FLOAT_HEART_LEFT_PX + Math.random() * FLOAT_HEART_SPREAD_PX + 'px';
    heart.style.bottom = FLOAT_HEART_BOTTOM_PX + 'px';
    heart.style.animationDelay = heartIndex * FLOAT_HEART_STAGGER_MS + 'ms';
    heart.style.fontSize = FLOAT_HEART_MIN_SIZE_PX + Math.random() * FLOAT_HEART_SIZE_JITTER_PX + 'px';
    sceneCard.appendChild(heart);
    setTimeout(() => heart.remove(), FLOAT_HEART_LIFETIME_MS);
  }
}

function renderTabs() {
  const tabs = select('#tabs');
  tabs.innerHTML = state.categories.map((category) => `
    <button class="tab ${category.id === state.activeCategoryId ? 'active' : ''}" data-id="${category.id}" draggable="true" title="Drag to reorder · right-click for options">
      <span class="emoji">${category.icon}</span><span class="name">${escapeHtml(category.name)}</span><span class="count"></span>
    </button>`).join('') + `<button class="tab add" id="addCategoryTab" title="New category">+</button>`;

  tabs.querySelectorAll('.tab[data-id]').forEach((tab) => {
    tab.onclick = () => selectCategory(tab.dataset.id);
    tab.ondblclick = () => startRenamingCategory(tab.dataset.id);
    tab.oncontextmenu = (event) => { event.preventDefault(); showCategoryMenu(tab.dataset.id, tab); };
  });
  select('#addCategoryTab').onclick = addCategory;
  tabs.querySelector('.tab.active')?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
}

const categoryIndex = (id) => state.categories.findIndex((category) => category.id === id);

function moveCategory(id, targetIndex) {
  const currentIndex = categoryIndex(id);
  if (currentIndex < 0) return;
  targetIndex = Math.max(0, Math.min(state.categories.length - 1, targetIndex));
  if (currentIndex === targetIndex) return;
  const leftBeforeMove = new Map([...document.querySelectorAll('.tab[data-id]')].map((tab) => [tab.dataset.id, tab.getBoundingClientRect().left]));
  const [category] = state.categories.splice(currentIndex, 1);
  state.categories.splice(targetIndex, 0, category);
  scheduleSave();
  renderTabs();
  renderStats();
  document.querySelectorAll('.tab[data-id]').forEach((tab) => {
    const offsetX = (leftBeforeMove.get(tab.dataset.id) ?? 0) - tab.getBoundingClientRect().left;
    if (Math.abs(offsetX) > MIN_GLIDE_DISTANCE_PX) tab.animate([{ transform: `translateX(${offsetX}px)` }, { transform: 'none' }], { duration: TAB_GLIDE_MS, easing: GLIDE_EASING });
  });
}

let draggedCategoryId = null;
const tabsElement = select('#tabs');
const clearTabDropMarks = () => tabsElement.querySelectorAll('.tab').forEach((tab) => tab.classList.remove('drop-before', 'drop-after', 'dragging'));
const clearTabDropIntoMarks = () => tabsElement.querySelectorAll('.tab.drop-into').forEach((tab) => tab.classList.remove('drop-into'));
const isInRightHalf = (event, element) => { const rect = element.getBoundingClientRect(); return event.clientX >= rect.left + rect.width / 2; };
tabsElement.addEventListener('dragstart', (event) => {
  const tab = event.target.closest('.tab[data-id]'); if (!tab) return;
  draggedCategoryId = tab.dataset.id;
  event.dataTransfer.effectAllowed = 'move';
  event.dataTransfer.setData('text/plain', draggedCategoryId);
  requestAnimationFrame(() => tab.classList.add('dragging'));
});
function scrollTabsNearEdges(event) {
  const tabsRect = tabsElement.getBoundingClientRect();
  if (event.clientX < tabsRect.left + TAB_EDGE_SCROLL_ZONE_PX) tabsElement.scrollLeft -= TAB_EDGE_SCROLL_STEP_PX;
  if (event.clientX > tabsRect.right - TAB_EDGE_SCROLL_ZONE_PX) tabsElement.scrollLeft += TAB_EDGE_SCROLL_STEP_PX;
}
const findTaskDropTab = (event) => {
  const tab = event.target.closest('.tab[data-id]');
  return tab && tab.dataset.id !== draggedTask.categoryId ? tab : null;
};
tabsElement.addEventListener('dragover', (event) => {
  if (draggedTask) {
    scrollTabsNearEdges(event);
    clearTabDropIntoMarks();
    const tab = findTaskDropTab(event); if (!tab) return;
    event.preventDefault();
    tab.classList.add('drop-into');
    return;
  }
  if (!draggedCategoryId) return;
  event.preventDefault();
  const tab = event.target.closest('.tab[data-id]');
  tabsElement.querySelectorAll('.tab').forEach((otherTab) => otherTab.classList.remove('drop-before', 'drop-after'));
  if (!tab || tab.dataset.id === draggedCategoryId) return;
  tab.classList.add(isInRightHalf(event, tab) ? 'drop-after' : 'drop-before');
  scrollTabsNearEdges(event);
});
tabsElement.addEventListener('dragleave', (event) => {
  if (draggedTask && !tabsElement.contains(event.relatedTarget)) clearTabDropIntoMarks();
});
tabsElement.addEventListener('drop', (event) => {
  if (draggedTask) {
    event.preventDefault();
    const taskId = draggedTask.id;
    const categoryId = findTaskDropTab(event).dataset.id;
    endTaskDrag();
    moveTaskToCategory(taskId, categoryId);
    return;
  }
  if (!draggedCategoryId) return;
  event.preventDefault();
  const targetTab = event.target.closest('.tab[data-id]');
  const movedId = draggedCategoryId;
  clearTabDropMarks();
  draggedCategoryId = null;
  if (!targetTab || targetTab.dataset.id === movedId) return;
  const otherCategories = state.categories.filter((category) => category.id !== movedId);
  const targetIndex = otherCategories.findIndex((category) => category.id === targetTab.dataset.id) + (isInRightHalf(event, targetTab) ? 1 : 0);
  moveCategory(movedId, targetIndex);
});
tabsElement.addEventListener('dragend', () => { draggedCategoryId = null; clearTabDropMarks(); });

function selectCategory(id) {
  if (state.activeCategoryId === id) return;
  state.activeCategoryId = id;
  scheduleSave();
  closeDetail();
  renderTabs();
  renderTaskList();
  renderStats();
}

function addCategory() {
  const category = { id: createId(), name: 'New list', icon: CATEGORY_ICONS[(state.categories.length + NEW_LIST_ICON_OFFSET) % CATEGORY_ICONS.length] };
  state.categories.push(category);
  state.activeCategoryId = category.id;
  scheduleSave();
  renderTabs(); renderTaskList(); renderStats();
  startRenamingCategory(category.id);
}

function startRenamingCategory(id) {
  const nameElement = document.querySelector(`.tab[data-id="${id}"] .name`);
  if (!nameElement) return;
  const category = getCategory(id);
  const input = document.createElement('input');
  input.value = category.name;
  nameElement.replaceWith(input);
  input.focus(); input.select();
  const finish = (keepTypedName) => {
    if (keepTypedName && input.value.trim()) category.name = input.value.trim();
    scheduleSave(); renderTabs(); renderStats();
  };
  input.onkeydown = (event) => {
    if (event.key === 'Enter') input.blur();
    if (event.key === 'Escape') { input.onblur = null; finish(false); }
  };
  input.onblur = () => finish(true);
  input.onclick = (event) => event.stopPropagation();
}

function createIconPicker(category) {
  const container = document.createElement('div');
  container.innerHTML = `<div class="menu-label">Icon</div><div class="emoji-grid">${CATEGORY_ICONS.map((icon) => `<button>${icon}</button>`).join('')}</div>`;
  container.querySelectorAll('.emoji-grid button').forEach((button) => button.onclick = () => {
    category.icon = button.textContent;
    scheduleSave(); renderTabs(); renderStats(); closeMenu();
  });
  return container;
}

function showCategoryMenu(id, anchor) {
  const category = getCategory(id);
  const isFirst = state.categories[0].id === id;
  const isLast = state.categories[state.categories.length - 1].id === id;
  showMenu(anchor, [
    { icon: '✏️', label: 'Rename', onClick: () => startRenamingCategory(id) },
    { icon: '⬅️', label: 'Move left', disabled: isFirst, onClick: () => moveCategory(id, categoryIndex(id) - 1) },
    { icon: '➡️', label: 'Move right', disabled: isLast, onClick: () => moveCategory(id, categoryIndex(id) + 1) },
    { custom: () => createIconPicker(category) },
    { separator: true },
    { icon: '🗑️', label: 'Delete list', danger: true, disabled: state.categories.length <= 1, onClick: () => deleteCategory(id) },
  ]);
}

function deleteCategory(id) {
  if (state.categories.length <= 1) return;
  const index = categoryIndex(id);
  const removedCategory = state.categories[index];
  const removedTasks = state.tasks.filter((task) => task.categoryId === id);
  state.categories.splice(index, 1);
  state.tasks = state.tasks.filter((task) => task.categoryId !== id);
  if (state.activeCategoryId === id) state.activeCategoryId = state.categories[Math.max(0, index - 1)].id;
  closeDetail();
  scheduleSave(); renderTabs(); renderTaskList(); renderStats();
  showToast(`Deleted “${removedCategory.name}”`, () => {
    state.categories.splice(index, 0, removedCategory);
    state.tasks.push(...removedTasks);
    state.activeCategoryId = removedCategory.id;
    scheduleSave(); renderTabs(); renderTaskList(); renderStats();
  });
}

const ICON_SUBTASKS = '<svg viewBox="0 0 24 24"><path d="M5 12l4 4 10-10"/></svg>';
const ICON_NOTES = '<svg viewBox="0 0 24 24"><path d="M6 3h9l4 4v14H6z M14 3v5h5 M9 13h7 M9 17h5"/></svg>';
const ICON_CLOSE = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const ICON_CHECK = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

const STATUSES = {
  todo: { label: 'To do' },
  progress: { label: 'Doing' },
  done: { label: 'Done' },
};
const STATUS_ORDER = ['todo', 'progress', 'done'];
const STATUS_RANK = { progress: 0, todo: 1 };
const PRIORITY_RANK = { high: 0, medium: 1, low: 2, none: 3 };
const priorityOf = (task) => task.priority || 'none';

function moveTaskToEnd(task) {
  state.tasks.splice(state.tasks.indexOf(task), 1);
  state.tasks.push(task);
}

function setTaskStatus(task, status) {
  if (task.status === status) return;
  task.status = status;
  task.done = status === 'done';
  task.doneAt = task.done ? Date.now() : null;
  moveTaskToEnd(task);
}

function statusPillHtml(status, extraClass = '') {
  return `<button class="status-pill status-${status} ${extraClass}"><span class="status-dot"></span>${STATUSES[status].label}</button>`;
}

const statusIconHtml = (status) => `<span class="status-pill status-${status} icon-only"><span class="status-dot"></span></span>`;
const priorityDotHtml = (priority) => `<span class="priority-dot" style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${PRIORITIES[priority].color}"></span>`;

function showStatusMenu(anchor, task, afterChange) {
  showMenu(anchor, STATUS_ORDER.map((status) => ({
    icon: statusIconHtml(status),
    label: STATUSES[status].label, checked: task.status === status,
    onClick: () => {
      const wasDone = task.status === 'done';
      setTaskStatus(task, status);
      scheduleSave();
      afterChange?.(status, wasDone);
    },
  })));
}

function taskRowHtml(task, rowIndex, skipEnterAnimation = false) {
  const completedSubtasks = task.subtasks.filter((subtask) => subtask.done).length;
  const metaItems = [];
  if (task.priority && task.priority !== 'none') metaItems.push(`<span class="meta-item"><span class="priority-dot" style="background:${PRIORITIES[task.priority].color}"></span>${PRIORITIES[task.priority].label}</span>`);
  if (task.subtasks.length) metaItems.push(`<span class="meta-item">${ICON_SUBTASKS}${completedSubtasks}/${task.subtasks.length}</span>`);
  if (task.notes || task.description) metaItems.push(`<span class="meta-item">${ICON_NOTES}</span>`);
  const shownDate = task.date && task.date !== todayIsoDate() ? formatDateForDisplay(task.date) : '';
  const when = [shownDate, formatTimeForDisplay(task.time)].filter(Boolean).join(', ');
  if (when) metaItems.push(`<span class="meta-item">${escapeHtml(when)}</span>`);
  return `
    <li class="task ${task.status === 'done' ? 'done' : ''} ${task.id === openTaskId ? 'selected' : ''} ${skipEnterAnimation ? 'no-enter-animation' : ''}" data-id="${task.id}" draggable="true" style="--row-index:${rowIndex}">
      <button class="checkbox" title="Complete">${ICON_CHECK}</button>
      <div class="task-body">
        <div class="task-title">${escapeHtml(task.title)}</div>
        <div class="task-meta">${metaItems.join('')}</div>
      </div>
      ${statusPillHtml(task.status)}
      <button class="delete-button" title="Delete">${ICON_CLOSE}</button>
    </li>`;
}

function sortOpenTasks(tasks) {
  return tasks
    .filter((task) => task.status !== 'done')
    .map((task, addedOrder) => [task, addedOrder])
    .sort(([first, firstOrder], [second, secondOrder]) =>
      STATUS_RANK[first.status] - STATUS_RANK[second.status] ||
      PRIORITY_RANK[priorityOf(first)] - PRIORITY_RANK[priorityOf(second)] ||
      firstOrder - secondOrder)
    .map(([task]) => task);
}

function measureRowTops() {
  const rowTops = new Map();
  document.querySelectorAll('#taskList .task').forEach((row) => rowTops.set(row.dataset.id, row.getBoundingClientRect().top));
  return rowTops;
}

function glideRowsFrom(previousRowTops) {
  document.querySelectorAll('#taskList .task').forEach((row) => {
    const previousTop = previousRowTops.get(row.dataset.id);
    if (previousTop == null) { row.classList.remove('no-enter-animation'); return; }
    const offsetY = previousTop - row.getBoundingClientRect().top;
    if (Math.abs(offsetY) > MIN_GLIDE_DISTANCE_PX) row.animate([{ transform: `translateY(${offsetY}px)` }, { transform: 'none' }], { duration: ROW_GLIDE_MS, easing: GLIDE_EASING });
  });
}

function renderTaskList({ animate = false } = {}) {
  const list = select('#taskList');
  const categoryTasks = getCurrentCategoryTasks();
  if (!categoryTasks.length) {
    list.innerHTML = EMPTY_LIST_HTML;
    return;
  }
  const previousRowTops = animate ? measureRowTops() : null;
  const openTasks = sortOpenTasks(categoryTasks);
  const completedTasks = categoryTasks.filter((task) => task.status === 'done').sort((first, second) => (second.doneAt || 0) - (first.doneAt || 0));

  let html = openTasks.length
    ? openTasks.map((task, rowIndex) => taskRowHtml(task, rowIndex, animate)).join('')
    : `<li class="empty small"><span class="empty-icon">🌸</span>All caught up!</li>`;
  if (completedTasks.length) {
    html += `<li class="completed-toggle ${state.showDone ? 'open' : ''}"><button id="completedToggle">
      <svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>Completed<span class="completed-count">${completedTasks.length}</span></button></li>`;
    if (state.showDone) html += completedTasks.map((task, rowIndex) => taskRowHtml(task, rowIndex, animate)).join('');
  }
  list.innerHTML = html;
  if (previousRowTops) glideRowsFrom(previousRowTops);
}

function fadeOutRow(row, afterFade) {
  row.style.height = row.offsetHeight + 'px';
  row.classList.add('leaving');
  setTimeout(afterFade, ROW_LEAVE_MS);
}

let resortTimer;
function scheduleResort(taskId, delay = 0) {
  clearTimeout(resortTimer);
  resortTimer = setTimeout(() => {
    const task = getTask(taskId);
    const row = getTaskRow(taskId);
    const rowWillBeHidden = task && row && task.status === 'done' && !state.showDone;
    if (rowWillBeHidden) fadeOutRow(row, () => renderTaskList({ animate: true }));
    else renderTaskList({ animate: true });
  }, delay);
}

function rerenderTaskRow(taskId) {
  const task = getTask(taskId);
  const row = getTaskRow(taskId);
  if (!task || !row) return;
  const template = document.createElement('div');
  template.innerHTML = taskRowHtml(task, 0, true).trim();
  row.replaceWith(template.firstChild);
}

const taskListElement = select('#taskList');

taskListElement.addEventListener('click', (event) => {
  if (event.target.closest('#completedToggle')) {
    state.showDone = !state.showDone;
    scheduleSave();
    return renderTaskList({ animate: true });
  }
  const row = event.target.closest('.task');
  if (!row) return;
  const taskId = row.dataset.id;
  if (event.target.closest('.checkbox')) return toggleTaskDone(taskId, row);
  if (event.target.closest('.delete-button')) return deleteTask(taskId);
  const statusPill = event.target.closest('.status-pill');
  if (statusPill) return showStatusMenu(statusPill, getTask(taskId), (status, wasDone) => onStatusChanged(taskId, status, wasDone));
  if (openTaskId === taskId) closeDetail();
  else openDetail(taskId);
});
taskListElement.addEventListener('contextmenu', (event) => {
  const row = event.target.closest('.task');
  if (!row) return;
  event.preventDefault();
  showTaskMenu(row.dataset.id, { x: event.clientX, y: event.clientY });
});

let draggedTask = null;

const canReorderOnto = (dragged, target) =>
  target !== dragged &&
  dragged.status !== 'done' &&
  target.status === dragged.status &&
  priorityOf(target) === priorityOf(dragged);
const isBefore = (first, second) => state.tasks.indexOf(first) < state.tasks.indexOf(second);

function reorderTask(dragged, target) {
  const goesAfter = isBefore(dragged, target);
  state.tasks.splice(state.tasks.indexOf(dragged), 1);
  state.tasks.splice(state.tasks.indexOf(target) + (goesAfter ? 1 : 0), 0, dragged);
  scheduleSave();
  renderTaskList({ animate: true });
}

const clearRowDropMarks = (list) => list.querySelectorAll('.drop-above, .drop-below').forEach((row) => row.classList.remove('drop-above', 'drop-below'));
function endTaskDrag() {
  draggedTask = null;
  clearRowDropMarks(taskListElement);
  taskListElement.querySelectorAll('.task.dragging').forEach((row) => row.classList.remove('dragging'));
  clearTabDropIntoMarks();
}

taskListElement.addEventListener('dragstart', (event) => {
  const row = event.target.closest('.task'); if (!row) return;
  draggedTask = getTask(row.dataset.id);
  event.dataTransfer.effectAllowed = 'move';
  event.dataTransfer.setData('text/plain', draggedTask.id);
  row.addEventListener('dragend', endTaskDrag, { once: true });
  requestAnimationFrame(() => row.classList.add('dragging'));
});
taskListElement.addEventListener('dragover', (event) => {
  if (!draggedTask) return;
  clearRowDropMarks(taskListElement);
  const row = event.target.closest('.task'); if (!row) return;
  const target = getTask(row.dataset.id);
  if (!canReorderOnto(draggedTask, target)) return;
  event.preventDefault();
  row.classList.add(isBefore(draggedTask, target) ? 'drop-below' : 'drop-above');
});
taskListElement.addEventListener('drop', (event) => {
  if (!draggedTask) return;
  event.preventDefault();
  const dragged = draggedTask;
  const target = getTask(event.target.closest('.task').dataset.id);
  endTaskDrag();
  reorderTask(dragged, target);
});

function popCheckbox(checkbox, done) {
  restartAnimation(checkbox, 'pop');
  if (done) burstParticles(checkbox);
}

function onStatusChanged(taskId, status, wasDone) {
  const justCompleted = status === 'done' && !wasDone;
  if (getTaskRow(taskId)) {
    rerenderTaskRow(taskId);
    if (justCompleted) popCheckbox(getTaskRow(taskId).querySelector('.checkbox'), true);
  }
  if (openTaskId === taskId) renderDetailStatus();
  renderStats(justCompleted);
  scheduleResort(taskId, status === 'done' ? RESORT_DELAY_AFTER_DONE_MS : RESORT_DELAY_AFTER_CHANGE_MS);
}

function toggleTaskDone(taskId, row) {
  const task = getTask(taskId);
  setTaskStatus(task, task.status === 'done' ? 'todo' : 'done');
  scheduleSave();
  row = row || getTaskRow(taskId);
  if (row) {
    row.classList.toggle('done', task.done);
    popCheckbox(row.querySelector('.checkbox'), task.done);
    row.querySelector('.status-pill').outerHTML = statusPillHtml(task.status, 'swap');
  }
  if (openTaskId === taskId) renderDetailStatus();
  renderStats(task.done);
  scheduleResort(taskId, task.done ? RESORT_DELAY_AFTER_DONE_MS : RESORT_DELAY_AFTER_UNDONE_MS);
}

function burstParticles(element) {
  for (let particleIndex = 0; particleIndex < BURST_PARTICLES; particleIndex++) {
    const particle = document.createElement('span');
    particle.className = 'burst-particle';
    particle.style.setProperty('--burst-angle', `${particleIndex * BURST_ANGLE_STEP_DEG + Math.random() * BURST_ANGLE_JITTER_DEG}deg`);
    particle.style.background = BURST_COLORS[particleIndex % BURST_COLORS.length];
    element.appendChild(particle);
    setTimeout(() => particle.remove(), BURST_LIFETIME_MS);
  }
}

function addTask(text) {
  const { title, time, priority } = parseQuickAddText(text);
  const task = {
    id: createId(), categoryId: state.activeCategoryId, title, time, status: 'todo', done: false, date: todayIsoDate(),
    description: '', priority, subtasks: [], notes: '', createdAt: Date.now(),
  };
  state.tasks.push(task);
  scheduleSave();
  renderTaskList({ animate: true });
  getTaskRow(task.id)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  renderStats();
}

function deleteTask(taskId) {
  const index = state.tasks.findIndex((task) => task.id === taskId);
  if (index < 0) return;
  const [removedTask] = state.tasks.splice(index, 1);
  scheduleSave();
  if (openTaskId === taskId) closeDetail();
  const row = getTaskRow(taskId);
  const rerender = () => { renderTaskList({ animate: true }); renderStats(); };
  if (row) fadeOutRow(row, rerender); else rerender();
  showToast(`Deleted “${removedTask.title.slice(0, TOAST_TITLE_MAX_CHARS)}”`, () => {
    state.tasks.splice(index, 0, removedTask);
    scheduleSave(); renderTaskList({ animate: true }); renderStats();
  });
}

function showTaskMenu(taskId, anchor, { offerOpenDetails = true } = {}) {
  const task = getTask(taskId);
  const otherCategories = state.categories.filter((category) => category.id !== task.categoryId);
  const setStatusTo = (status) => () => {
    const wasDone = task.status === 'done';
    setTaskStatus(task, status);
    scheduleSave();
    onStatusChanged(taskId, status, wasDone);
  };
  showMenu(anchor, [
    ...(offerOpenDetails ? [{ icon: '📄', label: 'Open details', onClick: () => openDetail(taskId) }] : []),
    { label: 'Status', header: true },
    ...STATUS_ORDER.map((status) => ({
      icon: statusIconHtml(status),
      label: STATUSES[status].label, checked: task.status === status, onClick: setStatusTo(status),
    })),
    { label: 'Priority', header: true },
    ...PRIORITY_ORDER.map((priority) => ({
      icon: priorityDotHtml(priority),
      label: PRIORITIES[priority].label, checked: priorityOf(task) === priority, onClick: () => setTaskPriority(taskId, priority),
    })),
    { separator: true },
    { icon: '📋', label: 'Duplicate', onClick: () => duplicateTask(taskId) },
    ...(otherCategories.length ? [
      { separator: true },
      { label: 'Move to', header: true },
      ...otherCategories.map((category) => ({ icon: category.icon, label: category.name, onClick: () => moveTaskToCategory(taskId, category.id) })),
    ] : []),
    { separator: true },
    { icon: '🗑️', label: 'Delete', danger: true, onClick: () => deleteTask(taskId) },
  ]);
}

function duplicateTask(taskId) {
  const task = getTask(taskId);
  const copy = { ...structuredClone(task), id: createId(), title: task.title + ' (copy)', status: 'todo', done: false, doneAt: null, createdAt: Date.now() };
  copy.subtasks.forEach((subtask) => (subtask.id = createId()));
  state.tasks.splice(state.tasks.indexOf(task) + 1, 0, copy);
  scheduleSave(); renderTaskList({ animate: true }); renderStats();
}

function moveTaskToCategory(taskId, categoryId) {
  const task = getTask(taskId);
  task.categoryId = categoryId;
  moveTaskToEnd(task);
  scheduleSave();
  if (openTaskId === taskId) closeDetail();
  renderTaskList({ animate: true }); renderStats();
  const category = getCategory(categoryId);
  showToast(`Moved to ${category.icon} ${category.name}`);
}

select('#addTaskForm').addEventListener('submit', (event) => {
  event.preventDefault();
  const input = select('#addTaskInput');
  if (!input.value.trim()) return;
  addTask(input.value);
  input.value = '';
});

let detailAnimation = Promise.resolve();
const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));
const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

async function openDetail(taskId) {
  openTaskId = taskId;
  document.querySelectorAll('.task').forEach((row) => row.classList.toggle('selected', row.dataset.id === taskId));
  fillDetail();
  const detailAlreadyOpen = document.body.classList.contains('expanded');
  if (detailAlreadyOpen) {
    const detailPanel = select('#detailPanel');
    detailPanel.style.opacity = DETAIL_SWAP_OPACITY;
    requestAnimationFrame(() => { detailPanel.style.opacity = ''; });
    return;
  }
  await detailAnimation;
  detailAnimation = (async () => {
    const side = await api.getExpandSide();
    document.body.classList.toggle('side-left', side === 'left');
    await api.setExpanded(true);
    document.body.classList.add('expanded');
    await nextFrame();
    await nextFrame();
    document.body.classList.add('open');
    fitDetailTextareas();
  })();
  await detailAnimation;
  const task = getTask(taskId);
  if (task && task.title === '') select('#detailTitle').focus();
}

async function closeDetail() {
  if (!openTaskId && !document.body.classList.contains('expanded')) return;
  openTaskId = null;
  document.querySelectorAll('.task.selected').forEach((row) => row.classList.remove('selected'));
  await detailAnimation;
  detailAnimation = (async () => {
    document.body.classList.remove('open');
    await wait(DETAIL_CLOSE_MS);
    const reopenedWhileClosing = openTaskId;
    if (reopenedWhileClosing) { document.body.classList.add('open'); return; }
    document.body.classList.remove('expanded');
    await api.setExpanded(false);
  })();
  await detailAnimation;
}

function fitTextareaHeight(textarea) { textarea.style.height = 'auto'; textarea.style.height = textarea.scrollHeight + 'px'; }
const fitDetailTextareas = () => ['#detailTitle', '#detailDescription', '#detailNotes'].forEach((selector) => fitTextareaHeight(select(selector)));

function fillDetail() {
  const task = getTask(openTaskId);

  if (!task) return;

  select('#detailTitle').value = task.title;
  select('#detailDescription').value = task.description || '';
  select('#detailNotes').value = task.notes || '';

  requestAnimationFrame(fitDetailTextareas);

  renderDetailStatus();
  renderDetailPriority();
  renderDateTime();
  renderSubtasks();
  renderCreated();
}

function renderCreated() {
  const task = getTask(openTaskId);
  const createdText = new Date(task.createdAt).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', hour12: !state.use24HourTime });
  select('#detailCreated').textContent = 'Created ' + createdText;
}

function renderDateTime() {
  const task = getTask(openTaskId);
  select('#detailDateLabel').textContent = task.date ? formatDateForDisplay(task.date) : 'Empty';
  select('#detailDateButton').classList.toggle('empty', !task.date);
  select('#detailDateButton').classList.toggle('overdue', !!task.date && !task.done && task.date < todayIsoDate());
  select('#detailTimeLabel').textContent = task.time ? formatTimeForDisplay(task.time) : 'Empty';
  select('#detailTimeButton').classList.toggle('empty', !task.time);
}

function renderDetailStatus() {
  const task = getTask(openTaskId); if (!task) return;
  select('#detailStatus').innerHTML = statusPillHtml(task.status, 'large');
}
select('#detailStatus').onclick = (event) => {
  const taskId = openTaskId;
  showStatusMenu(event.currentTarget, getTask(taskId), (status, wasDone) => onStatusChanged(taskId, status, wasDone));
};

function setTaskPriority(taskId, priority) {
  const task = getTask(taskId);
  if (!task || task.priority === priority) return;
  task.priority = priority;
  scheduleSave();
  if (openTaskId === taskId) renderDetailPriority();
  rerenderTaskRow(taskId);
  scheduleResort(taskId, RESORT_DELAY_AFTER_CHANGE_MS);
}

function renderDetailPriority() {
  const priority = priorityOf(getTask(openTaskId));
  const label = priority === 'none' ? 'Set priority' : PRIORITIES[priority].label;
  select('#detailPriority').innerHTML = `<span class="chip priority-${priority}">${label}<svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg></span>`;
}

const subtaskCountText = (task) => `${task.subtasks.filter((subtask) => subtask.done).length} / ${task.subtasks.length}`;

function renderSubtasks() {
  const task = getTask(openTaskId);
  select('#detailSubtaskCount').textContent = subtaskCountText(task);
  select('#detailSubtasks').innerHTML = task.subtasks.map((subtask) => `
    <li class="subtask ${subtask.done ? 'done' : ''}" data-id="${subtask.id}" draggable="true">
      <button class="checkbox ${subtask.done ? 'on' : ''}">${ICON_CHECK}</button>
      <span class="subtask-text" spellcheck="false">${escapeHtml(subtask.text)}</span>
      <button class="delete-button" title="Remove">${ICON_CLOSE}</button>
    </li>`).join('');
}

function bindDetailTextField(selector, field, afterInput) {
  const textarea = select(selector);
  textarea.addEventListener('input', () => {
    const task = getTask(openTaskId); if (!task) return;
    task[field] = field === 'title' ? textarea.value.replace(/\n/g, ' ') : textarea.value;
    fitTextareaHeight(textarea);
    scheduleSave();
    afterInput?.();
  });
}
bindDetailTextField('#detailTitle', 'title', () => rerenderTaskRow(openTaskId));
bindDetailTextField('#detailDescription', 'description', () => rerenderTaskRow(openTaskId));
bindDetailTextField('#detailNotes', 'notes', () => rerenderTaskRow(openTaskId));
select('#detailTitle').addEventListener('keydown', (event) => {
  if (event.key === 'Enter') { event.preventDefault(); select('#detailDescription').focus(); }
});

const toIsoDate = (date) => `${date.getFullYear()}-${padTimePart(date.getMonth() + 1)}-${padTimePart(date.getDate())}`;
function setOpenTaskDate(isoDate) { getTask(openTaskId).date = isoDate; scheduleSave(); renderDateTime(); rerenderTaskRow(openTaskId); }
function setOpenTaskTime(hhmm) { getTask(openTaskId).time = hhmm; scheduleSave(); renderDateTime(); rerenderTaskRow(openTaskId); }

const WEEKDAY_LABELS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

function showDatePicker(anchor, selectedIsoDate, onPick) {
  const shownMonth = selectedIsoDate ? parseIsoDate(selectedIsoDate) : new Date();
  shownMonth.setDate(1);
  const container = document.createElement('div');
  container.className = 'calendar';
  const today = todayIsoDate();
  const isoDateInDays = (days) => { const date = new Date(); date.setDate(date.getDate() + days); return toIsoDate(date); };
  const draw = (monthStep = 0) => {
    const firstCell = new Date(shownMonth); firstCell.setDate(1 - firstCell.getDay());
    let cellsHtml = '';
    for (let cellIndex = 0; cellIndex < CALENDAR_CELLS; cellIndex++) {
      const date = new Date(firstCell); date.setDate(firstCell.getDate() + cellIndex);
      const isoDate = toIsoDate(date);
      const cellClasses = [
        date.getMonth() !== shownMonth.getMonth() && 'outside-month',
        isoDate === today && 'is-today',
        isoDate === selectedIsoDate && 'selected',
      ].filter(Boolean).join(' ');
      cellsHtml += `<button class="picker-cell ${cellClasses}" data-date="${isoDate}">${date.getDate()}</button>`;
    }
    const slideClass = monthStep < 0 ? 'from-left' : monthStep > 0 ? 'from-right' : '';
    container.innerHTML = `
      <div class="quick-picks">
        <button data-date="${isoDateInDays(0)}">Today</button><button data-date="${isoDateInDays(1)}">Tomorrow</button><button data-date="${isoDateInDays(DAYS_PER_WEEK)}">Next week</button>
      </div>
      <div class="calendar-header">
        <span>${shownMonth.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</span>
        <div><button class="month-nav" data-month-step="-1">‹</button><button class="month-nav" data-month-step="1">›</button></div>
      </div>
      <div class="calendar-grid ${slideClass}">
        ${WEEKDAY_LABELS.map((weekday) => `<span class="weekday">${weekday}</span>`).join('')}${cellsHtml}
      </div>
      <div class="picker-footer"><button class="clear-button">Clear</button></div>`;
    container.querySelectorAll('[data-date]').forEach((button) => button.onclick = () => { closeMenu(); onPick(button.dataset.date); });
    container.querySelectorAll('[data-month-step]').forEach((button) => button.onclick = () => {
      const step = +button.dataset.monthStep;
      shownMonth.setMonth(shownMonth.getMonth() + step);
      draw(step);
    });
    container.querySelector('.clear-button').onclick = () => { closeMenu(); onPick(''); };
  };
  draw();
  showMenu(anchor, [{ custom: () => container }]);
}

const PICKER_MINUTES = [0, 15, 30, 45];
const PICKER_HOURS_12 = [...Array(HOURS_PER_HALF_DAY).keys()].map((hour) => hour || HOURS_PER_HALF_DAY);
const PICKER_HOURS_24 = [...Array(HOURS_PER_DAY).keys()];

function parseTypedTime(digits) {
  const readings = {
    1: [[digits, '0']],
    2: [[digits, '0'], [digits[0], digits[1] + '0']],
    3: [[digits.slice(0, 2), digits[2] + '0'], [digits[0], digits.slice(1)]],
    4: [[digits.slice(0, 2), digits.slice(2)]],
  }[digits.length] ?? [];
  return readings
    .map(([hourText, minuteText]) => ({ hour: +hourText, minute: +minuteText }))
    .find(({ hour, minute }) => hour < HOURS_PER_DAY && minute < MINUTES_PER_HOUR) ?? null;
}

function showTimePicker(anchor, selectedTime, onPick) {
  const twelveHour = !state.use24HourTime;
  let pickedTime = selectedTime;
  let isPm = (selectedTime ? parseHHMM(selectedTime).hour : new Date().getHours()) >= HOURS_PER_HALF_DAY;
  let acceptedDigits = '';
  const container = document.createElement('div');
  container.className = 'time-picker';
  const pickerHours = twelveHour ? PICKER_HOURS_12 : PICKER_HOURS_24;
  container.innerHTML = `
    <input class="time-field" inputmode="numeric" maxlength="4" placeholder="Type a time">
    ${twelveHour ? '<div class="quick-picks meridiem-picks"><button data-meridiem="am">AM</button><button data-meridiem="pm">PM</button></div>' : ''}
    <div class="hour-grid ${twelveHour ? 'twelve-hour' : ''}">${pickerHours.map((hour) => `<button class="picker-cell" data-hour="${hour}">${twelveHour ? hour : padTimePart(hour)}</button>`).join('')}</div>
    <div class="minute-grid">${PICKER_MINUTES.map((minute) => `<button class="picker-cell" data-minute="${minute}">:${padTimePart(minute)}</button>`).join('')}</div>
    <div class="picker-footer"><button class="clear-button">Clear</button></div>`;
  const field = container.querySelector('.time-field');

  const hourOfCell = (cellHour) => (twelveHour ? (cellHour % HOURS_PER_HALF_DAY) + (isPm ? HOURS_PER_HALF_DAY : 0) : cellHour);
  const isTwelveHourReading = (hour) => twelveHour && hour >= 1 && hour <= HOURS_PER_HALF_DAY;
  const typedTime = () => {
    const reading = parseTypedTime(field.value);
    if (!reading) return null;
    return { hour: isTwelveHourReading(reading.hour) ? hourOfCell(reading.hour) : reading.hour, minute: reading.minute };
  };
  const shownTime = () => typedTime() ?? (pickedTime ? parseHHMM(pickedTime) : null);
  const pickAndClose = (time) => { closeMenu(); onPick(formatHHMM(time.hour, time.minute)); };

  const paint = () => {
    const shown = shownTime();
    container.querySelectorAll('[data-meridiem]').forEach((button) => button.classList.toggle('on', (button.dataset.meridiem === 'pm') === isPm));
    container.querySelectorAll('[data-hour]').forEach((button) => button.classList.toggle('selected', !!shown && hourOfCell(+button.dataset.hour) === shown.hour));
    container.querySelectorAll('[data-minute]').forEach((button) => {
      button.classList.toggle('selected', !!shown && shown.minute === +button.dataset.minute);
      button.disabled = !shown;
    });
  };

  container.querySelectorAll('[data-meridiem]').forEach((button) => button.onclick = () => { isPm = button.dataset.meridiem === 'pm'; paint(); });
  container.querySelectorAll('[data-hour]').forEach((button) => button.onclick = () => {
    pickedTime = formatHHMM(hourOfCell(+button.dataset.hour), 0);
    field.value = acceptedDigits = '';
    onPick(pickedTime);
    paint();
  });
  container.querySelectorAll('[data-minute]').forEach((button) => button.onclick = () => pickAndClose({ hour: shownTime().hour, minute: +button.dataset.minute }));
  container.querySelector('.clear-button').onclick = () => { closeMenu(); onPick(''); };

  field.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      const time = typedTime();
      if (time) pickAndClose(time);
    } else if (twelveHour && /^[ap]$/i.test(event.key)) {
      event.preventDefault();
      isPm = event.key.toLowerCase() === 'p';
      paint();
    }
  });
  field.addEventListener('input', () => {
    const reading = parseTypedTime(field.value);
    const isValidDigits = /^\d+$/.test(field.value) && reading;
    if (field.value !== '' && !isValidDigits) { field.value = acceptedDigits; return; }
    acceptedDigits = field.value;
    if (reading && twelveHour && !isTwelveHourReading(reading.hour)) isPm = reading.hour >= HOURS_PER_HALF_DAY;
    paint();
  });

  showMenu(anchor, [{ custom: () => container }]);
  paint();
  field.focus();
}

select('#detailDateButton').onclick = (event) => showDatePicker(event.currentTarget, getTask(openTaskId).date, setOpenTaskDate);
select('#detailTimeButton').onclick = (event) => showTimePicker(event.currentTarget, getTask(openTaskId).time, setOpenTaskTime);

select('#detailPriority').onclick = (event) => {
  const task = getTask(openTaskId);
  showMenu(event.currentTarget, PRIORITY_ORDER.map((priority) => ({
    icon: priorityDotHtml(priority),
    label: PRIORITIES[priority].label, checked: task.priority === priority,
    onClick: () => setTaskPriority(task.id, priority),
  })));
};

const subtaskListElement = select('#detailSubtasks');
const getOpenTaskSubtask = (subtaskId) => getTask(openTaskId).subtasks.find((subtask) => subtask.id === subtaskId);

select('#detailSubtaskForm').addEventListener('submit', (event) => {
  event.preventDefault();
  const input = select('#detailSubtaskInput');
  const text = input.value.trim(); if (!text) return;
  getTask(openTaskId).subtasks.push({ id: createId(), text, done: false });
  input.value = '';
  scheduleSave(); renderSubtasks(); rerenderTaskRow(openTaskId);
});
subtaskListElement.addEventListener('click', (event) => {
  const row = event.target.closest('.subtask'); if (!row) return;
  const task = getTask(openTaskId);
  const subtask = getOpenTaskSubtask(row.dataset.id);
  if (event.target.closest('.checkbox')) {
    subtask.done = !subtask.done;
    row.classList.toggle('done', subtask.done);
    const checkbox = row.querySelector('.checkbox');
    checkbox.classList.toggle('on', subtask.done);
    popCheckbox(checkbox, subtask.done);
    select('#detailSubtaskCount').textContent = subtaskCountText(task);
    scheduleSave(); rerenderTaskRow(openTaskId);
  } else if (event.target.closest('.delete-button')) {
    task.subtasks = task.subtasks.filter((other) => other.id !== subtask.id);
    scheduleSave(); renderSubtasks(); rerenderTaskRow(openTaskId);
  } else if (event.target.closest('.subtask-text') && !event.target.isContentEditable) {
    startEditingSubtask(row, event.target.closest('.subtask-text'), event);
  }
});
function startEditingSubtask(row, textElement, clickEvent) {
  row.draggable = false;
  textElement.contentEditable = 'plaintext-only';
  textElement.focus();
  const caret = document.caretRangeFromPoint(clickEvent.clientX, clickEvent.clientY);
  getSelection().removeAllRanges();
  getSelection().addRange(caret);
}
subtaskListElement.addEventListener('focusout', (event) => {
  if (!event.target.classList.contains('subtask-text')) return;
  event.target.removeAttribute('contenteditable');
  event.target.closest('.subtask').draggable = true;
});
subtaskListElement.addEventListener('input', (event) => {
  const row = event.target.closest('.subtask'); if (!row) return;
  getOpenTaskSubtask(row.dataset.id).text = event.target.textContent;
  scheduleSave();
});
subtaskListElement.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && event.target.classList.contains('subtask-text')) { event.preventDefault(); event.target.blur(); }
});

let draggedSubtaskId = null;
const subtaskIndex = (subtaskId) => getTask(openTaskId).subtasks.findIndex((subtask) => subtask.id === subtaskId);
function endSubtaskDrag() {
  draggedSubtaskId = null;
  clearRowDropMarks(subtaskListElement);
  subtaskListElement.querySelectorAll('.subtask.dragging').forEach((row) => row.classList.remove('dragging'));
}
function reorderSubtask(draggedId, targetId) {
  const subtasks = getTask(openTaskId).subtasks;
  const goesAfter = subtaskIndex(draggedId) < subtaskIndex(targetId);
  const [dragged] = subtasks.splice(subtaskIndex(draggedId), 1);
  subtasks.splice(subtaskIndex(targetId) + (goesAfter ? 1 : 0), 0, dragged);
  scheduleSave();
  renderSubtasks();
}

subtaskListElement.addEventListener('dragstart', (event) => {
  const row = event.target.closest('.subtask'); if (!row) return;
  draggedSubtaskId = row.dataset.id;
  event.dataTransfer.effectAllowed = 'move';
  event.dataTransfer.setData('text/plain', draggedSubtaskId);
  row.addEventListener('dragend', endSubtaskDrag, { once: true });
  requestAnimationFrame(() => row.classList.add('dragging'));
});
subtaskListElement.addEventListener('dragover', (event) => {
  if (!draggedSubtaskId) return;
  clearRowDropMarks(subtaskListElement);
  const row = event.target.closest('.subtask'); if (!row || row.dataset.id === draggedSubtaskId) return;
  event.preventDefault();
  row.classList.add(subtaskIndex(draggedSubtaskId) < subtaskIndex(row.dataset.id) ? 'drop-below' : 'drop-above');
});
subtaskListElement.addEventListener('drop', (event) => {
  if (!draggedSubtaskId) return;
  event.preventDefault();
  const draggedId = draggedSubtaskId;
  const targetId = event.target.closest('.subtask').dataset.id;
  endSubtaskDrag();
  reorderSubtask(draggedId, targetId);
});

select('#detailCloseButton').onclick = closeDetail;
select('#detailMoreButton').onclick = (event) => showTaskMenu(openTaskId, event.currentTarget, { offerOpenDetails: false });

function closeMenu() { select('#menuLayer').innerHTML = ''; }

function createMenuButton(item) {
  const button = document.createElement('button');
  button.className = 'menu-item' + (item.danger ? ' danger' : '');
  button.innerHTML = `<span class="menu-item-icon">${item.icon || ''}</span><span>${escapeHtml(item.label)}</span>${item.checked ? '<span class="checkmark">✓</span>' : ''}`;
  if (item.disabled) { button.disabled = true; button.style.opacity = DISABLED_MENU_ITEM_OPACITY; button.style.cursor = 'default'; }
  button.onclick = () => { closeMenu(); item.onClick?.(); };
  return button;
}

function showMenu(anchor, items) {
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
document.addEventListener('mousedown', (event) => { if (!event.target.closest('.menu')) closeMenu(); });

let toastTimer;
function showToast(message, undo) {
  const toast = select('#toast');
  toast.innerHTML = `<span>${escapeHtml(message)}</span>${undo ? '<button>Undo</button>' : ''}`;
  if (undo) toast.querySelector('button').onclick = () => { undo(); toast.classList.remove('show'); };
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), TOAST_DURATION_MS);
}

function renderPinButton(pinned) {
  select('#pinButton').classList.toggle('on', pinned);
  select('#pinButton').title = pinned ? 'Unpin (stop keeping on top)' : 'Keep on top';
}
select('#pinButton').onclick = async () => {
  const pinned = await api.togglePin();
  renderPinButton(pinned);
  showToast(pinned ? '📌 Pinned — stays above other apps' : 'Unpinned — other apps can cover it');
};
api.onPinChanged(renderPinButton);
select('#hideButton').onclick = () => api.hide();

const ICON_EXPAND = '<svg viewBox="0 0 24 24"><path d="M6 15l6-6 6 6" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const ICON_COLLAPSE = '<svg viewBox="0 0 24 24"><path d="M5 12h14" stroke-width="2" stroke-linecap="round"/></svg>';
let isMini = false;
select('#miniButton').onclick = async () => {
  if (!isMini) await closeDetail();
  isMini = !isMini;
  if (isMini) { document.body.classList.add('mini'); await api.setMini(true); }
  else { await api.setMini(false); document.body.classList.remove('mini'); }
  select('#miniButton').title = isMini ? 'Expand' : 'Collapse';
  select('#miniButton').innerHTML = isMini ? ICON_EXPAND : ICON_COLLAPSE;
};
const MIN_VISIBLE_TASKS = 3;
const TASK_ROW_HEIGHT = 46;
const sceneCardSpace = (() => { const sceneCard = select('#sceneCard'); return sceneCard.offsetHeight + parseFloat(getComputedStyle(sceneCard).marginTop); })();
const emptyListHeight = (() => {
  const list = select('#taskList');
  list.innerHTML = EMPTY_LIST_HTML;
  const listStyle = getComputedStyle(list);
  const height = list.firstElementChild.offsetHeight + parseFloat(listStyle.paddingTop) + parseFloat(listStyle.paddingBottom);
  list.innerHTML = '';
  return height;
})();
const minTaskListSpace = Math.max(MIN_VISIBLE_TASKS * TASK_ROW_HEIGHT, emptyListHeight);
const minHeightWithDailyProgress = Math.ceil(window.innerHeight - select('#taskList').offsetHeight - sceneCardSpace + minTaskListSpace);
const dailyProgressHeight = select('#dailyProgress').offsetHeight + parseFloat(getComputedStyle(select('#taskList')).marginTop);
api.setMinHeight(minHeightWithDailyProgress);

function fitSceneCard() {
  const sceneCard = select('#sceneCard');
  const listSpaceWithoutScene = select('#taskList').offsetHeight + (sceneCard.classList.contains('no-room') ? 0 : sceneCardSpace);
  sceneCard.classList.toggle('no-room', listSpaceWithoutScene - sceneCardSpace < minTaskListSpace);
}
fitSceneCard();
window.addEventListener('resize', fitSceneCard);

function renderDailyProgress() {
  select('#dailyProgress').hidden = !state.showDailyProgress;
  api.setMinHeight(minHeightWithDailyProgress - (state.showDailyProgress ? 0 : dailyProgressHeight));
  fitSceneCard();
}

function toggleDailyProgress() {
  state.showDailyProgress = !state.showDailyProgress;
  scheduleSave();
  renderDailyProgress();
}

const THEMES = [{ name: 'light', icon: '☀️' }, { name: 'dark', icon: '🌙' }];
const systemDarkThemeQuery = matchMedia('(prefers-color-scheme: dark)');
const getCurrentTheme = () => state?.theme ?? (systemDarkThemeQuery.matches ? 'dark' : 'light');
function applyTheme() { document.documentElement.dataset.theme = getCurrentTheme(); }
systemDarkThemeQuery.addEventListener('change', applyTheme);
applyTheme();

function setTheme(theme) {
  state.theme = theme;
  scheduleSave();
  applyTheme();
}

function createThemeMenuRow() {
  const row = document.createElement('div');
  row.className = 'menu-item theme-row';
  row.innerHTML = `<span class="menu-item-icon">🎨</span><span>Theme</span>
    <span class="theme-switch">${THEMES.map((theme) => `<button data-theme-option="${theme.name}">${theme.icon}</button>`).join('')}</span>`;
  const paint = () => row.querySelectorAll('[data-theme-option]').forEach((button) => button.classList.toggle('on', button.dataset.themeOption === getCurrentTheme()));
  row.querySelectorAll('[data-theme-option]').forEach((button) => button.onclick = () => { setTheme(button.dataset.themeOption); paint(); });
  paint();
  return row;
}

function toggle24HourTime() {
  state.use24HourTime = !state.use24HourTime;
  scheduleSave();
  renderTaskList();
  if (openTaskId) { renderDateTime(); renderCreated(); }
}

select('#resizeEdge').addEventListener('pointerdown', (event) => {
  event.currentTarget.setPointerCapture(event.pointerId);
  event.currentTarget.classList.add('dragging');
  api.startResize();
});
select('#resizeEdge').addEventListener('lostpointercapture', (event) => {
  event.currentTarget.classList.remove('dragging');
  api.endResize();
});

select('#header').addEventListener('dblclick', (event) => { if (!event.target.closest('button')) select('#miniButton').click(); });

const focusAddTaskInput = () => select('#addTaskInput').focus();

select('#menuButton').onclick = async (event) => {
  const button = event.currentTarget;
  const autoStartEnabled = await api.getAutoStart();
  const toggleAutoStart = async () => {
    const enabled = await api.setAutoStart(!autoStartEnabled);
    showToast(enabled ? 'tasky will open when you start your laptop' : 'Won’t open at startup');
  };
  showMenu(button, [
    { icon: '🚀', label: 'Start with Windows', checked: autoStartEnabled, onClick: toggleAutoStart },
    ...(state ? [{ icon: '☀️', label: 'Show daily progress', checked: state.showDailyProgress, onClick: toggleDailyProgress }] : []),
    ...(state ? [{ icon: '🕔', label: '24-hour time', checked: state.use24HourTime, onClick: toggle24HourTime }] : []),
    ...(state ? [{ custom: createThemeMenuRow }] : []),
    { separator: true },
    { icon: '🧹', label: 'Clear completed in this list', onClick: clearCompleted },
    { icon: '🗂️', label: 'Change tasks folder…', onClick: changeTasksFolder },
    { icon: '📁', label: 'Open data & backups folder', onClick: () => api.openDataFolder() },
    { separator: true },
    { label: 'Quick add tips', header: true },
    { icon: '⏰', label: '“Gym 6pm” sets a time', onClick: focusAddTaskInput },
    { icon: '🚩', label: '“Pay rent !high” sets priority', onClick: focusAddTaskInput },
    { separator: true },
    { icon: '👋', label: 'Quit tasky', danger: true, onClick: () => api.quit() },
  ]);
};

async function changeTasksFolder() {
  saveNow();
  const result = await api.changeDataFolder();
  if (result.status === 'canceled' || result.status === 'error') return;
  const folderName = result.dir.split(/[\\/]/).filter(Boolean).pop();
  if (result.status === 'loaded') {
    if (openTaskId) await closeDetail();
    startWithData(result.data);
    showToast(`📁 Loaded tasks from “${folderName}”`);
  } else {
    showToast(`📁 Tasks are now saved in “${folderName}”`);
  }
}
api.onChangeFolderRequested(changeTasksFolder);

function clearCompleted() {
  const isCompletedInCurrentCategory = (task) => task.categoryId === state.activeCategoryId && task.done;
  const removedTasks = state.tasks.filter(isCompletedInCurrentCategory);
  if (!removedTasks.length) return showToast('Nothing to clear ✨');
  const tasksBefore = state.tasks.slice();
  state.tasks = state.tasks.filter((task) => !isCompletedInCurrentCategory(task));
  if (openTaskId && !getTask(openTaskId)) closeDetail();
  scheduleSave(); renderTaskList(); renderStats();
  showToast(`Cleared ${removedTasks.length} completed`, () => { state.tasks = tasksBefore; scheduleSave(); renderTaskList(); renderStats(); });
}

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    if (select('#menuLayer').children.length) return closeMenu();
    if (openTaskId) return closeDetail();
  }
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'n') { event.preventDefault(); focusAddTaskInput(); }
});

function adoptData(data) {
  state = data;
  if (!getCategory(state.activeCategoryId)) state.activeCategoryId = state.categories[0].id;
  state.showDailyProgress ??= true;
  state.use24HourTime ??= systemUses24HourTime();
  for (const task of state.tasks) {
    if (!STATUSES[task.status]) task.status = task.done ? 'done' : 'todo';
    task.done = task.status === 'done';
  }
}

function renderAll() {
  applyTheme();
  renderGreeting();
  renderDailyProgress();
  renderScene();
  renderTabs();
  renderTaskList();
  renderStats();
}

let hasStarted = false;
function startWithData(data) {
  clearInterval(folderWaitTimer);
  adoptData(data);
  savingEnabled = true;
  if (!hasStarted) {
    hasStarted = true;
    select('#brand').insertAdjacentHTML('beforeend', '<span class="mini-count" id="miniCount"></span>');
    setInterval(() => { renderGreeting(); renderScene(); }, CLOCK_REFRESH_MS);
  }
  scheduleSave();
  renderAll();
}

function showLoadError() {
  select('#taskList').innerHTML = `<li class="empty"><span class="empty-icon">🫣</span>Couldn't open your tasks.<br/>They're safe — restart tasky to try again.</li>`;
}

function showFolderState(html, actions) {
  const list = select('#taskList');
  list.innerHTML = `<li class="empty">${html}<div class="empty-actions">${actions.map((action, actionIndex) => `<button data-action-index="${actionIndex}">${action.label}</button>`).join('')}</div></li>`;
  list.querySelectorAll('.empty-actions button').forEach((button) => { button.onclick = actions[button.dataset.actionIndex].onClick; });
}

const FOLDER_WAIT_MS = 120_000;
const FOLDER_POLL_MS = 2_000;
let folderWaitTimer = null;
function waitForFolder(folder) {
  const changeFolderAction = { label: 'Change tasks folder…', onClick: changeTasksFolder };
  showFolderState('<span class="empty-icon">⏳</span>Loading your tasks...', [changeFolderAction]);
  const deadline = Date.now() + FOLDER_WAIT_MS;
  clearInterval(folderWaitTimer);
  folderWaitTimer = setInterval(async () => {
    const result = await api.load();
    if (result.status === 'ok') return startWithData(result.data);
    if (result.status === 'error') { clearInterval(folderWaitTimer); return showLoadError(); }
    if (Date.now() < deadline) return;
    clearInterval(folderWaitTimer);
    showFolderState(`<span class="empty-icon">🫣</span>Couldn't find your tasks folder<br/>${escapeHtml(folder)}`, [
      { label: 'Try again', onClick: () => waitForFolder(folder) },
      changeFolderAction,
    ]);
  }, FOLDER_POLL_MS);
}

(async function init() {
  if (!api) return;
  renderPinButton(await api.isPinned());
  let result = { status: 'error' };
  for (let attempt = 0; attempt < LOAD_ATTEMPTS; attempt++) {
    result = await api.load().catch(() => ({ status: 'error' }));
    if (result.status !== 'error') break;
    await wait(LOAD_RETRY_BACKOFF_MS * (attempt + 1));
  }
  if (result.status === 'error') return showLoadError();
  if (result.status === 'unavailable') return waitForFolder(result.dir);
  startWithData(result.status === 'ok' ? result.data : createSampleData());
})();
