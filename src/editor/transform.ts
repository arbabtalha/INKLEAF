import { Fragment, type Mark, type Node as PMNode } from 'prosemirror-model';
import { TextSelection, type Command, type EditorState, type Transaction } from 'prosemirror-state';
import { liftTarget } from 'prosemirror-transform';
import { liftListItem, sinkListItem, wrapInList } from 'prosemirror-schema-list';
import { toggleMark, wrapIn } from 'prosemirror-commands';
import type { EditorView } from 'prosemirror-view';
import { schema, DEFAULT_PARAGRAPH_ATTRS, type ParagraphAttrs } from './schema';

const TEXTBLOCKS = new Set(['paragraph', 'heading']);
const LISTS = new Set(['bullet_list', 'ordered_list']);

export const paraType = schema.nodes.paragraph;
export const headingType = schema.nodes.heading;
export const textStyleType = schema.marks.textStyle;

/* -------------------------------------------------------------------------- */
/* Selection inspection                                                        */
/* -------------------------------------------------------------------------- */

export function marksAtSelection(state: EditorState): readonly Mark[] {
  const { selection } = state;
  return state.storedMarks ?? selection.$from.marks();
}

export function isMarkActive(state: EditorState, name: string, attrs?: Record<string, unknown>): boolean {
  const type = schema.marks[name];
  if (!type) return false;
  if (attrs) {
    return marksAtSelection(state).some(
      (mark) => mark.type === type && Object.entries(attrs).every(([key, value]) => mark.attrs[key] === value),
    );
  }
  const { from, to, empty } = state.selection;
  if (empty) return marksAtSelection(state).some((mark) => mark.type === type);
  return state.doc.rangeHasMark(from, to, type);
}

export function markAttr(state: EditorState, name: string, attr: string): unknown {
  const type = schema.marks[name];
  if (!type) return null;
  const { from, to, empty } = state.selection;
  if (!empty) {
    let found: unknown = null;
    state.doc.nodesBetween(from, to, (node) => {
      if (found != null) return false;
      const mark = node.marks.find((m) => m.type === type);
      if (mark && mark.attrs[attr] != null) {
        found = mark.attrs[attr];
        return false;
      }
      return true;
    });
    return found;
  }
  const mark = marksAtSelection(state).find((m) => m.type === type);
  return mark ? mark.attrs[attr] : null;
}

/** The nearest text block (paragraph or heading) that owns the cursor. */
export function blockAtSelection(state: EditorState): { node: PMNode; pos: number } | null {
  const { $from } = state.selection;
  for (let depth = $from.depth; depth > 0; depth -= 1) {
    const node = $from.node(depth);
    if (TEXTBLOCKS.has(node.type.name)) return { node, pos: $from.before(depth) };
  }
  return null;
}

export function blockAttrs(state: EditorState): ParagraphAttrs {
  const block = blockAtSelection(state);
  if (!block) return { ...DEFAULT_PARAGRAPH_ATTRS };
  return { ...DEFAULT_PARAGRAPH_ATTRS, ...(block.node.attrs as Partial<ParagraphAttrs>) };
}

export function isInList(state: EditorState, type?: 'bullet_list' | 'ordered_list'): boolean {
  const { $from } = state.selection;
  for (let depth = $from.depth; depth > 0; depth -= 1) {
    const name = $from.node(depth).type.name;
    if (!LISTS.has(name)) continue;
    return type ? name === type : true;
  }
  return false;
}

export function isInTable(state: EditorState): boolean {
  const { $from } = state.selection;
  for (let depth = $from.depth; depth > 0; depth -= 1) {
    if ($from.node(depth).type.name === 'table') return true;
  }
  return false;
}

