import { act } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { button, host, mount, runPalette, settle, tab, typeInto, unmount } from './helpers';

afterEach(() => unmount());

const dialogButton = (label: string) =>
  [...document.body.querySelectorAll<HTMLButtonElement>('.dialog button')].find((element) => element.textContent?.trim() === label);

describe('INKLEAF features', () => {
  it('autosaves a renamed document', async () => {
    await mount();
    const title = host.querySelector<HTMLInputElement>('.doc-title');
    expect(title).toBeTruthy();
    if (title) typeInto(title, 'Board memo');
    await settle(1200);
    expect(host.querySelector('.save-chip')?.textContent).toContain('Saved');
    expect(localStorage.getItem('inkleaf:last-doc')).toBeTruthy();
  });

  it('comments on a selection and lists the thread', async () => {
    await mount();
    await act(async () => tab('Insert')?.click());
    await runPalette('select all', 'Select all');
    await act(async () => button('Comment')?.click());
    expect(document.body.textContent).toContain('New comment');
    const textarea = document.body.querySelector<HTMLTextAreaElement>('#comment-body');
    if (textarea) typeInto(textarea, 'Tighten this paragraph.');
    await act(async () => dialogButton('Post comment')?.click());
    await settle(50);
    expect(host.querySelector('.doc-comment')).toBeTruthy();
    expect(host.querySelector('.side-pane')?.textContent).toContain('Tighten this paragraph.');
  });

  it('inserts an endnote reference and prints measured pages', async () => {
    await mount();
    await act(async () => tab('References')?.click());
    await act(async () => button('Insert endnote')?.click());
    const draft = document.body.querySelector<HTMLTextAreaElement>('#endnote-draft');
    expect(draft).toBeTruthy();
    if (draft) typeInto(draft, 'Source: internal review.');
    await act(async () => dialogButton('Insert note')?.click());
    await settle(40);
    expect(host.querySelector('sup[data-endnote]')).toBeTruthy();

    const printed: string[] = [];
    const original = window.print;
    window.print = () => {
      printed.push(document.getElementById('print-root')?.innerHTML ?? '');
      window.dispatchEvent(new Event('afterprint'));
    };
    await runPalette('print', 'Print');
    await settle(80);
    window.print = original;
    expect(printed.length).toBeGreaterThan(0);
    expect(printed[0]).toContain('print-page');
    expect(printed[0]).toContain('print-notes');
    expect(printed[0]).toContain('Source: internal review.');
  });

  it('restores the prior layout when printing fails before the dialog opens', async () => {
    await mount();
    await runPalette('web layout', 'Web layout');
    expect(host.querySelector('.canvas-web')).toBeTruthy();

    const original = window.print;
    window.print = () => { throw new Error('print unavailable'); };
    try {
      await runPalette('print', 'Print');
      await settle(80);
      expect(host.querySelector('.canvas-web')).toBeTruthy();
    } finally {
      window.print = original;
    }
  });

  it('applies page setup and shows the new paper width', async () => {
    await mount();
    await act(async () => tab('Layout')?.click());
    await act(async () => button('Page setup')?.click());
    const size = document.body.querySelector<HTMLSelectElement>('#setup-size');
    expect(size).toBeTruthy();
    if (size) typeInto(size, 'letter');
    await act(async () => dialogButton('Apply to this document')?.click());
    await settle(40);
    expect(host.querySelector<HTMLElement>('.page-inner')?.style.width).toBe('816px');
  });

  it('inserts a symbol from the symbol dialog', async () => {
    await mount();
    await runPalette('symbol', 'Symbol');
    const copyright = [...document.body.querySelectorAll<HTMLButtonElement>('.symbol-btn')].find((element) => element.textContent === '©');
    expect(copyright).toBeTruthy();
    await act(async () => copyright?.click());
    await act(async () => dialogButton('Done')?.click());
    expect(host.querySelector('.ProseMirror')?.textContent).toContain('©');
  });

  it('toggles formatting marks from the keyboard', async () => {
    await mount();
    await act(async () => {
      window.dispatchEvent(
        new KeyboardEvent('keydown', { key: '*', code: 'Digit8', ctrlKey: true, shiftKey: true, bubbles: true }),
      );
    });
    expect(host.querySelector('.canvas-area.show-marks')).toBeTruthy();
  });

  it('enters and leaves focus mode', async () => {
    await mount();
    await runPalette('focus', 'Focus mode');
    expect(host.querySelector('.app.is-focus')).toBeTruthy();
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(host.querySelector('.app.is-focus')).toBeFalsy();
  });
});
