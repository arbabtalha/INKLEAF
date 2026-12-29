import { Fragment, Node as PMNode, type Mark } from 'prosemirror-model';
import { TextSelection, type EditorState, type Transaction } from 'prosemirror-state';
import type { EditorView } from 'prosemirror-view';
import { schema } from './schema';
import type { AppApi } from '../app/types';
import type { TableStyle } from './settings';
import {
  autoCapitalizeSentencesText,
  autoFormatHeadingsText,
  autoFixParagraphSpacingText,
  autoNormalizeListsText,
  cleanPastedText,
  convertCaseText,
  joinScatteredLines,
  joinAllShortLines,
  polishText,
  removeDuplicateLines,
  removeDuplicateWords,
  smartQuotesAndDashes,
  toRoman,
  type CaseMode,
} from './textTools';

export interface TextEditResult {
  tr: Transaction;
  changed: number;
}

export interface ActionResult {
  changed: boolean;
  count: number;
  message: string;
}

type TextTransform = (text: string) => string;

const TEXT_BLOCK_NAMES = new Set(['paragraph', 'heading', 'equation']);

function topLevelInsertPos(view: EditorView): number {
  const { $from } = view.state.selection;
  let depth = $from.depth;
  while (depth > 0 && $from.node(depth - 1).type.name !== 'doc') depth -= 1;
  return depth > 0 ? $from.after(depth) : view.state.doc.content.size;
}

function textBlocks(state: EditorState, selectedOnly: boolean): { node: PMNode; pos: number }[] {
  const found: { node: PMNode; pos: number }[] = [];
  const { from, to, empty } = state.selection;
  state.doc.descendants((node, pos) => {
    if (!TEXT_BLOCK_NAMES.has(node.type.name)) return true;
    if (selectedOnly && !empty) {
      const start = pos + 1;
      const end = pos + node.nodeSize - 1;
      if (end < from || start > to) return true;
    }
    const $pos = state.doc.resolve(pos);
    for (let depth = $pos.depth; depth > 0; depth -= 1) {
      if ($pos.node(depth).type.name === 'code_block') return true;
    }
    found.push({ node, pos });
    return false;
  });
  return found.sort((a, b) => b.pos - a.pos);
}

interface DiffOperation {
  kind: 'equal' | 'delete' | 'insert';
  oldStart: number;
  oldEnd: number;
  newStart: number;
  newEnd: number;
}

/** A small LCS diff keeps unchanged formatted runs intact. Large blocks use
 * a prefix/suffix edit to avoid quadratic work on paste-sized documents. */
function diffOperations(before: string[], after: string[]): DiffOperation[] {
  const operations: DiffOperation[] = [];
  const push = (kind: DiffOperation['kind'], oldStart: number, oldEnd: number, newStart: number, newEnd: number) => {
    const previous = operations[operations.length - 1];
    if (previous?.kind === kind && previous.oldEnd === oldStart && previous.newEnd === newStart) {
      previous.oldEnd = oldEnd;
      previous.newEnd = newEnd;
      return;
    }
    operations.push({ kind, oldStart, oldEnd, newStart, newEnd });
  };
  if (before.length * after.length > 250_000) {
    let prefix = 0;
    while (prefix < before.length && prefix < after.length && before[prefix] === after[prefix]) prefix += 1;
    let suffix = 0;
    while (suffix < before.length - prefix && suffix < after.length - prefix && before[before.length - 1 - suffix] === after[after.length - 1 - suffix]) suffix += 1;
    if (prefix) push('equal', 0, prefix, 0, prefix);
    if (prefix < before.length - suffix) push('delete', prefix, before.length - suffix, prefix, prefix);
    if (prefix < after.length - suffix) push('insert', prefix, prefix, prefix, after.length - suffix);
    if (suffix) push('equal', before.length - suffix, before.length, after.length - suffix, after.length);
    return operations;
  }
  const table = Array.from({ length: before.length + 1 }, () => new Uint16Array(after.length + 1));
  for (let oldIndex = before.length - 1; oldIndex >= 0; oldIndex -= 1) {
    for (let newIndex = after.length - 1; newIndex >= 0; newIndex -= 1) {
      table[oldIndex][newIndex] = before[oldIndex] === after[newIndex]
        ? table[oldIndex + 1][newIndex + 1] + 1
        : Math.max(table[oldIndex + 1][newIndex], table[oldIndex][newIndex + 1]);
    }
  }
  let oldIndex = 0;
  let newIndex = 0;
  while (oldIndex < before.length || newIndex < after.length) {
    if (oldIndex < before.length && newIndex < after.length && before[oldIndex] === after[newIndex]) {
      push('equal', oldIndex, oldIndex + 1, newIndex, newIndex + 1);
      oldIndex += 1;
      newIndex += 1;
    } else if (oldIndex < before.length && (newIndex === after.length || table[oldIndex + 1][newIndex] >= table[oldIndex][newIndex + 1])) {
      push('delete', oldIndex, oldIndex + 1, newIndex, newIndex);
      oldIndex += 1;
    } else {
      push('insert', oldIndex, oldIndex, newIndex, newIndex + 1);
      newIndex += 1;
    }
  }
  return operations;
}

function sameMarks(a: readonly Mark[], b: readonly Mark[]): boolean {
  return a.length === b.length && a.every((mark, index) => mark.eq(b[index]));
}