/** Every paragraph or heading touched by the selection, with its start position. */
export function selectedBlocks(state: EditorState): { node: PMNode; pos: number }[] {
  const { from, to } = state.selection;
  const found = new Map<number, PMNode>();
  const addAncestor = (pos: number) => {
    const $pos = state.doc.resolve(pos);
    for (let depth = $pos.depth; depth > 0; depth -= 1) {
      const node = $pos.node(depth);
      if (TEXTBLOCKS.has(node.type.name)) {
        found.set($pos.before(depth), node);
        return;
      }
    }
  };
  addAncestor(from);
  addAncestor(to);
  state.doc.nodesBetween(from, to, (node, pos) => {
    if (TEXTBLOCKS.has(node.type.name)) {
      found.set(pos, node);
      return false;
    }
    return true;
  });
  return [...found.entries()].map(([pos, node]) => ({ pos, node })).sort((a, b) => a.pos - b.pos);
}

/* -------------------------------------------------------------------------- */
/* Block attributes                                                            */
/* -------------------------------------------------------------------------- */

export function updateBlockAttrs(attrs: Partial<ParagraphAttrs>): Command {
  return (state, dispatch) => {
    const blocks = selectedBlocks(state);
    if (!blocks.length) return false;
    if (!dispatch) return true;
    const tr = state.tr;
    for (const block of blocks) {
      tr.setNodeMarkup(block.pos, undefined, { ...block.node.attrs, ...attrs });
    }
    dispatch(tr);
    return true;
  };
}

export function applyBlockStyle(typeName: 'paragraph' | 'heading', attrs: Partial<ParagraphAttrs> & { level?: number }): Command {
  return (state, dispatch) => {
    const blocks = selectedBlocks(state);
    if (!blocks.length) return false;
    if (!dispatch) return true;
    const type = schema.nodes[typeName];
    const tr = state.tr;
    for (const block of blocks) {
      const merged = { ...block.node.attrs, ...attrs };
      tr.setNodeMarkup(block.pos, type, typeName === 'heading' ? merged : { ...merged, level: undefined });
    }
    dispatch(tr);
    return true;
  };
}

export const setAlignment =
  (align: ParagraphAttrs['align']): Command =>
  (state, dispatch) =>
    updateBlockAttrs({ align })(state, dispatch);

export const setLineSpacing =
  (lineHeight: number | null): Command =>
  (state, dispatch) =>
    updateBlockAttrs({ lineHeight })(state, dispatch);

export const setParagraphSpacing =
  (spaceBefore: number | null, spaceAfter: number | null): Command =>
  (state, dispatch) =>
    updateBlockAttrs({ spaceBefore, spaceAfter })(state, dispatch);

export const changeIndent =
  (delta: number): Command =>
  (state, dispatch) => {
    if (isInList(state)) {
      if (delta > 0) return sinkListItem(schema.nodes.list_item)(state, dispatch);
      const { $from, $to } = state.selection;
      const range = $from.blockRange($to);
      if (!range) return false;
      const target = liftTarget(range);
      if (target == null) return false;
      if (dispatch) dispatch(state.tr.lift(range, target).scrollIntoView());
      return true;
    }
    const current = blockAttrs(state).indent ?? 0;
    const next = Math.min(8, Math.max(0, current + delta));
    if (next === current) return false;
    return updateBlockAttrs({ indent: next })(state, dispatch);
  };

export function setDirection(dir: 'ltr' | 'rtl'): Command {
  return (state, dispatch) => {
    const current = blockAttrs(state);
    const next = current.dir === dir ? null : dir;
    return updateBlockAttrs({ dir: next, align: null })(state, dispatch);
  };
}

export function toggleParagraphBorder(): Command {
  return (state, dispatch) => {
    const current = blockAttrs(state).border;
    return updateBlockAttrs({ border: !current })(state, dispatch);
  };
}

export function setParagraphShading(color: string | null): Command {
  return (state, dispatch) => updateBlockAttrs({ shading: color })(state, dispatch);
}

/* -------------------------------------------------------------------------- */
/* Character formatting                                                        */
/* -------------------------------------------------------------------------- */

export function toggleSimpleMark(
  name: 'strong' | 'em' | 'underline' | 'strike' | 'code' | 'subscript' | 'superscript',
): Command {
  return toggleMark(schema.marks[name]);
}

