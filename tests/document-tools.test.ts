import { afterEach, describe, expect, it, vi } from 'vitest';
import { EditorState } from 'prosemirror-state';
import { EditorView } from 'prosemirror-view';
import { history, undo } from 'prosemirror-history';
import type { Node as PMNode } from 'prosemirror-model';
import type { AppApi } from '../src/app/types';
import { schema } from '../src/editor/schema';
import {
  joinLinesAction,
  megaFormatAction,
  normalizeListsAction,
  setHeadingNumbering,
  setParagraphNumbers,
} from '../src/editor/documentTools';
import { documentStats } from '../src/editor/textTools';

const views: EditorView[] = [];
afterEach(() => {
  while (views.length) views.pop()?.destroy();
});

function makeView(nodes: PMNode[]): EditorView {
  const doc = schema.nodes.doc.create(null, nodes);
  const view = new EditorView(document.createElement('div'), { state: EditorState.create({ doc, plugins: [history()] }) });
  views.push(view);
  return view;
}

function paragraph(text: string): PMNode {
  return schema.nodes.paragraph.create(null, schema.text(text));
}

function heading(text: string, level: number): PMNode {
  return schema.nodes.heading.create({ level }, schema.text(text));
}

function uiMock(): AppApi {
  return { notify: vi.fn(), updateMeta: vi.fn() } as unknown as AppApi;
}

describe('EduPDF document tool regressions', () => {
  it('joins all adjacent paragraphs in one undoable transaction', () => {
    const view = makeView([paragraph('One'), paragraph('two'), paragraph('three')]);
    const before = view.state.doc.toJSON();
    expect(joinLinesAction(view, uiMock())).toBe(true);
    expect(view.state.doc.childCount).toBe(1);
    expect(view.state.doc.textContent).toBe('One two three');
    expect(undo(view.state, (tr) => view.dispatch(tr))).toBe(true);
    expect(view.state.doc.toJSON()).toEqual(before);
  });

  it('groups consecutive typed list lines into native list items', () => {
    const view = makeView([paragraph('- one'), paragraph('- two'), paragraph('- three')]);
    expect(normalizeListsAction(view, uiMock())).toBe(true);
    expect(view.state.doc.childCount).toBe(1);
    const list = view.state.doc.firstChild;
    expect(list?.type.name).toBe('bullet_list');
    expect(list?.childCount).toBe(3);
    expect(list?.textContent).toBe('onetwothree');
  });

  it('numbers headings in document order with hierarchical labels', () => {
    const view = makeView([heading('Main', 1), heading('Section', 2), heading('Subsection', 2), heading('Next', 1)]);
    expect(setHeadingNumbering(view, uiMock(), true)).toBe(true);
    const labels: string[] = [];
    view.state.doc.forEach((node) => labels.push(node.attrs.numberLabel));
    expect(labels).toEqual(['1.', '1.1.', '1.2.', '2.']);
  });

  it('numbers paragraphs forward in numeric, roman and alphabetic styles', () => {
    for (const [style, expected] of [['numeric', ['(1)', '(2)']], ['roman', ['(I)', '(II)']], ['alpha', ['(A)', '(B)']]] as const) {
      const view = makeView([paragraph('First'), paragraph('Second')]);
      expect(setParagraphNumbers(view, uiMock(), true, style)).toBe(true);
      const labels: string[] = [];
      view.state.doc.forEach((node) => labels.push(node.attrs.numberLabel));
      expect(labels).toEqual(expected);
    }
  });

  it('performs mega formatting with one undo step', () => {
    const view = makeView([paragraph('chapter 1'), paragraph('hello world. this is a test.')]);
    const before = view.state.doc.toJSON();
    expect(megaFormatAction(view, uiMock())).toBe(true);
    expect(view.state.doc.firstChild?.type.name).toBe('heading');
    expect(view.state.doc.textContent).toContain('This is a test.');
    expect(undo(view.state, (tr) => view.dispatch(tr))).toBe(true);
    expect(view.state.doc.toJSON()).toEqual(before);
  });

  it('keeps empty reading statistics at zero and uses measured pages', () => {
    expect(documentStats('')).toMatchObject({ words: 0, readingMinutes: 0, estimatedPages: 0 });
    expect(documentStats('one two', 2, 1, 7)).toMatchObject({ words: 2, paragraphs: 1, readingMinutes: 1, estimatedPages: 7 });
  });
});
