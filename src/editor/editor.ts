import { EditorState, type Command, type Transaction } from 'prosemirror-state';
import { EditorView } from 'prosemirror-view';
import { history, redo, undo } from 'prosemirror-history';
import { keymap } from 'prosemirror-keymap';
import {
  baseKeymap,
  chainCommands,
  joinBackward,
  selectNodeBackward,
  setBlockType,
  toggleMark,
  wrapIn,
} from 'prosemirror-commands';
import { dropCursor } from 'prosemirror-dropcursor';
import { gapCursor } from 'prosemirror-gapcursor';
import { columnResizing, goToNextCell, tableEditing } from 'prosemirror-tables';
import { ellipsis, emDash, inputRules, smartQuotes, textblockTypeInputRule, wrappingInputRule } from 'prosemirror-inputrules';
import { liftListItem, sinkListItem, splitListItem, wrapInList } from 'prosemirror-schema-list';
import type { Node as PMNode } from 'prosemirror-model';
import { schema } from './schema';
import { changeFontSize, changeIndent, clearFormatting, insertPageBreak, isInList, isInTable } from './transform';
import { paginationPlugin, type PaginationConfig } from './plugins/pagination';
import { findPlugin } from './plugins/find';
import { activeCommentPlugin } from './plugins/activeComment';

export interface EditorCallbacks {
  onTransaction(view: EditorView, tr: Transaction): void;
  onLinkShortcut(): void;
  onCommentClick(id: string): void;
  onEndnoteClick(n: number): void;
  onInternalLink(id: string): void;
  onExternalLink(href: string): void;
  onImageFiles(files: File[]): void;
  getPaginationConfig(): PaginationConfig;
}

export interface EditorHandle {
  view: EditorView;
  state: EditorState;
}

const listItem = schema.nodes.list_item;

const tabInList: Command = (state, dispatch, view) => {
  if (isInTable(state)) return goToNextCell(1)(state, dispatch, view);
  if (isInList(state)) return sinkListItem(listItem)(state, dispatch, view);
  return changeIndent(1)(state, dispatch, view);
};

const shiftTab: Command = (state, dispatch, view) => {
  if (isInTable(state)) return goToNextCell(-1)(state, dispatch, view);
  return changeIndent(-1)(state, dispatch, view);
};