export function applyTextStyle(attrs: Record<string, string | number | null>): Command {
  return (state, dispatch) => {
    const type = textStyleType;
    const { from, to, empty } = state.selection;

    if (empty) {
      const current = marksAtSelection(state);
      const existing = current.find((m) => m.type === type);
      const merged: Record<string, unknown> = { ...(existing?.attrs ?? {}) };
      for (const [key, value] of Object.entries(attrs)) {
        if (value === null || value === undefined || value === '') delete merged[key];
        else merged[key] = value;
      }
      const marks = current.filter((m) => m.type !== type);
      const clean = Object.fromEntries(Object.entries(merged).filter(([, v]) => v != null));
      if (Object.keys(clean).length) marks.push(type.create(clean));
      if (dispatch) dispatch(state.tr.setStoredMarks(marks));
      return true;
    }

    const base = state.doc.resolve(from).marks().find((m) => m.type === type)?.attrs ?? {};
    const merged: Record<string, unknown> = { ...base };
    for (const [key, value] of Object.entries(attrs)) {
      if (value === null || value === undefined || value === '') delete merged[key];
      else merged[key] = value;
    }
    const tr = state.tr.removeMark(from, to, type);
    const clean = Object.fromEntries(Object.entries(merged).filter(([, v]) => v != null));
    if (Object.keys(clean).length) tr.addMark(from, to, type.create(clean));
    if (dispatch) dispatch(tr);
    return true;
  };
}

export function setHighlight(color: string | null): Command {
  return (state, dispatch) => {
    const type = schema.marks.highlight;
    const { from, to, empty } = state.selection;
    if (color === null) {
      if (empty) {
        const marks = marksAtSelection(state).filter((m) => m.type !== type);
        if (dispatch) dispatch(state.tr.setStoredMarks(marks));
        return true;
      }
      if (!state.doc.rangeHasMark(from, to, type)) return false;
      if (dispatch) dispatch(state.tr.removeMark(from, to, type));
      return true;
    }
    if (empty) {
      const marks = marksAtSelection(state).filter((m) => m.type !== type);
      marks.push(type.create({ color }));
      if (dispatch) dispatch(state.tr.setStoredMarks(marks));
      return true;
    }
    if (dispatch) dispatch(state.tr.removeMark(from, to, type).addMark(from, to, type.create({ color })));
    return true;
  };
}

export function toggleCommentMark(id: string | null): Command {
  return (state, dispatch) => {
    const type = schema.marks.comment;
    const { from, to, empty } = state.selection;
    if (empty) return false;
    if (id === null) {
      if (dispatch) dispatch(state.tr.removeMark(from, to, type));
      return true;
    }
    if (dispatch) dispatch(state.tr.addMark(from, to, type.create({ id })));
    return true;
  };
}

export function clearFormatting(): Command {
  return (state, dispatch) => {
    const { from, to } = state.selection;
    const tr = state.tr.removeMark(from, to);
    for (const block of selectedBlocks(state)) {
      tr.setNodeMarkup(block.pos, undefined, { ...block.node.attrs, ...DEFAULT_PARAGRAPH_ATTRS });
    }
    if (dispatch) dispatch(tr);
    return true;
  };
}

export function setFontFamily(fontFamily: string | null): Command {
  return applyTextStyle({ fontFamily });
}

export function setFontSize(fontSize: number | null): Command {
  return applyTextStyle({ fontSize });
}

const FONT_STEPS = [8, 9, 10, 10.5, 11, 12, 14, 16, 18, 20, 22, 24, 26, 28, 32, 36, 40, 44, 48, 54, 60, 66, 72];

export function changeFontSize(delta: number): Command {
  return (state, dispatch) => {
    const current = Number(markAttr(state, 'textStyle', 'fontSize') ?? 11);
    const index = FONT_STEPS.findIndex((size) => size >= current);
    const base = index === -1 ? FONT_STEPS.length - 1 : index;
    const next = FONT_STEPS[Math.min(FONT_STEPS.length - 1, Math.max(0, base + (delta > 0 ? 1 : -1)))];
    return setFontSize(next)(state, dispatch);
  };
}

