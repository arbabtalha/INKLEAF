import type { Node as PMNode } from 'prosemirror-model';
import type { EditorView } from 'prosemirror-view';
import { TextSelection, type Command } from 'prosemirror-state';
import { schema } from '../editor/schema';

export interface HeadingInfo {
  level: number;
  text: string;
  pos: number;
  id: string | null;
}

export function headingsOf(doc: PMNode): HeadingInfo[] {
  const headings: HeadingInfo[] = [];
  doc.descendants((node, pos) => {
    if (node.type.name === 'heading') {
      headings.push({
        level: Math.min(6, Math.max(1, Number(node.attrs.level) || 1)),
        text: node.textContent.trim(),
        pos,
        id: typeof node.attrs.id === 'string' && node.attrs.id ? node.attrs.id : null,
      });
      return false;
    }
    return true;
  });
  return headings;
}

export function hasToc(doc: PMNode): boolean {
  let found = false;
  doc.descendants((node) => {
    if (found) return false;
    if (node.type.name === 'paragraph' && node.attrs.toc) {
      found = true;
      return false;
    }
    return true;
  });
  return found;
}

export function isEmptyDocument(doc: PMNode): boolean {
  const body: PMNode[] = [];
  doc.forEach((node) => {
    if (node.type.name !== 'comment_state') body.push(node);
  });
  return body.length === 1 && body[0].type.name === 'paragraph' && body[0].content.size === 0;
}

function slugify(text: string, index: number): string {
  const base = text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `${base || 'section'}-${index + 1}`;
}

/** Ensures every heading carries a stable id so contents entries can link to it. */
export function assignHeadingIds(view: EditorView): HeadingInfo[] {
  const headings = headingsOf(view.state.doc);
  const tr = view.state.tr;
  let changed = false;
  headings.forEach((heading, index) => {
    if (heading.id) return;
    const id = slugify(heading.text, index);
    const node = tr.doc.nodeAt(heading.pos);
    if (!node) return;
    tr.setNodeMarkup(heading.pos, undefined, { ...node.attrs, id });
    heading.id = id;
    changed = true;
  });
  if (changed) {
    tr.setMeta('addToHistory', false);
    view.dispatch(tr);
  }
  return headings;
}

function tocEntry(heading: HeadingInfo): PMNode {
  const text = heading.text || 'Untitled heading';
  const content = heading.id
    ? schema.text(text, [schema.marks.link.create({ href: `#${heading.id}`, title: `Go to ${text}` })])
    : schema.text(text);
  return schema.nodes.paragraph.create(
    { toc: true, tocLevel: heading.level, tocHref: heading.id },
    content,
  );
}

export function tocNodes(headings: HeadingInfo[]): PMNode[] {
  const title = schema.nodes.paragraph.create({ variant: 'subtitle' }, schema.text('Contents'));
  return [title, ...headings.map(tocEntry)];
}

export function insertToc(view: EditorView): boolean {
  const headings = assignHeadingIds(view);
  if (!headings.length) return false;
  const nodes = tocNodes(headingsOf(view.state.doc));
  const { $from } = view.state.selection;
  let depth = $from.depth;
  while (depth > 0 && $from.node(depth - 1).type.name !== 'doc') depth -= 1;
  const pos = depth > 0 ? $from.after(depth) : view.state.doc.content.size;
  const tr = view.state.tr.insert(pos, nodes);
  tr.setSelection(TextSelection.near(tr.doc.resolve(Math.min(tr.doc.content.size, pos + 1))));
  view.dispatch(tr.scrollIntoView());
  return true;
}

export function replaceToc(view: EditorView): boolean {
  const state = view.state;
  const ranges: { from: number; to: number }[] = [];
  state.doc.descendants((node, pos) => {
    if (node.type.name === 'paragraph' && node.attrs.toc) {
      ranges.push({ from: pos, to: pos + node.nodeSize });
    }
    return true;
  });
  if (!ranges.length) return false;
  const headings = headingsOf(state.doc);
  const nodes = headings.map(tocEntry);
  const tr = state.tr;
  for (let i = ranges.length - 1; i >= 0; i -= 1) tr.delete(ranges[i].from, ranges[i].to);
  tr.insert(ranges[0].from, nodes);
  view.dispatch(tr);
  return true;
}

export function currentTopLevelInsertPos(view: EditorView): number {
  const { $from } = view.state.selection;
  let depth = $from.depth;
  while (depth > 0 && $from.node(depth - 1).type.name !== 'doc') depth -= 1;
  return depth > 0 ? $from.after(depth) : view.state.doc.content.size;
}

/** Format painter: copy the given marks onto the next non-empty selection. */
export function applyMarks(marks: readonly import('prosemirror-model').Mark[]): Command {
  return (state, dispatch) => {
    const { from, to, empty } = state.selection;
    if (empty || !marks.length) return false;
    const tr = state.tr;
    tr.removeMark(from, to);
    for (const mark of marks) tr.addMark(from, to, mark);
    if (dispatch) dispatch(tr);
    return true;
  };
}

export function collectMarksAtSelection(state: import('prosemirror-state').EditorState) {
  const { $from, empty } = state.selection;
  if (empty) return $from.marks();
  return $from.marksAcross(state.selection.$to) ?? $from.marks();
}