function appendText(parts: PMNode[], text: string, marks: readonly Mark[]): void {
  if (!text) return;
  const pieces = text.split('\n');
  pieces.forEach((piece, index) => {
    if (piece) parts.push(schema.text(piece, [...marks]));
    if (index < pieces.length - 1) parts.push(schema.nodes.hard_break.create());
  });
}

/** Replace a textblock's inline content while retaining marks on equal runs. */
function replaceBlockText(tr: Transaction, pos: number, node: PMNode, nextText: string): boolean {
  const beforeText = node.textBetween(0, node.content.size, '\n');
  if (beforeText === nextText) return false;
  const hasNonText = (() => {
    let found = false;
    node.forEach((child) => {
      if (!child.isText) found = true;
    });
    return found;
  })();
  const start = pos + 1;
  const end = pos + node.nodeSize - 1;
  if (hasNonText) {
    tr.insertText(nextText, start, end);
    return true;
  }
  const before = Array.from(beforeText);
  const after = Array.from(nextText);
  const operations = diffOperations(before, after);
  const characters: { value: string; marks: readonly Mark[] }[] = [];
  node.forEach((child) => {
    if (!child.isText) return;
    for (const value of Array.from(child.text ?? '')) characters.push({ value, marks: child.marks });
  });
  if (characters.length !== before.length) {
    tr.insertText(nextText, start, end);
    return true;
  }
  const parts: PMNode[] = [];
  for (const operation of operations) {
    if (operation.kind === 'delete') continue;
    if (operation.kind === 'equal') {
      let runStart = operation.oldStart;
      while (runStart < operation.oldEnd) {
        const marks = characters[runStart]?.marks ?? [];
        let runEnd = runStart + 1;
        while (runEnd < operation.oldEnd && sameMarks(characters[runEnd]?.marks ?? [], marks)) runEnd += 1;
        appendText(parts, characters.slice(runStart, runEnd).map((character) => character.value).join(''), marks);
        runStart = runEnd;
      }
      continue;
    }
    const inserted = after.slice(operation.newStart, operation.newEnd).join('');
    const marks = characters[operation.oldStart]?.marks ?? characters[Math.max(0, operation.oldStart - 1)]?.marks ?? characters[Math.min(operation.oldStart, characters.length - 1)]?.marks ?? [];
    appendText(parts, inserted, marks);
  }
  if (parts.length) tr.replaceWith(start, end, Fragment.fromArray(parts));
  else tr.delete(start, end);
  return true;
}

/** Apply a pure string algorithm to selected text, or to the whole document
 * when the selection is empty. Each action creates exactly one transaction. */
export function transformTextBlocks(
  view: EditorView,
  transform: TextTransform,
  selectedOnly = true,
): TextEditResult {
  const state = view.state;
  const tr = state.tr;
  const blocks = textBlocks(state, selectedOnly && !state.selection.empty);
  let changed = 0;
  for (const block of blocks) {
    const current = tr.doc.nodeAt(block.pos);
    if (!current || !TEXT_BLOCK_NAMES.has(current.type.name)) continue;
    const oldText = current.textBetween(0, current.content.size, '\n');
    let nextText = oldText;
    if (selectedOnly && !state.selection.empty) {
      const contentStart = block.pos + 1;
      const localStart = Math.max(0, Math.min(oldText.length, state.selection.from - contentStart));
      const localEnd = Math.max(localStart, Math.min(oldText.length, state.selection.to - contentStart));
      if (localStart === localEnd) continue;
      const selected = oldText.slice(localStart, localEnd);
      nextText = oldText.slice(0, localStart) + transform(selected) + oldText.slice(localEnd);
    } else nextText = transform(oldText);
    if (replaceBlockText(tr, block.pos, current, nextText)) changed += 1;
  }
  return { tr, changed };
}

export function finishTextAction(
  view: EditorView,
  ui: AppApi,
  result: TextEditResult,
  noun = 'text block',
): boolean {
  if (!result.changed || !result.tr.docChanged) {
    ui.notify('Nothing to change.', 'neutral');
    return false;
  }
  view.dispatch(result.tr.scrollIntoView());
  ui.notify(`Changed ${result.changed} ${noun}${result.changed === 1 ? '' : 's'}. Undo reverses this action.`, 'success');
  return true;
}

export function smartQuotesAction(view: EditorView, ui: AppApi): boolean {
  return finishTextAction(view, ui, transformTextBlocks(view, smartQuotesAndDashes));
}

export function convertCaseAction(view: EditorView, ui: AppApi, mode: CaseMode): boolean {
  if (view.state.selection.empty) {
    ui.notify('Select text first, then choose a case.', 'neutral');
    return false;
  }
  return finishTextAction(view, ui, transformTextBlocks(view, (text) => convertCaseText(text, mode)));
}