export function setLink(href: string, title?: string | null): Command {
  return (state, dispatch) => {
    const type = schema.marks.link;
    const { from, to, empty } = state.selection;
    if (empty) {
      if (dispatch) {
        dispatch(
          href
            ? state.tr.addStoredMark(type.create({ href, title: title ?? null }))
            : state.tr.removeStoredMark(type),
        );
      }
      return true;
    }
    if (!href) {
      if (dispatch) dispatch(state.tr.removeMark(from, to, type));
      return true;
    }
    if (dispatch) {
      dispatch(state.tr.removeMark(from, to, type).addMark(from, to, type.create({ href, title: title ?? null })));
    }
    return true;
  };
}

/* -------------------------------------------------------------------------- */
/* Lists                                                                       */
/* -------------------------------------------------------------------------- */

export function toggleList(kind: 'bullet_list' | 'ordered_list'): Command {
  return (state, dispatch) => {
    if (isInList(state, kind)) {
      const tr = state.tr;
      let working = state;
      for (let i = 0; i < 8; i += 1) {
        if (!isInList(working, kind)) break;
        const { $from, $to } = working.selection;
        const range = $from.blockRange($to);
        if (!range) break;
        const target = liftTarget(range);
        if (target == null) break;
        tr.lift(range, target);
        working = state.apply(tr);
      }
      if (!tr.docChanged) return false;
      if (dispatch) dispatch(tr.scrollIntoView());
      return true;
    }
    return wrapInList(schema.nodes[kind])(state, dispatch);
  };
}

function selectedList(state: EditorState): { node: PMNode; pos: number } | null {
  const { $from } = state.selection;
  for (let depth = $from.depth; depth > 0; depth -= 1) {
    const node = $from.node(depth);
    if (LISTS.has(node.type.name)) return { node, pos: $from.before(depth) };
  }
  return null;
}

function setListChecklist(tr: Transaction, listPos: number, enabled: boolean): void {
  const list = tr.doc.nodeAt(listPos);
  if (!list || !LISTS.has(list.type.name)) return;
  const type = schema.nodes.bullet_list;
  tr.setNodeMarkup(listPos, type, { tight: Boolean(list.attrs.tight), checklist: enabled });

  let itemPos = listPos + 1;
  list.forEach((item) => {
    if (item.type.name === 'list_item') {
      const checked = enabled ? false : null;
      if (item.attrs.checked !== checked) {
        tr.setNodeMarkup(itemPos, undefined, { ...item.attrs, checked });
      }
    }
    itemPos += item.nodeSize;
  });
}

export function isChecklistActive(state: EditorState): boolean {
  return selectedList(state)?.node.attrs.checklist === true;
}

/** Wrap the current paragraphs in a checklist, or toggle the current list back to bullets. */
export function toggleChecklist(): Command {
  return (state, dispatch) => {
    const current = selectedList(state);
    if (current) {
      if (!dispatch) return true;
      const tr = state.tr;
      setListChecklist(tr, current.pos, current.node.attrs.checklist !== true);
      if (!tr.docChanged) return false;
      dispatch(tr.scrollIntoView());
      return true;
    }

    if (!dispatch) return wrapInList(schema.nodes.bullet_list)(state);
    const captured: { transaction?: Transaction } = {};
    const wrapped = wrapInList(schema.nodes.bullet_list)(state, (tr) => {
      captured.transaction = tr;
    });
    const tr = captured.transaction;
    if (!wrapped || !tr) return wrapped;

    const { $from } = tr.selection;
    let listPos = -1;
    for (let depth = $from.depth; depth > 0; depth -= 1) {
      if ($from.node(depth).type.name === 'bullet_list') {
        listPos = $from.before(depth);
        break;
      }
    }
    if (listPos < 0) return false;
    setListChecklist(tr, listPos, true);
    dispatch(tr.scrollIntoView());
    return true;
  };
}

export function liftCurrentList(): Command {
  return (state, dispatch) => {
    const { $from, $to } = state.selection;
    const range = $from.blockRange($to);
    if (!range) return false;
    const target = liftTarget(range);
    if (target == null) return false;
    if (dispatch) dispatch(state.tr.lift(range, target).scrollIntoView());
    return true;
  };
}

