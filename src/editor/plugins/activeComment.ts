import { Plugin, PluginKey } from 'prosemirror-state';
import { Decoration, DecorationSet } from 'prosemirror-view';

export const activeCommentKey = new PluginKey<string | null>('inkleaf-active-comment');

/** Adds a stronger tint to the range of the comment selected in the pane. */
export function activeCommentPlugin(): Plugin<string | null> {
  return new Plugin<string | null>({
    key: activeCommentKey,
    state: {
      init: () => null,
      apply(tr, value) {
        const meta = tr.getMeta(activeCommentKey) as string | null | undefined;
        return meta === undefined ? value : meta;
      },
    },
    props: {
      decorations(state) {
        const id = activeCommentKey.getState(state);
        if (!id) return null;
        const decos: Decoration[] = [];
        state.doc.descendants((node, pos) => {
          if (!node.isText) return;
          const mark = node.marks.find((m) => m.type.name === 'comment' && m.attrs.id === id);
          if (mark) decos.push(Decoration.inline(pos, pos + node.nodeSize, { class: 'doc-comment--active' }));
        });
        return decos.length ? DecorationSet.create(state.doc, decos) : null;
      },
    },
  });
}

export function setActiveComment(view: import('prosemirror-view').EditorView, id: string | null): void {
  view.dispatch(view.state.tr.setMeta(activeCommentKey, id).setMeta('addToHistory', false));
}
