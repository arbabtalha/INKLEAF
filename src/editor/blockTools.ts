import { Fragment, Node as PMNode } from 'prosemirror-model';
import type { EditorView } from 'prosemirror-view';
import { schema } from './schema';
import type { AppApi } from '../app/types';
import {
  createTableNode,
  insertBlockNodes,
  insertCallout,
  insertDivider,
  insertEquation,
  insertPullQuote,
} from './documentTools';
import { generateFillBlanks, normalizeGrid, parsePastedMCQs, parseSheetDelimited, type Mcq } from './textTools';
import type { CoverStyle } from './settings';

export interface CoverData {
  title: string;
  subtitle: string;
  author: string;
  institution: string;
  year: string;
  style: CoverStyle;
}

const coverParagraph = (text: string, attrs: Record<string, unknown> = {}): PMNode =>
  schema.nodes.paragraph.create({ align: 'center', ...attrs }, text ? schema.text(text) : undefined);

/** A cover is ordinary paragraphs and page breaks, not a hidden markup format. */
export function coverNodes(data: CoverData): PMNode[] {
  const style = data.style;
  const nodes: PMNode[] = [schema.nodes.page_break.create()];
  if (data.institution.trim()) nodes.push(coverParagraph(data.institution.trim(), { coverStyle: style, spaceBefore: 36, spaceAfter: 18 }));
  nodes.push(coverParagraph(data.title.trim() || 'Document Title', { coverStyle: style, variant: 'title', spaceBefore: 24, spaceAfter: 12 }));
  if (data.subtitle.trim()) nodes.push(coverParagraph(data.subtitle.trim(), { coverStyle: style, variant: 'subtitle', spaceAfter: 24 }));
  nodes.push(schema.nodes.horizontal_rule.create({ style: 'cover', character: '' }));
  if (data.author.trim()) nodes.push(coverParagraph(data.author.trim(), { coverStyle: style, spaceBefore: 18 }));
  if (data.year.trim()) nodes.push(coverParagraph(data.year.trim(), { coverStyle: style }));
  nodes.push(schema.nodes.page_break.create(), schema.nodes.paragraph.create());
  return nodes;
}

export function insertCover(view: EditorView, ui: AppApi, data: CoverData): boolean {
  if (!data.title.trim() && !data.subtitle.trim() && !data.author.trim() && !data.institution.trim()) {
    ui.notify('Enter a title or another cover detail first.', 'neutral');
    return false;
  }
  insertBlockNodes(view, coverNodes(data));
  ui.notify(`Inserted a ${data.style} cover page with page breaks.`, 'success');
  return true;
}

export function autoCoverData(view: EditorView): CoverData | null {
  let title = '';
  let subtitle = '';
  view.state.doc.forEach((node) => {
    if (title || node.type.name !== 'heading' || Number(node.attrs.level) !== 1) return;
    title = node.textContent.trim();
  });
  if (!title) return null;
  const headings: { level: number; text: string }[] = [];
  view.state.doc.forEach((node) => {
    if (node.type.name === 'heading') headings.push({ level: Number(node.attrs.level) || 1, text: node.textContent.trim() });
  });
  const first = headings.findIndex((heading) => heading.level === 1 && heading.text === title);
  const next = headings[first + 1];
  if (next && next.level === 2) subtitle = next.text;
  return { title, subtitle, author: '', institution: '', year: new Date().getFullYear().toString(), style: 'classic' };
}

export function insertAutoCover(view: EditorView, ui: AppApi): boolean {
  const data = autoCoverData(view);
  if (!data) {
    ui.notify('Add a top-level Heading 1 first; the cover is generated from it.', 'neutral');
    return false;
  }
  return insertCover(view, ui, data);
}

export function typedListToTable(view: EditorView, ui: AppApi, rows: number, cols: number): boolean {
  const safeRows = Math.max(1, Math.min(30, Math.floor(rows) || 3));
  const safeCols = Math.max(1, Math.min(10, Math.floor(cols) || 3));
  const data = [Array.from({ length: safeCols }, (_unused, index) => `Heading ${index + 1}`)];
  for (let row = 0; row < safeRows; row += 1) {
    data.push(Array.from({ length: safeCols }, (_unused, col) => `Row${row + 1} Col${col + 1}`));
  }
  insertBlockNodes(view, [createTableNode(data, true), schema.nodes.paragraph.create()]);
  ui.notify(`Inserted a ${safeCols} × ${safeRows} text table.`, 'success');
  return true;
}

export function csvToTable(view: EditorView, ui: AppApi, raw: string): boolean {
  // Kept here as a small wrapper so callers use the same robust delimiter parser
  // as the sheet editor.
  const rows = normalizeGrid(parseSheetDelimited(raw, ','));
  if (!rows.length || !rows.some((row) => row.some((cell) => cell.trim()))) {
    ui.notify('There is no CSV data to import.', 'neutral');
    return false;
  }
  insertBlockNodes(view, [createTableNode(rows, true), schema.nodes.paragraph.create()]);
  ui.notify(`Imported CSV as a table with ${rows.length} row${rows.length === 1 ? '' : 's'}.`, 'success');
  return true;
}

export function mcqRows(questions: readonly Mcq[]): string[][] {
  const rows: string[][] = [];
  for (let index = 0; index < questions.length; index += 2) {
    const left = questions[index];
    const right = questions[index + 1];
    const cell = (question: Mcq | undefined, number: number) => question
      ? `Q${number}. ${question.question}\n(A) ${question.a || '____'}  (B) ${question.b || '____'}\n(C) ${question.c || '____'}  (D) ${question.d || '____'}`
      : '';
    rows.push([cell(left, index + 1), cell(right, index + 2)]);
  }
  return rows;
}