export function splitListItemCommand(): Command {
  return liftListItem(schema.nodes.list_item);
}

/* -------------------------------------------------------------------------- */
/* Blocks                                                                      */
/* -------------------------------------------------------------------------- */

export function setBlockType(name: 'paragraph' | 'heading', level?: number): Command {
  return (state, dispatch) => {
    const type = schema.nodes[name];
    const blocks = selectedBlocks(state);
    if (!blocks.length) return false;
    if (dispatch) {
      const tr = state.tr;
      for (const block of blocks) {
        const attrs = name === 'heading' ? { ...block.node.attrs, level: level ?? 1 } : { ...block.node.attrs };
        tr.setNodeMarkup(block.pos, type, attrs);
      }
      dispatch(tr);
    }
    return true;
  };
}

/** Apply one of the styles offered by the gallery. */
export type StyleId = 'normal' | 'title' | 'subtitle' | 'h1' | 'h2' | 'h3' | 'quote' | 'caption' | 'code';

export function applyStyle(style: StyleId): Command {
  return (state, dispatch) => {
    switch (style) {
      case 'normal':
        return applyBlockStyle('paragraph', { variant: null })(state, dispatch);
      case 'title':
        return applyBlockStyle('paragraph', { variant: 'title' })(state, dispatch);
      case 'subtitle':
        return applyBlockStyle('paragraph', { variant: 'subtitle' })(state, dispatch);
      case 'caption':
        return applyBlockStyle('paragraph', { variant: 'caption' })(state, dispatch);
      case 'h1':
        return applyBlockStyle('heading', { level: 1, variant: null })(state, dispatch);
      case 'h2':
        return applyBlockStyle('heading', { level: 2, variant: null })(state, dispatch);
      case 'h3':
        return applyBlockStyle('heading', { level: 3, variant: null })(state, dispatch);
      case 'quote': {
        const { $from } = state.selection;
        let quotePos: number | null = null;
        let quoteNode: PMNode | null = null;
        for (let depth = $from.depth; depth > 0; depth -= 1) {
          if ($from.node(depth).type.name === 'blockquote') {
            quotePos = $from.before(depth);
            quoteNode = $from.node(depth);
            break;
          }
        }
        if (quotePos != null && quoteNode) {
          if (dispatch) dispatch(state.tr.replaceWith(quotePos, quotePos + quoteNode.nodeSize, quoteNode.content));
          return true;
        }
        return wrapIn(schema.nodes.blockquote)(state, dispatch);
      }
      case 'code': {
        const blocks = selectedBlocks(state);
        if (!blocks.length) return false;
        if (dispatch) {
          const tr = state.tr;
          for (const block of blocks) {
            const text = block.node.textBetween(0, block.node.content.size, '\n');
            const content = text ? schema.text(text) : null;
            tr.replaceWith(block.pos, block.pos + block.node.nodeSize, schema.nodes.code_block.create(null, content));
          }
          dispatch(tr);
        }
        return true;
      }
      default:
        return false;
    }
  };
}

export function insertPageBreak(): Command {
  return (state, dispatch) => {
    if (!dispatch) return true;
    const tr = state.tr.replaceSelectionWith(schema.nodes.page_break.create());
    const at = tr.selection.from;
    const $at = tr.doc.resolve(at);
    if ($at.parent === tr.doc && $at.index() >= $at.parent.childCount) {
      tr.insert(at, schema.nodes.paragraph.create());
      tr.setSelection(TextSelection.create(tr.doc, at + 1));
    } else {
      tr.setSelection(TextSelection.near(tr.doc.resolve(at + 1)));
    }
    dispatch(tr.scrollIntoView());
    return true;
  };
}

export function insertHorizontalRule(): Command {
  return (state, dispatch) => {
    if (!dispatch) return true;
    const tr = state.tr.replaceSelectionWith(schema.nodes.horizontal_rule.create(), false);
    tr.insert(tr.selection.from, schema.nodes.paragraph.create());
    dispatch(tr.scrollIntoView());
    return true;
  };
}

