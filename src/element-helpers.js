export const select = (selector) => document.querySelector(selector);
export const restartAnimation = (element, className) => { element.classList.remove(className); void element.offsetWidth; element.classList.add(className); };
export function fitTextareaHeight(textarea) { textarea.style.height = 'auto'; textarea.style.height = textarea.scrollHeight + 'px'; }
export function textOffsetWithin(element, node, offset) {
  const range = document.createRange();
  range.setStart(element, 0);
  range.setEnd(node, offset);
  return range.toString().length;
}

export function textOffsetFromPoint(element, x, y) {
  const caret = document.caretRangeFromPoint(x, y);
  const clickedPastText = !element.contains(caret.startContainer);
  return clickedPastText ? element.textContent.length : textOffsetWithin(element, caret.startContainer, caret.startOffset);
}

export const caretOffsetWithin = (element) => textOffsetWithin(element, getSelection().anchorNode, getSelection().anchorOffset);

export function placeCaret(element, offset) {
  const range = document.createRange();
  range.setStart(element.firstChild ?? element, offset);
  getSelection().removeAllRanges();
  getSelection().addRange(range);
}

export function elementFromHtml(html) {
  const template = document.createElement('template');
  template.innerHTML = html.trim();
  return template.content.firstElementChild;
}
