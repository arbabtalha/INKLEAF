import type { Node as PMNode } from 'prosemirror-model';
import type { EditorView } from 'prosemirror-view';
import { schema } from './schema';
import type { AppApi } from '../app/types';
import { getPagination } from './plugins/pagination';
import { analyzeWordFrequency, documentStats, fleschScore, scanAbbreviations, scanBoldTerms, type NamedTerm } from './textTools';
import { createTableNode, insertBlockNodes } from './documentTools';

export function analysisText(view: EditorView): string {
  return view.state.doc.textBetween(0, view.state.doc.content.size, '\n', ' ');
}

export function readability(view: EditorView): { stats: ReturnType<typeof documentStats>; score: number | null } {
  const text = analysisText(view);
  const stats = documentStats(text);
  const words = text.trim() ? text.trim().split(/\s+/).filter(Boolean) : [];
  return { stats, score: fleschScore(words, stats.sentences) };
}

export function strongTerms(view: EditorView): NamedTerm[] {
  const frequencies = new Map<string, NamedTerm>();
  view.state.doc.descendants((node) => {
    if (!node.isText || !node.marks.some((mark) => mark.type.name === 'strong')) return;
    const term = (node.text ?? '').trim();
    if (!term || term.length > 40) return;
    const key = term.toLowerCase();
    const existing = frequencies.get(key);
    if (existing) existing.count += 1;
    else frequencies.set(key, { term, count: 1 });
  });
  return [...frequencies.values()].sort((a, b) => a.term.localeCompare(b.term));
}

export function abbreviationTerms(view: EditorView): NamedTerm[] {
  return scanAbbreviations(analysisText(view));
}

export function frequencyTerms(view: EditorView): [string, number][] {
  return analyzeWordFrequency(analysisText(view));
}

export interface EquationInfo {
  number: number;
  text: string;
  pos: number;
}

export function equationTerms(view: EditorView): EquationInfo[] {
  const result: EquationInfo[] = [];
  view.state.doc.descendants((node, pos) => {
    if (node.type.name === 'equation') result.push({ number: Number(node.attrs.number) || result.length + 1, text: node.textContent, pos });
  });
  return result.sort((a, b) => a.number - b.number);
}

export interface BreakSuggestion {
  pos: number;
  page: number;
  title: string;
  reason: string;
}

/** Use the same measured pagination as the screen and print pipeline. A
 * heading in the last 12% of a measured page is a potential orphan. */
export function pageBreakSuggestions(view: EditorView): BreakSuggestion[] {
  const pagination = getPagination(view);
  if (!pagination?.stride) return [];
  const suggestions: BreakSuggestion[] = [];
  const contentHeight = pagination.contentHeight || 1;
  view.state.doc.forEach((node, pos) => {
    if (node.type.name !== 'heading') return;
    const element = view.nodeDOM(pos) as HTMLElement | null;
    if (!element) return;
    const top = element.offsetTop;
    const page = Math.max(1, Math.floor(top / pagination.stride) + 1);
    const withinPage = top - (page - 1) * pagination.stride;
    if (withinPage > contentHeight * 0.88) {
      suggestions.push({ pos, page, title: node.textContent || 'Heading', reason: 'Heading is near the bottom of the measured page' });
    }
  });
  return suggestions;
}

export function fixOrphanHeading(view: EditorView, ui: AppApi, pos: number): boolean {
  const node = view.state.doc.nodeAt(pos);
  if (!node || node.type.name !== 'heading') {
    ui.notify('That heading is no longer in the document.', 'neutral');
    return false;
  }
  const tr = view.state.tr.insert(pos, schema.nodes.page_break.create());
  view.dispatch(tr.scrollIntoView());
  ui.notify(`Page break inserted before “${node.textContent}”. Undo reverses it.`, 'success');
  return true;
}

function referencePage(view: EditorView, title: string, rows: string[][]): void {
  const nodes: PMNode[] = [
    schema.nodes.page_break.create(),
    schema.nodes.heading.create({ level: 2 }, schema.text(title)),
    createTableNode(rows, true, 'minimal'),
    schema.nodes.paragraph.create(),
  ];
  insertBlockNodes(view, nodes);
}

export function insertGlossary(view: EditorView, ui: AppApi): boolean {
  const terms = strongTerms(view);
  if (!terms.length) {
    ui.notify('No bold terms found. Bold a key term first.', 'neutral');
    return false;
  }
  referencePage(view, 'Glossary', [['Term', 'Definition'], ...terms.map((term) => [term.term, 'Define here'])]);
  ui.notify(`Glossary inserted with ${terms.length} bold term${terms.length === 1 ? '' : 's'}.`, 'success');
  return true;
}

export function insertAbbreviations(view: EditorView, ui: AppApi): boolean {
  const terms = abbreviationTerms(view);
  if (!terms.length) {
    ui.notify('No abbreviations found.', 'neutral');
    return false;
  }
  referencePage(view, 'List of Abbreviations', [['Abbreviation', 'Full form'], ...terms.map((term) => [term.term, 'Define here'])]);
  ui.notify(`Abbreviations table inserted with ${terms.length} term${terms.length === 1 ? '' : 's'}.`, 'success');
  return true;
}

export function insertListOfEquations(view: EditorView, ui: AppApi): boolean {
  const equations = equationTerms(view);
  if (!equations.length) {
    ui.notify('No equation blocks found yet.', 'neutral');
    return false;
  }
  const nodes: PMNode[] = [
    schema.nodes.page_break.create(),
    schema.nodes.heading.create({ level: 2 }, schema.text('List of Equations')),
    ...equations.map((equation) => schema.nodes.paragraph.create({ numberLabel: `(${equation.number})` }, schema.text(`${equation.text || 'Equation'} `))),
    schema.nodes.paragraph.create(),
  ];
  insertBlockNodes(view, nodes);
  ui.notify(`List of Equations inserted with ${equations.length} equation${equations.length === 1 ? '' : 's'}.`, 'success');
  return true;
}

/** Scan bold terms from Markdown as a fallback for imported/plain documents. */
export function boldTermsFromMarkdown(input: string): NamedTerm[] {
  return scanBoldTerms(input);
}