export function joinLinesAction(view: EditorView, ui: AppApi, shortOnly = false): boolean {
  // Merge every eligible adjacent run in one transaction. Headings, lists,
  // tables, code blocks and equations are not part of this structural edit.
  const state = view.state;
  const tr = state.tr;
  const blocks: { pos: number; node: PMNode }[] = [];
  state.doc.forEach((node, pos) => {
    if (node.type.name === 'paragraph' && node.textContent.trim()) blocks.push({ node, pos });
  });
  const eligible = (node: PMNode): boolean => {
    const text = node.textContent.trim();
    if (!text) return false;
    return !shortOnly || (text.length < 60 && !/^(?:[-*•]|\d+[.)]|[a-zA-Z][.)])\s/.test(text));
  };
  const groups: { pos: number; node: PMNode }[][] = [];
  for (let index = 0; index < blocks.length; index += 1) {
    if (!eligible(blocks[index].node)) continue;
    const group = [blocks[index]];
    while (index + 1 < blocks.length) {
      const previous = blocks[index];
      const next = blocks[index + 1];
      if (previous.pos + previous.node.nodeSize !== next.pos || !eligible(next.node)) break;
      group.push(next);
      index += 1;
    }
    if (group.length > 1) groups.push(group);
  }
  for (const group of groups.reverse()) {
    const first = group[0];
    const last = group[group.length - 1];
    const inline: PMNode[] = [];
    first.node.forEach((child) => inline.push(child));
    for (let index = 1; index < group.length; index += 1) {
      inline.push(schema.text(' '));
      group[index].node.forEach((child) => inline.push(child));
    }
    tr.replaceWith(first.pos, last.pos + last.node.nodeSize, schema.nodes.paragraph.create(first.node.attrs, Fragment.fromArray(inline)));
  }
  const changed = groups.length;
  if (!changed) ui.notify(shortOnly ? 'No adjacent short paragraphs to join.' : 'Nothing to change.', 'neutral');
  else finishStructuralAction(view, ui, tr, changed, 'paragraph groups joined');
  return changed > 0;
}

export function removeDuplicateLinesAction(view: EditorView, ui: AppApi): boolean {
  const state = view.state;
  const seen = new Set<string>();
  const positions: number[] = [];
  state.doc.forEach((node, pos) => {
    if (node.type.name !== 'paragraph') return;
    const key = node.textContent.trim().toLowerCase();
    if (!key) return;
    if (seen.has(key)) positions.push(pos);
    else seen.add(key);
  });
  if (!positions.length) {
    ui.notify('Nothing to change — no duplicate paragraphs found.', 'neutral');
    return false;
  }
  const tr = state.tr;
  for (const pos of positions.sort((a, b) => b - a)) {
    const node = tr.doc.nodeAt(pos);
    if (node) tr.delete(pos, pos + node.nodeSize);
  }
  view.dispatch(tr.scrollIntoView());
  ui.notify(`Removed ${positions.length} duplicate paragraph${positions.length === 1 ? '' : 's'}.`, 'success');
  return true;
}

export function removeDuplicateWordsAction(view: EditorView, ui: AppApi): boolean {
  let total = 0;
  const result = transformTextBlocks(view, (text) => {
    const lines = text.split('\n').map((line) => {
      const seen = new Set<string>();
      return line.split(' ').filter((word) => {
        const key = word.toLowerCase().replace(/[^a-z0-9]/g, '');
        if (!key) return true;
        if (seen.has(key)) {
          total += 1;
          return false;
        }
        seen.add(key);
        return true;
      }).join(' ');
    });
    return lines.join('\n');
  }, false);
  if (!result.changed) ui.notify('Nothing to change — no duplicate words found.', 'neutral');
  else {
    view.dispatch(result.tr.scrollIntoView());
    ui.notify(`Removed ${total} duplicate word${total === 1 ? '' : 's'}.`, 'success');
  }
  return result.changed > 0;
}

export function polishAction(view: EditorView, ui: AppApi): boolean {
  let changes: string[] = [];
  const result = transformTextBlocks(view, (text) => {
    const polished = polishText(text);
    changes = polished.changes;
    return polished.text;
  }, false);
  if (!result.changed) {
    ui.notify('Document already polished — nothing to change.', 'neutral');
    return false;
  }
  view.dispatch(result.tr.scrollIntoView());
  ui.notify(`Polish complete: ${changes.join(', ') || 'text cleaned'}.`, 'success');
  return true;
}

export function autoCapitalizeAction(view: EditorView, ui: AppApi): boolean {
  let count = 0;
  const result = transformTextBlocks(view, (text) => {
    const converted = autoCapitalizeSentencesText(text);
    count = converted.count;
    return converted.text;
  }, false);
  if (!result.changed) ui.notify('All English sentence starts are already capitalised.', 'neutral');
  else {
    view.dispatch(result.tr.scrollIntoView());
    ui.notify(`Capitalised ${count} English sentence start${count === 1 ? '' : 's'}.`, 'success');
  }
  return result.changed > 0;
}