function createTable(rows: number, cols: number, withHeaderRow: boolean): PMNode {
  const { table, table_row, table_cell, table_header, paragraph } = schema.nodes;
  const rowNodes: PMNode[] = [];
  for (let r = 0; r < rows; r += 1) {
    const cells: PMNode[] = [];
    for (let c = 0; c < cols; c += 1) {
      const isHeader = withHeaderRow && r === 0;
      const cellType = isHeader ? table_header : table_cell;
      cells.push(cellType.createAndFill(null, paragraph.create()) as PMNode);
    }
    rowNodes.push(table_row.create(null, cells));
  }
  return table.create(null, rowNodes);
}

export function insertTable(rows: number, cols: number, withHeaderRow: boolean): Command {
  return (state, dispatch) => {
    if (!dispatch) return true;
    const from = state.selection.from;
    const node = createTable(rows, cols, withHeaderRow);
    const tr = state.tr.replaceSelectionWith(node);
    const cellPos = Math.min(from + 4, tr.doc.content.size - 1);
    tr.setSelection(TextSelection.near(tr.doc.resolve(cellPos), 1));
    dispatch(tr.scrollIntoView());
    return true;
  };
}

export function sortBlocks(direction: 'asc' | 'desc'): Command {
  return (state, dispatch) => {
    const { $from, from, to } = state.selection;
    let depth = 0;
    for (let d = $from.depth; d >= 0; d -= 1) {
      const name = $from.node(d).type.name;
      if (name === 'doc' || LISTS.has(name)) {
        depth = d;
        break;
      }
    }
    const container = $from.node(depth);
    const start = depth === 0 ? 0 : $from.before(depth) + 1;
    const children: { node: PMNode; index: number; start: number }[] = [];
    container.forEach((child, offset, index) => {
      const childStart = start + offset;
      if (childStart + child.nodeSize > from && childStart < to) {
        children.push({ node: child, index, start: childStart });
      }
    });
    if (children.length < 2) return false;
    const sorted = [...children].sort((a, b) => {
      const at = a.node.textBetween(0, a.node.content.size, ' ').toLocaleLowerCase();
      const bt = b.node.textBetween(0, b.node.content.size, ' ').toLocaleLowerCase();
      return direction === 'asc' ? at.localeCompare(bt) : bt.localeCompare(at);
    });
    if (sorted.every((entry, i) => entry.index === children[i].index)) return false;
    if (dispatch) {
      const tr = state.tr;
      const first = children[0].start;
      const lastChild = children[children.length - 1];
      tr.replaceWith(first, lastChild.start + lastChild.node.nodeSize, Fragment.fromArray(sorted.map((e) => e.node)));
      tr.setSelection(TextSelection.near(tr.doc.resolve(Math.min(first + 1, tr.doc.content.size))));
      dispatch(tr.scrollIntoView());
    }
    return true;
  };
}

/* -------------------------------------------------------------------------- */
/* Helpers                                                                     */
/* -------------------------------------------------------------------------- */

/** Word count for the document body. */
export function countWords(doc: PMNode): { words: number; characters: number; paragraphs: number } {
  const text = doc.textBetween(0, doc.content.size, '\n', ' ');
  const words = text.trim() ? text.trim().split(/\s+/u).filter(Boolean).length : 0;
  const characters = text.replace(/\n/g, '').length;
  let paragraphs = 0;
  doc.descendants((node) => {
    if (node.type.name === 'paragraph' || node.type.name === 'heading') paragraphs += 1;
    return true;
  });
  return { words, characters, paragraphs };
}

export function applyTransaction(view: EditorView, command: Command): boolean {
  let dispatched = false;
  const handled = command(
    view.state,
    (tr: Transaction) => {
      dispatched = true;
      view.dispatch(tr.scrollIntoView());
    },
    view,
  );
  return handled && dispatched;
}

export function canRun(state: EditorState, command: Command): boolean {
  return command(state, undefined);
}
