export const select = (selector) => document.querySelector(selector);
export const restartAnimation = (element, className) => { element.classList.remove(className); void element.offsetWidth; element.classList.add(className); };
export function fitTextareaHeight(textarea) { textarea.style.height = 'auto'; textarea.style.height = textarea.scrollHeight + 'px'; }
export function elementFromHtml(html) {
  const template = document.createElement('template');
  template.innerHTML = html.trim();
  return template.content.firstElementChild;
}
