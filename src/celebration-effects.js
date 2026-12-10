import { SCENES, getSceneIndex } from './daily-scenes.js';
import { restartAnimation, select } from './element-helpers.js';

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
export function releaseFloatingHearts() {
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
export function popCheckbox(checkbox, done) {
  restartAnimation(checkbox, 'pop');
  if (done) burstParticles(checkbox);
}
