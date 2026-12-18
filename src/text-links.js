import { api } from './desktop-bridge.js';
import { escapeHtml } from './html-escaping.js';

const LINK_PATTERN = /(?:https?:\/\/|www\.)\S+|[\w.+-]+@[\w-]+(?:\.[\w-]+)+/gi;
const TRAILING_PUNCTUATION = '.,;:!?\'"*';
const CLOSING_TO_OPENING_BRACKET = { ')': '(', ']': '[', '}': '{' };
const LINK_TOOLTIP = 'Ctrl+click or double-click to open';

const countOf = (text, character) => text.split(character).length - 1;

function isUnbalancedClosingBracket(text, character) {
  const openingBracket = CLOSING_TO_OPENING_BRACKET[character];
  return !!openingBracket && countOf(text, character) > countOf(text, openingBracket);
}

function withoutTrailingPunctuation(linkText) {
  let trimmed = linkText;
  while (TRAILING_PUNCTUATION.includes(trimmed.at(-1)) || isUnbalancedClosingBracket(trimmed, trimmed.at(-1))) trimmed = trimmed.slice(0, -1);
  return trimmed;
}

function urlOf(linkText) {
  if (/^https?:\/\//i.test(linkText)) return linkText;
  if (/^www\./i.test(linkText)) return 'https://' + linkText;
  return 'mailto:' + linkText;
}

function findLinks(text) {
  return [...text.matchAll(LINK_PATTERN)].map((match) => {
    const linkText = withoutTrailingPunctuation(match[0]);
    return { start: match.index, end: match.index + linkText.length, url: urlOf(linkText) };
  });
}

export function linkifiedHtml(text) {
  let html = '';
  let position = 0;
  for (const link of findLinks(text)) {
    html += escapeHtml(text.slice(position, link.start));
    html += `<a class="text-link" data-url="${escapeHtml(link.url)}" title="${LINK_TOOLTIP}">${escapeHtml(text.slice(link.start, link.end))}</a>`;
    position = link.end;
  }
  return html + escapeHtml(text.slice(position));
}

export const linkAt = (text, offset) => findLinks(text).find((link) => link.start <= offset && offset <= link.end)?.url;

export const openLink = (url) => api.openLink(url);
