import type { EditorView } from 'prosemirror-view';
import type { AppApi } from '../app/types';
import { getPagination } from './plugins/pagination';
import type { PaletteColor } from './textTools';

export interface PrintPreviewPage {
  number: number;
  headings: string[];
  snippets: string[];
}

/** Build preview cards from the same measured offsets used by pagination. */
export function measuredPrintPages(view: EditorView): PrintPreviewPage[] | null {
  const pagination = getPagination(view);
  if (!pagination?.stride) return null;
  const pages = Array.from({ length: Math.max(1, pagination.pages) }, (_, index) => ({
    number: index + 1,
    headings: [] as string[],
    snippets: [] as string[],
  }));
  view.state.doc.forEach((node, pos) => {
    if (node.type.name === 'comment_state') return;
    const element = view.nodeDOM(pos) as HTMLElement | null;
    if (!element) return;
    const page = Math.min(pages.length, Math.max(1, Math.floor(element.offsetTop / pagination.stride) + 1));
    const current = pages[page - 1];
    if (node.type.name === 'heading') current.headings.push(node.textContent || `Heading ${node.attrs.level}`);
    if (current.snippets.length < 3 && node.textContent.trim()) current.snippets.push(node.textContent.trim().slice(0, 100));
  });
  return pages;
}

export function applyPaletteColor(
  ui: AppApi,
  palette: readonly PaletteColor[],
  index: number,
  level: 1 | 2 | 3 = 1,
): boolean {
  const color = palette[index]?.hex;
  if (!color) { ui.notify('Choose a palette colour first.', 'neutral'); return false; }
  if (level === 1) ui.updateMeta({ h1Color: color });
  else if (level === 2) ui.updateMeta({ h2Color: color });
  else ui.updateMeta({ h3Color: color });
  ui.notify(`Applied ${color} to Heading ${level}; other heading levels are unchanged.`, 'success');
  return true;
}