export function buildInputRules() {
  return inputRules({
    rules: [
      ...smartQuotes,
      ellipsis,
      emDash,
      wrappingInputRule(/^\s*([-+*])\s$/, schema.nodes.bullet_list),
      wrappingInputRule(/^(\d+)\.\s$/, schema.nodes.ordered_list, (match) => ({ order: Number(match[1]) })),
      wrappingInputRule(/^\s*>\s$/, schema.nodes.blockquote),
      textblockTypeInputRule(/^(#{1,3})\s$/, schema.nodes.heading, (match) => ({ level: match[1].length })),
      textblockTypeInputRule(/^```$/, schema.nodes.code_block),
    ],
  });
}

export function createEditor(
  place: HTMLElement,
  doc: PMNode,
  callbacks: EditorCallbacks,
  options: { spellcheck?: boolean; lang?: string } = {},
): EditorView {
  const bold = toggleMark(schema.marks.strong);
  const italic = toggleMark(schema.marks.em);
  const underline = toggleMark(schema.marks.underline);
  const strike = toggleMark(schema.marks.strike);
  const subscript = toggleMark(schema.marks.subscript);
  const superscript = toggleMark(schema.marks.superscript);

  const keys: Record<string, Command> = {
    'Mod-z': undo,
    'Mod-y': redo,
    'Shift-Mod-z': redo,
    'Mod-b': bold,
    'Mod-i': italic,
    'Mod-u': underline,
    'Mod-Shift-x': strike,
    'Mod-,': subscript,
    'Mod-.': superscript,
    'Mod-Enter': insertPageBreak(),
    'Mod-k': () => {
      callbacks.onLinkShortcut();
      return true;
    },
    Tab: tabInList,
    'Shift-Tab': shiftTab,
    Enter: splitListItem(listItem),
    'Shift-Enter': chainCommands((state, dispatch, view) => {
      if (dispatch) dispatch(state.tr.replaceSelectionWith(schema.nodes.hard_break.create()));
      void view;
      return true;
    }),
    Backspace: chainCommands(liftOutOfEmptyListItem, joinBackward, selectNodeBackward),
    'Mod-0': setBlockType(schema.nodes.paragraph),
    'Mod-Alt-1': setBlockType(schema.nodes.heading, { level: 1 }),
    'Mod-Alt-2': setBlockType(schema.nodes.heading, { level: 2 }),
    'Mod-Alt-3': setBlockType(schema.nodes.heading, { level: 3 }),
    'Mod-Shift->': changeFontSize(1),
    'Mod-Shift-<': changeFontSize(-1),
    'Mod-Shift-b': wrapIn(schema.nodes.blockquote),
    'Mod-Shift-l': wrapInList(schema.nodes.bullet_list),
    'Mod-Space': clearFormatting(),
  };

  const plugins = [
    history({ depth: 500, newGroupDelay: 400 }),
    buildInputRules(),
    keymap(keys),
    keymap(baseKeymap),
    dropCursor({ color: '#0B6B63', width: 2 }),
    gapCursor(),
    columnResizing({ handleWidth: 6, cellMinWidth: 48 }),
    tableEditing({ allowTableNodeSelection: true }),
    paginationPlugin(callbacks.getPaginationConfig),
    findPlugin(),
    activeCommentPlugin(),
  ];

  const state = EditorState.create({ doc, schema, plugins });

  const view = new EditorView(place, {
    state,
    attributes: {
      class: 'inkleaf-editor',
      spellcheck: options.spellcheck === false ? 'false' : 'true',
      lang: options.lang ?? 'en',
      'aria-label': 'Document body',
      role: 'textbox',
      'aria-multiline': 'true',
    },
    dispatchTransaction(tr) {
      const next = view.state.apply(tr);
      view.updateState(next);
      callbacks.onTransaction(view, tr);
    },
    handleClick(_view, _pos, event) {
      const target = event.target as HTMLElement | null;
      if (!target) return false;
      const anchor = target.closest('a[href]');
      if (anchor) {
        event.preventDefault();
        const href = anchor.getAttribute('href') ?? '';
        if (href.startsWith('#')) callbacks.onInternalLink(href.slice(1));
        else callbacks.onExternalLink(href);
        return true;
      }
      const endnote = target.closest('sup[data-endnote]');
      if (endnote) {
        callbacks.onEndnoteClick(Number(endnote.getAttribute('data-endnote')));
        return true;
      }
      const comment = target.closest('[data-comment-id]');
      if (comment) {
        callbacks.onCommentClick(comment.getAttribute('data-comment-id') ?? '');
        return true;
      }
      return false;
    },
    handlePaste(_view, event) {
      const files = Array.from(event.clipboardData?.files ?? []).filter((file) => file.type.startsWith('image/'));
      if (!files.length) return false;
      event.preventDefault();
      callbacks.onImageFiles(files);
      return true;
    },
    handleDrop(_view, event) {
      const files = Array.from((event as DragEvent).dataTransfer?.files ?? []).filter((file) => file.type.startsWith('image/'));
      if (!files.length) return false;
      event.preventDefault();
      callbacks.onImageFiles(files);
      return true;
    },
  });

  return view;
}

const liftOutOfEmptyListItem: Command = (state, dispatch) => {
  const { $from, empty } = state.selection;
  if (!empty) return false;
  // Only lift when the list item has no text before the cursor.
  for (let depth = $from.depth; depth > 0; depth -= 1) {
    if ($from.node(depth).type.name === 'list_item') {
      const start = $from.start(depth);
      const before = state.doc.textBetween(start, $from.pos, '\n', ' ');
      if (before.length === 0) return liftListItem(schema.nodes.list_item)(state, dispatch);
      return false;
    }
  }
  return false;
};