export function insertMcqTable(view: EditorView, ui: AppApi, raw: string): boolean {
  const questions = parsePastedMCQs(raw);
  if (!questions.length) {
    ui.notify('No MCQs detected. Use Q1. and (A) … (D) … lines.', 'neutral');
    return false;
  }
  const rows = mcqRows(questions);
  insertBlockNodes(view, [createTableNode(rows, false, 'mcq'), schema.nodes.paragraph.create()]);
  ui.notify(`Inserted ${questions.length} MCQ${questions.length === 1 ? '' : 's'} in a borderless two-column table.`, 'success');
  return true;
}

export function insertFillBlankText(view: EditorView, ui: AppApi, raw: string, mode: 'auto' | 'marked'): boolean {
  const result = generateFillBlanks(raw.trim(), mode);
  if (!result.trim()) {
    ui.notify('Paste a paragraph first.', 'neutral');
    return false;
  }
  insertBlockNodes(view, [schema.nodes.paragraph.create(null, schema.text(result)), schema.nodes.paragraph.create()]);
  ui.notify(`Inserted fill-in-the-blanks text (${mode} mode).`, 'success');
  return true;
}

export interface QuestionBankItem {
  id: number;
  type: 'mcq' | 'short' | 'long';
  text: string;
}

export function questionBankText(item: QuestionBankItem): string {
  if (item.type === 'mcq') return `Q. ${item.text}\n(A) ________  (B) ________  (C) ________  (D) ________`;
  return `Q. ${item.text}\n\n${item.type === 'long' ? '\n\n\n' : '\n'}`;
}

export function insertQuestion(view: EditorView, ui: AppApi, item: QuestionBankItem): boolean {
  if (!item.text.trim()) return false;
  insertBlockNodes(view, questionBankText(item).split('\n').map((line) => schema.nodes.paragraph.create(null, line ? schema.text(line) : undefined)));
  ui.notify(`Inserted saved ${item.type} question.`, 'success');
  return true;
}

export function insertBorderBox(view: EditorView, ui: AppApi, text: string, variant = 'info'): boolean {
  return insertCallout(view, ui, text, variant);
}

export function insertQuoteFromSelection(view: EditorView, ui: AppApi): boolean {
  return insertPullQuote(view, ui);
}

export function insertDividerByName(view: EditorView, ui: AppApi, style: string, character: string): boolean {
  return insertDivider(view, ui, style, character);
}

export function insertEquationBlock(view: EditorView, ui: AppApi, text: string): boolean {
  return insertEquation(view, ui, text);
}

export function makeCoverFragment(nodes: readonly PMNode[]): Fragment {
  return Fragment.fromArray(nodes);
}

export function toggleChapterOpener(view: EditorView, ui: AppApi): boolean {
  const enabled = !ui.getMeta().chapterOpener;
  const tr = view.state.tr;
  let changed = 0;
  view.state.doc.forEach((node, pos) => {
    if (node.type.name !== 'heading' || Number(node.attrs.level) !== 1) return;
    tr.setNodeMarkup(pos, undefined, { ...node.attrs, chapterOpener: enabled });
    changed += 1;
  });
  ui.updateMeta({ chapterOpener: enabled });
  if (changed) view.dispatch(tr.scrollIntoView());
  ui.notify(`${enabled ? 'Enabled' : 'Disabled'} chapter opener on ${changed} top-level heading${changed === 1 ? '' : 's'}.`, changed ? 'success' : 'neutral');
  return changed > 0;
}

export function toggleSectionDividers(view: EditorView, ui: AppApi): boolean {
  const enabled = !ui.getMeta().sectionDividers;
  const tr = view.state.tr;
  if (!enabled) {
    const removals: { pos: number; node: PMNode }[] = [];
    view.state.doc.forEach((node, pos) => {
      if (node.type.name === 'horizontal_rule' && node.attrs.style === 'auto') removals.push({ pos, node });
    });
    for (const item of removals.reverse()) tr.delete(item.pos, item.pos + item.node.nodeSize);
    ui.updateMeta({ sectionDividers: false });
    if (removals.length) view.dispatch(tr.scrollIntoView());
    ui.notify(removals.length ? `Removed ${removals.length} automatic section divider${removals.length === 1 ? '' : 's'}.` : 'Section dividers are already off.', removals.length ? 'success' : 'neutral');
    return removals.length > 0;
  }
  const insertions: { pos: number; node: PMNode }[] = [];
  view.state.doc.forEach((node, pos) => {
    if (node.type.name !== 'heading' || Number(node.attrs.level) !== 1) return;
    const previous = pos > 0 ? view.state.doc.nodeAt(pos - 1) : null;
    if (previous?.type.name === 'horizontal_rule' && previous.attrs.style === 'auto') return;
    insertions.push({ pos, node: schema.nodes.horizontal_rule.create({ style: 'auto', character: '✦' }) });
  });
  for (const item of insertions.reverse()) tr.insert(item.pos, item.node);
  ui.updateMeta({ sectionDividers: true });
  if (insertions.length) view.dispatch(tr.scrollIntoView());
  ui.notify(insertions.length ? `Inserted ${insertions.length} automatic section divider${insertions.length === 1 ? '' : 's'}.` : 'No top-level headings to divide.', insertions.length ? 'success' : 'neutral');
  return insertions.length > 0;
}
