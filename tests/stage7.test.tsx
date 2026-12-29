import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EditorState } from 'prosemirror-state';
import { EditorView } from 'prosemirror-view';
import { history, undo } from 'prosemirror-history';
import type { AppApi } from '../src/app/types';
import { schema } from '../src/editor/schema';
import { appendTextFiles, joinTextFiles, readTextFiles } from '../src/editor/fileTools';
import { TEMPLATES } from '../src/editor/templates';
import { shareDocument } from '../src/lib/share';
import { clickText, host, mount, runPalette, settle, unmount } from './helpers';

afterEach(() => {
  unmount();
  vi.unstubAllGlobals();
});

function text(view: EditorView): string {
  return view.state.doc.textBetween(0, view.state.doc.content.size, '\n', ' ');
}

describe('Stage 7 file menu', () => {
  it('joins readable text files in order and appends with one undo step', async () => {
    const files = [new File([' Second file '], 'b.txt'), new File(['First file'], 'a.txt'), new File(['   '], 'empty.txt')];
    const read = await readTextFiles(files);
    expect(read.skipped).toBe(0);
    expect(joinTextFiles(read.parts)).toBe('Second file\n\nFirst file');

    const doc = schema.nodes.doc.create(null, schema.nodes.paragraph.create(null, schema.text('Existing text')));
    const view = new EditorView(document.createElement('div'), { state: EditorState.create({ doc, plugins: [history()] }) });
    const ui = { notify: vi.fn() } as unknown as AppApi;
    expect(appendTextFiles(view, ui, read.parts)).toBe(true);
    expect(text(view)).toContain('Existing text');
    expect(text(view)).toContain('Second file');
    expect(text(view)).toContain('First file');
    expect(undo(view.state, (tr) => view.dispatch(tr))).toBe(true);
    expect(text(view)).toBe('Existing text');
    view.destroy();
  });

  it('builds all six additional templates as native documents without duplicate names', () => {
    const names = ['Exam paper', 'Chapter outline', 'Q&A sheet', 'Science report', 'Comparison chart', 'Vocabulary list'];
    for (const name of names) {
      const template = TEMPLATES.find((candidate) => candidate.name === name);
      expect(template, name).toBeTruthy();
      const built = template!.build();
      expect(built.doc.childCount).toBeGreaterThan(0);
      expect(built.doc.textContent).not.toContain('<h1>');
    }
    expect(new Set(TEMPLATES.map((template) => template.name.toLowerCase())).size).toBe(TEMPLATES.length);
    expect(TEMPLATES.find((template) => template.id === 'chapter')!.build().doc.textContent).toContain('Important Terms');
    expect(TEMPLATES.find((template) => template.id === 'science')!.build().doc.textContent).toContain('Procedure');
  });

  it('uses Web Share and reports clipboard success only after copying', async () => {
    const nativeShare = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { share: nativeShare });
    await expect(shareDocument('Notes', 'Document text')).resolves.toMatchObject({ ok: true, method: 'share' });
    expect(nativeShare).toHaveBeenCalledWith({ title: 'Notes', text: 'Document text' });

    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    await expect(shareDocument('Notes', 'Document text')).resolves.toMatchObject({ ok: true, method: 'clipboard' });
    expect(writeText).toHaveBeenCalledWith('Document text');
  });

  it('uses the copy fallback and reports failure when every copy method fails', async () => {
    vi.stubGlobal('navigator', { clipboard: { writeText: vi.fn().mockRejectedValue(new Error('denied')) } });
    const execCommand = vi.fn(() => true);
    Object.defineProperty(document, 'execCommand', { configurable: true, value: execCommand });
    await expect(shareDocument('Notes', 'Document text')).resolves.toMatchObject({ ok: true, method: 'copy-fallback' });
    expect(execCommand).toHaveBeenCalledWith('copy');
    Reflect.deleteProperty(document, 'execCommand');

    vi.stubGlobal('navigator', {});
    Object.defineProperty(document, 'execCommand', { configurable: true, value: vi.fn(() => false) });
    await expect(shareDocument('Notes', 'Document text')).resolves.toMatchObject({ ok: false, method: 'failed' });
    Reflect.deleteProperty(document, 'execCommand');
  });

  it('opens the multi-file dialog and appends selected files through the button', async () => {
    await mount();
    await runPalette('several text files', 'Open several text files as one');
    const input = document.querySelector<HTMLInputElement>('#import-text-files');
    expect(input).toBeTruthy();
    const files = [new File(['First imported line'], 'first.txt'), new File(['Second imported line'], 'second.txt')];
    Object.defineProperty(input, 'files', { configurable: true, value: files });
    await act(async () => input?.dispatchEvent(new Event('change', { bubbles: true })));
    await settle(120);
    expect(document.body.textContent).toContain('first.txt');
    expect(document.body.textContent).toContain('second.txt');
    await clickText('Append to document');
    await settle(80);
    expect(host.querySelector('.ProseMirror')?.textContent).toContain('First imported line');
    expect(host.querySelector('.ProseMirror')?.textContent).toContain('Second imported line');
    expect(document.querySelector('#import-text-files')).toBeFalsy();
  });
});
