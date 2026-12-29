import { Plugin, PluginKey } from 'prosemirror-state';
import { Decoration, DecorationSet } from 'prosemirror-view';
import type { EditorView } from 'prosemirror-view';
import type { Node as PMNode } from 'prosemirror-model';

export const repeatedWordsKey = new PluginKey<RepeatedWordsState>('inkleaf-repeated-words');

export interface RepeatedWordsState {
  enabled: boolean;
  decorations: DecorationSet;
}

interface RepeatedWordsMeta {
  type: 'set';
  enabled: boolean;
}

const STOP = new Set('the and that this with from have been were they their there which would could should about after before where while when into onto'.split(' '));

function decorationsFor(doc: PMNode): DecorationSet {
  const frequencies = new Map<string, number>();
  doc.descendants((node) => {
    if (!node.isText) return;
    for (const match of (node.text ?? '').matchAll(/\b[a-zA-Z]{4,}\b/g)) {
      const word = match[0].toLowerCase();
      if (!STOP.has(word)) frequencies.set(word, (frequencies.get(word) ?? 0) + 1);
    }
  });
  const repeated = new Set([...frequencies.entries()].filter(([, count]) => count >= 4).map(([word]) => word));
  if (!repeated.size) return DecorationSet.empty;
  const decorations: Decoration[] = [];
  doc.descendants((node, pos) => {
    if (!node.isText) return;
    const text = node.text ?? '';
    for (const match of text.matchAll(/\b[a-zA-Z]{4,}\b/g)) {
      if (!repeated.has(match[0].toLowerCase())) continue;
      const from = pos + (match.index ?? 0);
      decorations.push(Decoration.inline(from, from + match[0].length, { class: 'repeat-word-hl', 'data-repeated-word': match[0].toLowerCase() }));
    }
  });
  return DecorationSet.create(doc, decorations);
}

function initial(): RepeatedWordsState {
  return { enabled: false, decorations: DecorationSet.empty };
}

export function repeatedWordsPlugin(): Plugin<RepeatedWordsState> {
  return new Plugin<RepeatedWordsState>({
    key: repeatedWordsKey,
    state: {
      init: initial,
      apply(tr, value, _oldState, newState) {
        const meta = tr.getMeta(repeatedWordsKey) as RepeatedWordsMeta | undefined;
        const enabled = meta ? meta.enabled : value.enabled;
        if (meta || tr.docChanged) return { enabled, decorations: enabled ? decorationsFor(newState.doc) : DecorationSet.empty };
        return value;
      },
    },
    props: {
      decorations(state) {
        return repeatedWordsKey.getState(state)?.decorations ?? null;
      },
    },
  });
}

/** Decorations only: this transaction never changes the document or history. */
export function setRepeatedWordHighlight(view: EditorView, enabled: boolean): void {
  const tr = view.state.tr
    .setMeta(repeatedWordsKey, { type: 'set', enabled })
    .setMeta('addToHistory', false)
    .setMeta('inkleaf:no-autosave', true);
  view.dispatch(tr);
}
