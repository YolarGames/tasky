const KEPT_TAGS = new Set(['H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'P', 'UL', 'OL', 'LI', 'STRONG', 'B', 'EM', 'I', 'CODE', 'PRE', 'BR', 'BLOCKQUOTE']);
const DROPPED_WITH_CONTENT_TAGS = new Set(['SCRIPT', 'STYLE', 'TEMPLATE', 'NOSCRIPT', 'IFRAME', 'OBJECT', 'EMBED', 'SVG', 'MATH', 'IMG', 'VIDEO', 'AUDIO', 'CANVAS', 'FORM', 'INPUT', 'BUTTON', 'SELECT', 'TEXTAREA']);

function copyKeptContent(sourceNode, targetParent) {
  for (const child of sourceNode.childNodes) {
    if (child.nodeType === Node.TEXT_NODE) { targetParent.append(child.textContent); continue; }
    if (child.nodeType !== Node.ELEMENT_NODE || DROPPED_WITH_CONTENT_TAGS.has(child.tagName)) continue;
    if (!KEPT_TAGS.has(child.tagName)) { copyKeptContent(child, targetParent); continue; }
    const keptElement = document.createElement(child.tagName);
    copyKeptContent(child, keptElement);
    targetParent.append(keptElement);
  }
}

export function cleanReleaseNotes(html) {
  const parsed = new DOMParser().parseFromString(html, 'text/html');
  const cleaned = document.createDocumentFragment();
  copyKeptContent(parsed.body, cleaned);
  return cleaned;
}
