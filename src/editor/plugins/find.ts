import { Plugin, PluginKey, TextSelection, type EditorState } from 'prosemirror-state';
import { Decoration, DecorationSet, type EditorView } from 'prosemirror-view';
import type { Node as PMNode } from 'prosemirror-model';

export interface FindOptions {
  query: string;
  caseSensitive: boolean;
  wholeWord: boolean;
}

export interface FindMatch {
  from: number;
  to: number;
}

export interface FindState {
  options: FindOptions;
  matches: FindMatch[];
  active: number;
  decorations: DecorationSet;
}

type FindMeta =
  | { type: 'set'; options: FindOptions; active?: number }
  | { type: 'step'; delta: 1 | -1 }
  | { type: 'select'; active: number }
  | { type: 'clear' };

export const findKey = new PluginKey<FindState>('inkleaf-find');

const EMPTY_OPTIONS: FindOptions = { query: '', caseSensitive: false, wholeWord: false };

const isWordChar = (ch: string | undefined): boolean => !!ch && /[\p{L}\p{N}_]/u.test(ch);

/**
 * Search every text block. A match may cross mark boundaries inside one
 * paragraph or cell; it may not cross a block boundary, which is the same rule
 * Word applies to a "find" that does not use paragraph breaks.
 */
export function collectMatches(doc: PMNode, options: FindOptions): FindMatch[] {
  const query = options.query;
  if (!query) return [];
  const needle = options.caseSensitive ? query : query.toLowerCase();
  const matches: FindMatch[] = [];

  doc.descendants((node, pos) => {
    if (!node.isTextblock) return true;
    let text = '';
    const positions: number[] = [];
    node.forEach((child, offset) => {
      if (child.isText && child.text) {
        const start = pos + 1 + offset;
        for (let i = 0; i < child.text.length; i += 1) {
          text += child.text[i];
          positions.push(start + i);
        }
      } else if (child.type.name === 'hard_break') {
        text += '\n';
        positions.push(pos + 1 + offset);
      }
    });
    const haystack = options.caseSensitive ? text : text.toLowerCase();
    if (!haystack) return false;
    let index = haystack.indexOf(needle);
    while (index !== -1) {
      const end = index + needle.length;
      const before = index > 0 ? text[index - 1] : '';
      const after = end < text.length ? text[end] : '';
      const boundaryOk = !options.wholeWord || (!isWordChar(before) && !isWordChar(after));
      if (boundaryOk && positions[index] != null && positions[end - 1] != null) {
        matches.push({ from: positions[index], to: positions[end - 1] + 1 });
      }
      index = haystack.indexOf(needle, index + Math.max(1, needle.length));
    }
    return false;
  });

  return matches;
}

function buildDecorations(doc: PMNode, matches: FindMatch[], active: number): DecorationSet {
  const decos = matches.map((match, index) =>
    Decoration.inline(match.from, match.to, {
      class: index === active ? 'find-hit find-hit--active' : 'find-hit',
      nodeName: undefined,
    }),
  );
  return DecorationSet.create(doc, decos);
}

function stateWith(state: EditorState, options: FindOptions, active: number): FindState {
  const matches = collectMatches(state.doc, options);
  const clamped = matches.length ? Math.min(Math.max(active, -1), matches.length - 1) : -1;
  return {
    options,
    matches,
    active: clamped,
    decorations: buildDecorations(state.doc, matches, clamped),
  };
}

function emptyState(): FindState {
  return {
    options: EMPTY_OPTIONS,
    matches: [],
    active: -1,
    decorations: DecorationSet.empty,
  };
}

export function findPlugin(): Plugin<FindState> {
  return new Plugin<FindState>({
    key: findKey,
    state: {
      init: emptyState,
      apply(tr, value, _oldState, newState) {
        const meta = tr.getMeta(findKey) as FindMeta | undefined;
        if (meta?.type === 'clear') return emptyState();
        if (meta?.type === 'set') {
          const previousActive = value.active;
          const next = stateWith(newState, meta.options, meta.active ?? (previousActive >= 0 ? previousActive : 0));
          return next;
        }
        if (meta?.type === 'step' && value.matches.length) {
          const count = value.matches.length;
          const active = (((value.active + meta.delta) % count) + count) % count;
          return { ...value, active, decorations: buildDecorations(newState.doc, value.matches, active) };
        }
        if (meta?.type === 'select' && value.matches.length) {
          const active = Math.min(Math.max(meta.active, 0), value.matches.length - 1);
          return { ...value, active, decorations: buildDecorations(newState.doc, value.matches, active) };
        }
        if (tr.docChanged && value.options.query) {
          return stateWith(newState, value.options, Math.min(value.active, 10_000));
        }
        return value;
      },
    },
    props: {
      decorations(state) {
        return findKey.getState(state)?.decorations ?? null;
      },
    },
  });
}

export function getFindState(view: EditorView | null): FindState | null {
  if (!view) return null;
  return findKey.getState(view.state) ?? null;
}

export function setFind(view: EditorView, options: FindOptions): FindState {
  view.dispatch(view.state.tr.setMeta(findKey, { type: 'set', options } satisfies FindMeta).setMeta('addToHistory', false));
  return getFindState(view) ?? emptyState();
}

export function stepFind(view: EditorView, delta: 1 | -1): FindMatch | null {
  const current = getFindState(view);
  if (!current || !current.matches.length) return null;
  const count = current.matches.length;
  const nextIndex = current.active < 0 ? 0 : (current.active + delta + count) % count;
  view.dispatch(view.state.tr.setMeta(findKey, { type: 'select', active: nextIndex }).setMeta('addToHistory', false));
  const match = current.matches[nextIndex] ?? null;
  if (match) revealMatch(view, match);
  return match;
}

export function revealMatch(view: EditorView, match: FindMatch): void {
  const { from, to } = match;
  if (from < 0 || to > view.state.doc.content.size) return;
  try {
    const selection = TextSelection.create(view.state.doc, from, to);
    view.dispatch(view.state.tr.setSelection(selection).scrollIntoView());
  } catch {
    // A match that is no longer selectable (the document changed under it) is
    // simply skipped; the next find pass recomputes the set.
  }
}

export function replaceActiveMatch(view: EditorView, replacement: string): boolean {
  const state = getFindState(view);
  if (!state || state.active < 0) return false;
  const match = state.matches[state.active];
  if (!match) return false;
  const tr = view.state.tr.insertText(replacement, match.from, match.to);
  view.dispatch(tr.scrollIntoView());
  return true;
}

export function replaceAllMatches(view: EditorView, replacement: string): number {
  const state = getFindState(view);
  if (!state || !state.matches.length) return 0;
  const matches = [...state.matches].sort((a, b) => b.from - a.from);
  let tr = view.state.tr;
  for (const match of matches) {
    tr = tr.insertText(replacement, match.from, match.to);
  }
  view.dispatch(tr);
  return matches.length;
}

export function clearFind(view: EditorView): void {
  view.dispatch(view.state.tr.setMeta(findKey, { type: 'clear' } satisfies FindMeta).setMeta('addToHistory', false));
}
