import { restartAnimation, select } from './element-helpers.js';
import { renderProgressSummary } from './progress-summary.js';
import { state } from './task-store.js';
import { MS_PER_DAY, MS_PER_MINUTE } from './time-units.js';

export const SCENES = [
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
export function getSceneIndex() {
  const now = new Date();
  const localDayNumber = Math.floor((now - now.getTimezoneOffset() * MS_PER_MINUTE) / MS_PER_DAY);
  return (localDayNumber + scenePeekOffset) % SCENES.length;
}
let renderedSceneIndex = -1;
export function renderScene(force = false) {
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
  if (state) renderProgressSummary();
}
export function initDailyScenes() {
  select('#sceneCard').addEventListener('click', () => { scenePeekOffset++; renderScene(true); });
}