export function normalizeListsAction(view: EditorView, ui: AppApi, symbol = '•'): boolean {
  // Consecutive typed list lines become one native list, not one list per
  // paragraph. Numeric and alphabetic markers retain their list type.
  const state = view.state;
  const tr = state.tr;
  const paragraphs: { pos: number; node: PMNode; marker: string; text: string }[] = [];
  state.doc.forEach((node, pos) => {
    if (node.type.name !== 'paragraph') return;
    const match = node.textContent.match(/^(\s*)([-*•]|\d+[.)]|[a-zA-Z][.)])\s+(.*)$/);
    if (match) paragraphs.push({ pos, node, marker: match[2], text: match[3] });
  });
  const groups: typeof paragraphs[] = [];
  for (let index = 0; index < paragraphs.length; index += 1) {
    const group = [paragraphs[index]];
    while (index + 1 < paragraphs.length) {
      const previous = paragraphs[index];
      const next = paragraphs[index + 1];
      const ordered = /^\d/.test(previous.marker) || /^[a-zA-Z]/.test(previous.marker);
      const nextOrdered = /^\d/.test(next.marker) || /^[a-zA-Z]/.test(next.marker);
      if (previous.pos + previous.node.nodeSize !== next.pos || ordered !== nextOrdered) break;
      group.push(next);
      index += 1;
    }
    groups.push(group);
  }
  let count = 0;
  for (const group of groups.reverse()) {
    const first = group[0];
    const ordered = /^\d/.test(first.marker) || /^[a-zA-Z]/.test(first.marker);
    const items = group.map((entry) => schema.nodes.list_item.create(null, schema.nodes.paragraph.create(null, schema.text(entry.text))));
    const list = ordered
      ? schema.nodes.ordered_list.create({ order: /^\d/.test(first.marker) ? Number.parseInt(first.marker, 10) || 1 : 1, tight: false }, items)
      : schema.nodes.bullet_list.create({ bullet: symbol, tight: false }, items);
    tr.replaceWith(first.pos, group[group.length - 1].pos + group[group.length - 1].node.nodeSize, list);
    count += group.length;
  }
  if (!count) {
    const result = transformTextBlocks(view, (text) => autoNormalizeListsText(text, symbol).text, false);
    return finishTextAction(view, ui, result, 'list line');
  }
  view.dispatch(tr.scrollIntoView());
  ui.notify(`Converted ${count} typed list line${count === 1 ? '' : 's'} into ${groups.length} real list${groups.length === 1 ? '' : 's'}.`, 'success');
  return true;
}

export function paragraphSpacingAction(view: EditorView, ui: AppApi): boolean {
  const result = transformTextBlocks(view, (text) => autoFixParagraphSpacingText(text).text, false);
  if (!result.changed) {
    // ProseMirror already represents paragraph spacing structurally. Apply a
    // consistent spacing attribute as a real, undoable document change.
    const state = view.state;
    const tr = state.tr;
    let changed = 0;
    state.doc.descendants((node, pos) => {
      if (node.type.name !== 'paragraph' && node.type.name !== 'heading') return;
      if (node.attrs.spaceAfter === 6) return;
      tr.setNodeMarkup(pos, undefined, { ...node.attrs, spaceAfter: 6 });
      changed += 1;
    });
    if (!changed) ui.notify('Paragraph spacing is already consistent.', 'neutral');
    else {
      view.dispatch(tr.scrollIntoView());
      ui.notify(`Normalized spacing on ${changed} block${changed === 1 ? '' : 's'}.`, 'success');
    }
    return changed > 0;
  }
  return finishTextAction(view, ui, result, 'block');
}

