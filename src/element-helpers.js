export const select = (selector) => document.querySelector(selector);
export const restartAnimation = (element, className) => { element.classList.remove(className); void element.offsetWidth; element.classList.add(className); };
export function fitTextareaHeight(textarea) { textarea.style.height = 'auto'; textarea.style.height = textarea.scrollHeight + 'px'; }
