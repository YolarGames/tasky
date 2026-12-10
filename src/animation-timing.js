export const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));
export const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));
const GLIDE_EASING = 'cubic-bezier(.2,.8,.2,1)';
const MIN_GLIDE_DISTANCE_PX = 1;
export function glideFromOffset(element, axis, offset, duration) {
  if (Math.abs(offset) <= MIN_GLIDE_DISTANCE_PX) return;
  element.animate([{ transform: `translate${axis}(${offset}px)` }, { transform: 'none' }], { duration, easing: GLIDE_EASING });
}
