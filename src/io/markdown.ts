import { marked } from 'marked';
import { htmlToDoc } from '../editor/html';
import { isSafeEmbeddedImageSource } from '../editor/safeDocument';
import type { Node as PMNode } from 'prosemirror-model';

export interface MarkdownImport {
  doc: PMNode;
  warnings: string[];
}

const escapeHtml = (value: string): string =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

/**
 * Render Markdown through one GFM parser for file open and clipboard paste.
 * The resulting HTML is immediately parsed by INKLEAF's schema allow-list;
 * unsupported raw HTML and remote images are rendered as plain text instead
 * of being executed, fetched, or silently discarded.
 */
export function parseMarkdown(source: string): MarkdownImport {
  let unsupported = 0;
  const renderer = new marked.Renderer();
  renderer.html = ({ text }) => {
    unsupported += 1;
    return escapeHtml(text);
  };
  renderer.image = (token) => {
    const alt = token.text || 'image';
    // Keep Markdown imports local-first: external images would trigger a
    // network request as soon as the imported document is displayed.
    if (isSafeEmbeddedImageSource(token.href)) {
      return `<img src="${escapeHtml(token.href)}" alt="${escapeHtml(alt)}">`;
    }
    unsupported += 1;
    return escapeHtml(`[image: ${alt}]`);
  };

  const rendered = marked.parse(source, { gfm: true, breaks: false, async: false, renderer }) as string;
  const parsed = new window.DOMParser().parseFromString(rendered, 'text/html');
  for (const list of [...parsed.querySelectorAll('ul')]) {
    for (const item of [...list.children].filter((child): child is HTMLLIElement => child instanceof HTMLLIElement)) {
      const checkbox = item.querySelector(':scope > input[type="checkbox"]');
      if (!checkbox) continue;
      list.setAttribute('data-checklist', 'true');
      item.setAttribute('data-checklist-item', 'true');
      item.setAttribute('data-checked', String((checkbox as HTMLInputElement).checked));
      const content = parsed.createElement('div');
      content.className = 'checklist-content';
      for (const child of [...item.childNodes]) {
        if (child !== checkbox) content.appendChild(child);
      }
      item.replaceChildren(content);
    }
  }
  const html = parsed.body.innerHTML;
  const warnings = unsupported
    ? [`${unsupported} unsupported Markdown element${unsupported === 1 ? ' was' : 's were'} kept as plain text.`]
    : [];
  return { doc: htmlToDoc(html || '<p></p>'), warnings };
}