export function autoFormatHeadingsAction(view: EditorView, ui: AppApi): boolean {
  const state = view.state;
  const tr = state.tr;
  let count = 0;
  const candidates: { pos: number; node: PMNode; level: number }[] = [];
  state.doc.forEach((node, pos) => {
    if (node.type.name !== 'paragraph') return;
    const text = node.textContent.trim();
    const chapter = /^(chapter|unit|lesson|topic|باب|سبق)\s+\d+/i.test(text);
    const section = /^(section|part|حصہ)\s+\d+/i.test(text);
    const allCaps = /^[A-Z0-9 ,.'\-:&]{4,60}$/.test(text) && /[A-Z]/.test(text) && text === text.toUpperCase();
    if (chapter) candidates.push({ pos, node, level: 1 });
    else if (section || allCaps) candidates.push({ pos, node, level: 2 });
  });
  for (const candidate of candidates.reverse()) {
    tr.setNodeMarkup(candidate.pos, schema.nodes.heading, { ...candidate.node.attrs, level: candidate.level });
    count += 1;
  }
  if (!count) ui.notify('No obvious heading-style lines found.', 'neutral');
  else {
    view.dispatch(tr.scrollIntoView());
    ui.notify(`Converted ${count} line${count === 1 ? '' : 's'} to headings.`, 'success');
  }
  return count > 0;
}

export function fixHeadingHierarchyAction(view: EditorView, ui: AppApi): boolean {
  const state = view.state;
  const tr = state.tr;
  let lastLevel = 0;
  let fixed = 0;
  const headings: { pos: number; node: PMNode }[] = [];
  state.doc.forEach((node, pos) => {
    if (node.type.name === 'heading') headings.push({ node, pos });
  });
  for (const heading of headings) {
    let level = Number(heading.node.attrs.level) || 1;
    if (level > lastLevel + 1) {
      level = lastLevel + 1;
      fixed += 1;
    }
    lastLevel = level;
    if (level !== heading.node.attrs.level) tr.setNodeMarkup(heading.pos, undefined, { ...heading.node.attrs, level });
  }
  if (!fixed) ui.notify('Heading hierarchy is already correct.', 'neutral');
  else {
    view.dispatch(tr.scrollIntoView());
    ui.notify(`Fixed ${fixed} skipped heading level${fixed === 1 ? '' : 's'}.`, 'success');
  }
  return fixed > 0;
}

export function keywordHeadingsAction(view: EditorView, ui: AppApi, h1: string, h2: string, h3: string): boolean {
  const groups = [h1, h2, h3].map((raw) => raw.split(',').map((word) => word.trim()).filter(Boolean));
  if (!groups.some((group) => group.length)) {
    ui.notify('Enter at least one keyword.', 'neutral');
    return false;
  }
  const expressions = groups.map((words) => words.length ? new RegExp(`^(${[...words].sort((a, b) => b.length - a.length).join('|')})\\b`, 'i') : null);
  const state = view.state;
  const tr = state.tr;
  let count = 0;
  const paragraphs: { pos: number; node: PMNode }[] = [];
  state.doc.forEach((node, pos) => {
    if (node.type.name === 'paragraph' || node.type.name === 'heading') paragraphs.push({ node, pos });
  });
  for (const { node, pos } of paragraphs.reverse()) {
    const text = node.textContent.trim();
    const level = expressions.findIndex((expression) => expression?.test(text));
    if (level < 0) continue;
    tr.setNodeMarkup(pos, schema.nodes.heading, { ...node.attrs, level: level + 1 });
    count += 1;
  }
  if (!count) ui.notify('No lines matched your keywords.', 'neutral');
  else {
    view.dispatch(tr.scrollIntoView());
    ui.notify(`Converted ${count} line${count === 1 ? '' : 's'} using your keywords.`, 'success');
  }
  return count > 0;
}

export function masterAutoFormatAction(view: EditorView, ui: AppApi): boolean {
  // Compose the same algorithms in one transaction. The individual commands
  // remain available for precise, separate edits.
  const state = view.state;
  const tr = state.tr;
  let changed = 0;
  const paragraphs: { pos: number; node: PMNode }[] = [];
  state.doc.forEach((node, pos) => {
    if (node.type.name === 'paragraph') paragraphs.push({ node, pos });
  });
  for (const { node, pos } of paragraphs.reverse()) {
    const oldText = node.textContent;
    const polished = polishText(oldText);
    const capitalized = autoCapitalizeSentencesText(polished.text);
    const spaced = autoFixParagraphSpacingText(capitalized.text);
    if (spaced.text !== oldText) {
      replaceBlockText(tr, pos, node, spaced.text);
      changed += 1;
    }
  }
  if (!changed) ui.notify('Document already well-structured — nothing to change.', 'neutral');
  else {
    view.dispatch(tr.scrollIntoView());
    ui.notify(`Master auto-format changed ${changed} block${changed === 1 ? '' : 's'} in one undo step.`, 'success');
  }
  return changed > 0;
}

export function megaFormatAction(view: EditorView, ui: AppApi): boolean {
  // Plan against the original positions, then apply text and node-attribute
  // changes in one transaction. Calling the individual actions here would
  // create several history entries and invalidate later positions.
  const state = view.state;
  const tr = state.tr;
  const blocks: { pos: number; node: PMNode }[] = [];
  state.doc.forEach((node, pos) => {
    if (node.type.name === 'paragraph' || node.type.name === 'heading') blocks.push({ node, pos });
  });
  let lastLevel = 0;
  const plans = blocks.map(({ node, pos }) => {
    const originalLevel = node.type.name === 'heading' ? Math.max(1, Number(node.attrs.level) || 1) : 0;
    const text = node.textContent.trim();
    const chapter = node.type.name === 'paragraph' && /^(chapter|unit|lesson|topic|باب|سبق)\s+\d+/i.test(text);
    const section = node.type.name === 'paragraph' && /^(section|part|حصہ)\s+\d+/i.test(text);
    const standalone = node.type.name === 'paragraph' && /^[A-Z0-9 ,.'\-:&]{4,70}$/.test(text) && /[A-Z]/.test(text) && text === text.toUpperCase() && !/[.?!,;]$/.test(text);
    let level = originalLevel || (chapter ? 1 : section || standalone ? 2 : 0);
    if (level && level > lastLevel + 1) level = lastLevel + 1;
    if (level) lastLevel = level;
    return { pos, node, level, convert: node.type.name === 'paragraph' && level > 0 };
  });
  let changed = 0;
  for (const plan of [...plans].reverse()) {
    const { pos, node, level, convert } = plan;
    const polished = polishText(node.textContent);
    const capitalized = autoCapitalizeSentencesText(polished.text);
    const spaced = autoFixParagraphSpacingText(capitalized.text);
    if (replaceBlockText(tr, pos, node, spaced.text)) changed += 1;
    const current = tr.doc.nodeAt(pos);
    if (!current) continue;
    const attrs = { ...current.attrs, level: level || undefined, spaceAfter: 6 };
    if (convert) {
      tr.setNodeMarkup(pos, schema.nodes.heading, attrs);
      changed += 1;
    } else if (node.type.name === 'heading' && (Number(current.attrs.level) !== level || current.attrs.spaceAfter !== 6)) {
      tr.setNodeMarkup(pos, undefined, attrs);
      changed += 1;
    } else if (node.type.name === 'paragraph' && current.attrs.spaceAfter !== 6) {
      tr.setNodeMarkup(pos, undefined, attrs);
      changed += 1;
    }
  }
  if (!changed || !tr.docChanged) {
    ui.notify('Mega Format found nothing to change.', 'neutral');
    return false;
  }
  view.dispatch(tr.scrollIntoView());
  ui.notify(`Mega Format changed ${changed} block${changed === 1 ? '' : 's'} in one undo step.`, 'success');
  return true;
}

export function setHeadingNumbering(view: EditorView, ui: AppApi, enabled: boolean): boolean {
  const state = view.state;
  const tr = state.tr;
  const counters = [0, 0, 0, 0, 0, 0];
  let changed = 0;
  state.doc.forEach((node, pos) => {
    if (node.type.name !== 'heading') return;
    const level = Math.min(6, Math.max(1, Number(node.attrs.level) || 1));
    counters[level - 1] += 1;
    for (let index = level; index < counters.length; index += 1) counters[index] = 0;
    const label = enabled ? `${counters.slice(0, level).filter(Boolean).join('.')}.` : null;
    if ((node.attrs.numberLabel ?? null) !== label) {
      tr.setNodeMarkup(pos, undefined, { ...node.attrs, numberLabel: label });
      changed += 1;
    }
  });
  ui.updateMeta({ headingNumbering: enabled });
  if (!changed) ui.notify(enabled ? 'Heading numbering is already on.' : 'Heading numbering is already off.', 'neutral');
  else {
    view.dispatch(tr.scrollIntoView());
    ui.notify(`${enabled ? 'Enabled' : 'Removed'} numbering on ${changed} heading${changed === 1 ? '' : 's'}.`, 'success');
  }
  return changed > 0;
}

export function setParagraphNumbers(view: EditorView, ui: AppApi, enabled: boolean, style: 'numeric' | 'roman' | 'alpha' = 'numeric'): boolean {
  const state = view.state;
  const tr = state.tr;
  const blocks: { pos: number; node: PMNode }[] = [];
  state.doc.descendants((node, pos) => {
    if (node.type.name !== 'paragraph') return;
    const $pos = state.doc.resolve(pos);
    for (let depth = $pos.depth; depth > 0; depth -= 1) {
      if (['bullet_list', 'ordered_list', 'table', 'code_block'].includes($pos.node(depth).type.name)) return;
    }
    blocks.push({ node, pos });
  });
  let counter = 0;
  let changed = 0;
  for (const block of blocks) {
    const current = tr.doc.nodeAt(block.pos);
    if (!current || current.type.name !== 'paragraph') continue;
    let label: string | null = null;
    if (enabled && current.textContent.trim()) {
      counter += 1;
      if (style === 'roman') label = `(${toRoman(counter).toUpperCase()})`;
      else if (style === 'alpha') label = `(${String.fromCharCode(65 + ((counter - 1) % 26))})`;
      else label = `(${counter})`;
    }
    if ((current.attrs.numberLabel ?? null) !== label) {
      tr.setNodeMarkup(block.pos, undefined, { ...current.attrs, numberLabel: label });
      changed += 1;
    }
  }
  if (!changed) ui.notify(enabled ? 'No paragraphs need numbering.' : 'Paragraph numbers are already off.', 'neutral');
  else {
    view.dispatch(tr.scrollIntoView());
    ui.notify(`${enabled ? 'Added' : 'Removed'} numbering on ${changed} paragraph${changed === 1 ? '' : 's'}.`, 'success');
  }
  return changed > 0;
}

export function toggleFirstLineIndent(view: EditorView, ui: AppApi): boolean {
  const enabled = !ui.getMeta().firstLineIndent;
  const state = view.state;
  const tr = state.tr;
  let changed = 0;
  state.doc.descendants((node, pos) => {
    if (node.type.name !== 'paragraph') return;
    tr.setNodeMarkup(pos, undefined, { ...node.attrs, firstLineIndent: enabled });
    changed += 1;
  });
  ui.updateMeta({ firstLineIndent: enabled });
  if (changed) view.dispatch(tr.scrollIntoView());
  ui.notify(`${enabled ? 'Enabled' : 'Removed'} first-line indent on ${changed} paragraph${changed === 1 ? '' : 's'}.`, 'success');
  return changed > 0;
}

export function toggleDropCap(view: EditorView, ui: AppApi): boolean {
  const enabled = !ui.getMeta().dropCap;
  const state = view.state;
  const tr = state.tr;
  let changed = 0;
  state.doc.descendants((node, pos) => {
    if (node.type.name !== 'paragraph' || !node.textContent.trim()) return;
    tr.setNodeMarkup(pos, undefined, { ...node.attrs, dropCap: enabled });
    changed += 1;
  });
  ui.updateMeta({ dropCap: enabled });
  if (changed) view.dispatch(tr.scrollIntoView());
  ui.notify(`${enabled ? 'Applied' : 'Removed'} drop cap on ${changed} paragraph${changed === 1 ? '' : 's'}.`, 'success');
  return changed > 0;
}

export function applyBeautifulBullets(view: EditorView, ui: AppApi, symbol: string): boolean {
  const state = view.state;
  const tr = state.tr;
  let changed = 0;
  state.doc.descendants((node, pos) => {
    if (node.type.name !== 'bullet_list') return;
    tr.setNodeMarkup(pos, undefined, { ...node.attrs, bullet: symbol || null });
    changed += 1;
  });
  ui.updateMeta({ bulletSymbol: symbol || '•' });
  if (changed) view.dispatch(tr.scrollIntoView());
  ui.notify(changed ? `Applied “${symbol || '•'}” to ${changed} list${changed === 1 ? '' : 's'}.` : 'No bulleted lists to change.', 'success');
  return changed > 0;
}

export function insertTextParagraphs(view: EditorView, ui: AppApi, raw: string): boolean {
  const cleaned = cleanPastedText(raw);
  if (!cleaned) {
    ui.notify('Paste text first.', 'neutral');
    return false;
  }
  const nodes = cleaned.split('\n').map((line) => schema.nodes.paragraph.create(null, line ? schema.text(line) : undefined));
  insertBlockNodes(view, nodes);
  ui.notify(`Cleaned and inserted ${nodes.length} paragraph${nodes.length === 1 ? '' : 's'}.`, 'success');
  return true;
}

export function insertBlockNodes(view: EditorView, nodes: readonly PMNode[]): boolean {
  if (!nodes.length) return false;
  const pos = topLevelInsertPos(view);
  const tr = view.state.tr.insert(pos, Fragment.fromArray([...nodes]));
  const last = nodes[nodes.length - 1];
  if (last.type.name !== 'paragraph' && last.type.name !== 'heading') tr.insert(pos + nodes.reduce((sum, node) => sum + node.nodeSize, 0), schema.nodes.paragraph.create());
  const selectionPos = Math.min(tr.doc.content.size - 1, pos + 1);
  tr.setSelection(TextSelection.near(tr.doc.resolve(selectionPos)));
  view.dispatch(tr.scrollIntoView());
  return true;
}

export function createTableNode(rows: readonly (readonly unknown[])[], header = true, style: TableStyle = 'default'): PMNode {
  const normalized = rows.length ? rows : [['']];
  const columns = Math.max(1, ...normalized.map((row) => row.length));
  const tableRows = normalized.map((row, rowIndex) => {
    const cells = Array.from({ length: columns }, (_unused, columnIndex) => {
      const value = row[columnIndex] == null ? '' : String(row[columnIndex]);
      const cellType = header && rowIndex === 0 ? schema.nodes.table_header : schema.nodes.table_cell;
      return cellType.create(null, schema.nodes.paragraph.create(null, value ? schema.text(value) : undefined));
    });
    return schema.nodes.table_row.create(null, cells);
  });
  return schema.nodes.table.create({ style }, tableRows);
}

export function insertTableData(view: EditorView, ui: AppApi, rows: readonly (readonly unknown[])[], header = true, style: TableStyle = 'default'): boolean {
  if (!rows.length || !rows.some((row) => row.some((cell) => String(cell ?? '').trim()))) {
    ui.notify('There is no table data to insert.', 'neutral');
    return false;
  }
  insertBlockNodes(view, [createTableNode(rows, header, style), schema.nodes.paragraph.create()]);
  ui.notify(`Inserted a ${rows.length} × ${Math.max(...rows.map((row) => row.length))} table${header ? ' with a header row' : ''}.`, 'success');
  return true;
}

export function createCalloutNode(text: string, variant = 'info'): PMNode {
  const labels: Record<string, string> = { info: 'Information', warning: 'Warning', tip: 'Tip', note: 'Note', important: 'Important', urdu: 'نوٹ' };
  const label = labels[variant] ?? labels.info;
  const content = schema.nodes.paragraph.create(null, [
    schema.text(`${label}: `, [schema.marks.strong.create()]),
    schema.text(text),
  ]);
  return schema.nodes.callout.create({ variant }, content);
}

export function insertCallout(view: EditorView, ui: AppApi, text: string, variant = 'info'): boolean {
  if (!text.trim()) {
    ui.notify('Enter callout text first.', 'neutral');
    return false;
  }
  insertBlockNodes(view, [createCalloutNode(text.trim(), variant), schema.nodes.paragraph.create()]);
  ui.notify(`Inserted a ${variant} callout.`, 'success');
  return true;
}

export function insertPullQuote(view: EditorView, ui: AppApi): boolean {
  const { from, to, empty } = view.state.selection;
  const selected = empty ? '' : view.state.doc.textBetween(from, to, ' ');
  if (!selected.trim()) {
    ui.notify('Select a line of text first.', 'neutral');
    return false;
  }
  const paragraph = schema.nodes.paragraph.create({ variant: 'pullquote', align: 'center' }, schema.text(selected.trim().replace(/\n/g, ' ')));
  insertBlockNodes(view, [paragraph, schema.nodes.paragraph.create()]);
  ui.notify('Pull quote inserted.', 'success');
  return true;
}

export function insertEquation(view: EditorView, ui: AppApi, text: string): boolean {
  if (!text.trim()) {
    ui.notify('Enter an equation first.', 'neutral');
    return false;
  }
  let number = 1;
  view.state.doc.descendants((node) => {
    if (node.type.name === 'equation') number += 1;
  });
  const equation = schema.nodes.equation.create({ number }, text.trim() ? schema.text(text.trim()) : undefined);
  insertBlockNodes(view, [equation, schema.nodes.paragraph.create()]);
  ui.notify(`Equation inserted as equation ${number}.`, 'success');
  return true;
}

export function renumberEquations(view: EditorView, ui: AppApi): boolean {
  const state = view.state;
  const tr = state.tr;
  const equations: { pos: number; node: PMNode }[] = [];
  state.doc.descendants((node, pos) => {
    if (node.type.name === 'equation') equations.push({ node, pos });
  });
  let changed = 0;
  equations.forEach((equation, index) => {
    const number = index + 1;
    if (equation.node.attrs.number !== number) {
      tr.setNodeMarkup(equation.pos, undefined, { ...equation.node.attrs, number });
      changed += 1;
    }
  });
  if (changed) view.dispatch(tr.scrollIntoView());
  ui.notify(changed ? `Renumbered ${changed} equation${changed === 1 ? '' : 's'}.` : 'Equation numbering is already sequential.', 'neutral');
  return changed > 0;
}

export function insertDivider(view: EditorView, ui: AppApi, style: string, character: string): boolean {
  const rule = schema.nodes.horizontal_rule.create({ style, character });
  insertBlockNodes(view, [rule, schema.nodes.paragraph.create()]);
  ui.notify(`Inserted the ${style} divider.`, 'success');
  return true;
}

export function applyTableStyle(view: EditorView, ui: AppApi, style: TableStyle): boolean {
  const allowed: readonly TableStyle[] = ['default', 'colorful', 'striped', 'minimal', 'thick', 'mcq'];
  if (!allowed.includes(style)) {
    ui.notify('Choose a valid table style.', 'neutral');
    return false;
  }
  const state = view.state;
  const tr = state.tr;
  let changed = 0;
  state.doc.descendants((node, pos) => {
    if (node.type.name !== 'table') return;
    tr.setNodeMarkup(pos, undefined, { ...node.attrs, style });
    changed += 1;
  });
  ui.updateMeta({ tableStyle: style });
  if (changed) view.dispatch(tr.scrollIntoView());
  ui.notify(changed
    ? `Applied ${style} style to ${changed} table${changed === 1 ? '' : 's'}.`
    : `Table style set to ${style}; it will be used when you insert a table.`, changed ? 'success' : 'info');
  return true;
}

export function insertBookmark(view: EditorView, ui: AppApi, label: string, id?: string): boolean {
  const clean = label.trim();
  if (!clean) {
    ui.notify('Enter a bookmark label.', 'neutral');
    return false;
  }
  const base = (id || clean.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '') || 'bookmark').slice(0, 80);
  let unique = base;
  let suffix = 2;
  const ids = new Set<string>();
  view.state.doc.descendants((node) => {
    if (node.type.name === 'bookmark' && node.attrs.id) ids.add(String(node.attrs.id));
    if (node.type.name === 'heading' && node.attrs.bookmark) ids.add(String(node.attrs.bookmark));
  });
  while (ids.has(unique)) unique = `${base}-${suffix++}`;
  const anchor = schema.nodes.bookmark.create({ id: unique, label: clean });
  const tr = view.state.tr.replaceSelectionWith(anchor);
  view.dispatch(tr.scrollIntoView());
  ui.notify(`Bookmark “${clean}” inserted. Use Link → #${unique} to link to it.`, 'success');
  return true;
}

export function reorderSections(view: EditorView, ui: AppApi, order: readonly number[]): boolean {
  const state = view.state;
  const entries: { node: PMNode; start: number }[] = [];
  let offset = 0;
  state.doc.forEach((node) => {
    entries.push({ node, start: offset });
    offset += node.nodeSize;
  });
  const firstHeading = entries.findIndex(({ node }) => node.type.name === 'heading' && Number(node.attrs.level) === 1);
  if (firstHeading < 0) {
    ui.notify('Need at least two top-level Heading 1 sections to reorder.', 'neutral');
    return false;
  }
  const preamble = entries.slice(0, firstHeading).filter(({ node }) => node.type.name !== 'comment_state').map(({ node }) => node);
  const comments = entries.filter(({ node }) => node.type.name === 'comment_state').map(({ node }) => node);
  const sectionEntries = entries.slice(firstHeading).filter(({ node }) => node.type.name !== 'comment_state');
  const groups: { title: string; nodes: PMNode[] }[] = [];
  for (const entry of sectionEntries) {
    if (entry.node.type.name === 'heading' && Number(entry.node.attrs.level) === 1) groups.push({ title: entry.node.textContent, nodes: [entry.node] });
    else if (groups.length) groups[groups.length - 1].nodes.push(entry.node);
  }
  if (groups.length < 2 || order.length !== groups.length || new Set(order).size !== groups.length || order.some((index) => index < 0 || index >= groups.length)) {
    ui.notify('Need at least two top-level Heading 1 sections in a valid order.', 'neutral');
    return false;
  }
  const reordered = order.flatMap((index) => groups[index].nodes);
  const tr = state.tr.replaceWith(0, state.doc.content.size, Fragment.fromArray([...preamble, ...reordered, ...comments]));
  view.dispatch(tr.scrollIntoView());
  ui.notify(`Reordered ${groups.length} sections in one undo step.`, 'success');
  return true;
}

export function sectionGroups(view: EditorView): { title: string; index: number }[] {
  const groups: { title: string; index: number }[] = [];
  let index = 0;
  view.state.doc.forEach((node) => {
    if (node.type.name === 'heading' && Number(node.attrs.level) === 1) {
      groups.push({ title: node.textContent || `Section ${index + 1}`, index });
      index += 1;
    }
  });
  return groups;
}

export function finishStructuralAction(view: EditorView, ui: AppApi, tr: Transaction, count: number, message: string): boolean {
  if (!count || !tr.docChanged) {
    ui.notify('Nothing to change.', 'neutral');
    return false;
  }
  view.dispatch(tr.scrollIntoView());
  ui.notify(`${message}${count ? ` (${count})` : ''}.`, 'success');
  return true;
}

// Keep these imports/functions part of the public tool surface for dialogs and
// tests; they deliberately use the same algorithms as the ribbon commands.
export const textToolAlgorithms = {
  smartQuotesAndDashes,
  convertCaseText,
  joinScatteredLines,
  joinAllShortLines,
  removeDuplicateLines,
  removeDuplicateWords,
  autoFormatHeadingsText,
  autoCapitalizeSentencesText,
  autoNormalizeListsText,
  autoFixParagraphSpacingText,
};
