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
import { ellipsis, emDash, InputRule, inputRules, smartQuotes, wrappingInputRule } from 'prosemirror-inputrules';
import { liftListItem, sinkListItem, splitListItem, wrapInList } from 'prosemirror-schema-list';
import type { Node as PMNode } from 'prosemirror-model';
import { schema } from './schema';
import { changeFontSize, changeIndent, clearFormatting, insertPageBreak, isInList, isInTable } from './transform';
import { paginationPlugin, type PaginationConfig } from './plugins/pagination';
import { findPlugin } from './plugins/find';
import { activeCommentPlugin } from './plugins/activeComment';
import { repeatedWordsPlugin } from './plugins/repeatedWords';
import type { PasteBehavior } from '../app/types';
import { normalizeClipboardUrl, stripSourceFormatting } from './paste';
import { isSafeHyperlink } from './safeUrl';

export interface EditorCallbacks {
  onTransaction(view: EditorView, tr: Transaction): void;
  onLinkShortcut(): void;
  onCommentClick(id: string): void;
  onEndnoteClick(n: number): void;
  onInternalLink(id: string): void;
  onExternalLink(href: string): void;
  onImageFiles(files: File[]): void;
  onChecklistToggle(position: number): void;
  canApplyTransaction(before: PMNode, after: PMNode): boolean;
  canHistoryChange(): boolean;
  getPasteBehavior(): PasteBehavior;
  getMarkdownTyping(): boolean;
  getAutoFormatBold(): boolean;
  getPaginationConfig(): PaginationConfig;
}

export interface EditorHandle {
  view: EditorView;
  state: EditorState;
}

const listItem = schema.nodes.list_item;
const HISTORY_SHORTCUTS = new Set(['Mod-z', 'Mod-y', 'Shift-Mod-z']);

function guardKeymap(commands: Record<string, Command>, callbacks: EditorCallbacks): Record<string, Command> {
  return Object.fromEntries(
    Object.entries(commands).map(([shortcut, command]) => [
      shortcut,
      (state, dispatch, view) => {
        if (HISTORY_SHORTCUTS.has(shortcut)) {
          if (!callbacks.canHistoryChange()) return false;
        } else if (view && !view.editable) {
          return false;
        }
        return command(state, dispatch, view);
      },
    ]),
  );
}

function checklistItemPosition(view: EditorView, itemElement: HTMLElement): number {
  let found = -1;
  view.state.doc.descendants((node, pos) => {
    if (node.type.name !== 'list_item' || typeof node.attrs.checked !== 'boolean') return true;
    if (view.nodeDOM(pos) === itemElement) {
      found = pos;
      return false;
    }
    return true;
  });
  return found;
}

const tabInList: Command = (state, dispatch, view) => {
  if (isInTable(state)) return goToNextCell(1)(state, dispatch, view);
  if (isInList(state)) return sinkListItem(listItem)(state, dispatch, view);
  return changeIndent(1)(state, dispatch, view);
};

const shiftTab: Command = (state, dispatch, view) => {
  if (isInTable(state)) return goToNextCell(-1)(state, dispatch, view);
  return changeIndent(-1)(state, dispatch, view);
};

export function buildInputRules(callbacks: Pick<EditorCallbacks, 'getMarkdownTyping' | 'getAutoFormatBold'>) {
  const markRule = (expression: RegExp, name: 'strong' | 'em', enabled: () => boolean) =>
    new InputRule(expression, (state, match, start, end) => {
      if (!enabled() || !match[1]) return null;
      return state.tr.replaceWith(start, end, schema.text(match[1], [schema.marks[name].create()]));
    });
  const markdownHeading = new InputRule(/^(#{1,6})\s$/, (state, match, start, end) => {
    if (!callbacks.getMarkdownTyping()) return null;
    const $start = state.doc.resolve(start);
    const type = schema.nodes.heading;
    if (!$start.node(-1).canReplaceWith($start.index(-1), $start.indexAfter(-1), type)) return null;
    return state.tr.delete(start, end).setBlockType(start, start, type, { level: match[1].length });
  });

  return inputRules({
    rules: [
      ...smartQuotes,
      ellipsis,
      emDash,
      wrappingInputRule(/^\s*([-+*])\s$/, schema.nodes.bullet_list),
      wrappingInputRule(/^(\d+)\.\s$/, schema.nodes.ordered_list, (match) => ({ order: Number(match[1]) })),
      wrappingInputRule(/^\s*>\s$/, schema.nodes.blockquote),
      markdownHeading,
      markRule(/\*\*([^*\n]+)\*\*$/, 'strong', callbacks.getMarkdownTyping),
      markRule(/\*([^*\n]+)\*$/, 'em', callbacks.getMarkdownTyping),
      markRule(/\*([^*\n]+)\*$/, 'strong', callbacks.getAutoFormatBold),
      textblockTypeInputRuleFallback(),
    ],
  });
}

