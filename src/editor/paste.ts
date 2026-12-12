import type { PasteBehavior } from '../app/types';

/**
 * Convert a clipboard string to a safe hyperlink. URLs are only stored as link
 * marks; this helper never fetches them. Bare domains and email addresses are
 * accepted just like the Link dialog.
 */
export function normalizeClipboardUrl(value: string): string | null {
  const text = value.trim();
  if (!text || text.length > 2048 || /[\s\u0000-\u001f]/.test(text)) return null;

  let candidate = text;
  if (!/^[a-z][a-z\d+.-]*:/i.test(candidate)) {
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(candidate)) candidate = `mailto:${candidate}`;
    else if (/^www\./i.test(candidate)) candidate = `https://${candidate}`;
    else if (/^[\w.-]+\.[a-z]{2,}(?:[/:?#].*)?$/i.test(candidate)) candidate = `https://${candidate}`;
  }

  try {
    const parsed = new URL(candidate);
    if (!['http:', 'https:', 'mailto:', 'tel:'].includes(parsed.protocol)) return null;
    if ((parsed.protocol === 'http:' || parsed.protocol === 'https:') && !parsed.hostname) return null;
    return candidate;
  } catch {
    return null;
  }
}

/**
 * “Merge formatting” preserves semantic structure (lists, tables, emphasis and
 * links) but drops source-specific typography and active content before the
 * document's schema parses it.
 */
export function stripSourceFormatting(html: string): string {
  const parsed = new window.DOMParser().parseFromString(html, 'text/html');
  parsed.querySelectorAll('script, style, meta, link, iframe, object, embed, form, input, button').forEach((element) => element.remove());

  for (const element of [...parsed.body.querySelectorAll<HTMLElement>('*')]) {
    for (const attribute of [...element.attributes]) {
      const name = attribute.name.toLowerCase();
      if (name.startsWith('on') || name === 'style' || name === 'id' || name === 'contenteditable') {
        element.removeAttribute(attribute.name);
      } else if (name === 'class' && !element.classList.contains('checklist-content')) {
        element.removeAttribute(attribute.name);
      } else if (name.startsWith('data-') && !['data-checklist', 'data-checklist-item', 'data-checked', 'data-value'].includes(name)) {
        element.removeAttribute(attribute.name);
      }
    }

    if (element.tagName === 'IMG') {
      const source = element.getAttribute('src') ?? '';
      if (!source.startsWith('data:image/')) element.remove();
    }
  }

  return parsed.body.innerHTML;
}

export function pasteBehaviorLabel(behavior: PasteBehavior): string {
  switch (behavior) {
    case 'keep-source':
      return 'Keep source';
    case 'merge':
      return 'Merge formatting';
    case 'text-only':
      return 'Text only';
  }
}