function textblockTypeInputRuleFallback() {
  return new InputRule(/^```$/, (state, _match, start, end) => {
    const $start = state.doc.resolve(start);
    const type = schema.nodes.code_block;
    if (!$start.node(-1).canReplaceWith($start.index(-1), $start.indexAfter(-1), type)) return null;
    return state.tr.delete(start, end).setBlockType(start, start, type);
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
    buildInputRules(callbacks),
    keymap(guardKeymap(keys, callbacks)),
    keymap(guardKeymap(baseKeymap, callbacks)),
    dropCursor({ color: '#0B6B63', width: 2 }),
    gapCursor(),
    columnResizing({ handleWidth: 6, cellMinWidth: 48 }),
    tableEditing({ allowTableNodeSelection: true }),
    paginationPlugin(callbacks.getPaginationConfig),
    findPlugin(),
    activeCommentPlugin(),
    repeatedWordsPlugin(),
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
      if (tr.docChanged && !callbacks.canApplyTransaction(view.state.doc, tr.doc)) return;
      const next = view.state.apply(tr);
      view.updateState(next);
      callbacks.onTransaction(view, tr);
    },
    handleClick(view, _pos, event) {
      const target = event.target as HTMLElement | null;
      if (!target) return false;
      const checklistToggle = target.closest<HTMLElement>('[data-checklist-toggle]');
      if (checklistToggle) {
        event.preventDefault();
        const item = checklistToggle.closest<HTMLElement>('li[data-checklist-item]');
        if (item) {
          const position = checklistItemPosition(view, item);
          if (position >= 0) callbacks.onChecklistToggle(position);
        }
        return true;
      }
      const anchor = target.closest('a[href]');
      if (anchor) {
        event.preventDefault();
        const href = anchor.getAttribute('href') ?? '';
        if (!isSafeHyperlink(href)) return true;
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
    handlePaste(view, event) {
      if (!view.editable) {
        event.preventDefault();
        return true;
      }
      const clipboard = event.clipboardData;
      if (!clipboard) return false;
      const files = Array.from(clipboard.files ?? []).filter((file) => file.type.startsWith('image/'));
      if (files.length) {
        event.preventDefault();
        callbacks.onImageFiles(files);
        return true;
      }

      const text = clipboard.getData('text/plain');
      const { from, to, empty } = view.state.selection;
      const pastedUrl = !empty ? normalizeClipboardUrl(text) : null;
      if (pastedUrl) {
        event.preventDefault();
        const link = schema.marks.link.create({ href: pastedUrl, title: null });
        view.dispatch(view.state.tr.removeMark(from, to, schema.marks.link).addMark(from, to, link).scrollIntoView());
        return true;
      }

      const behavior = callbacks.getPasteBehavior();
      if (behavior === 'text-only') {
        event.preventDefault();
        if (text) view.pasteText(text);
        return true;
      }

      const html = clipboard.getData('text/html');
      if (behavior === 'merge' && html) {
        event.preventDefault();
        view.pasteHTML(stripSourceFormatting(html));
        return true;
      }
      return false;
    },
    handleDrop(view, event) {
      if (!view.editable) {
        event.preventDefault();
        return true;
      }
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
