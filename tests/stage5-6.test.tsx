import { act } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { button, clickText, host, mount, runPalette, settle, tab, typeInto, unmount } from './helpers';

afterEach(() => unmount());

describe('Stage 5 and Stage 6 shell workflows', () => {
  it('opens a live split preview and saves the view preference', async () => {
    await mount();
    await runPalette('split screen', 'Split screen');
    expect(host.querySelector('.workbench.split-screen')).toBeTruthy();
    expect(host.querySelector('.split-preview')).toBeTruthy();
    expect(host.querySelector('.split-preview')?.getAttribute('aria-readonly')).toBe('true');
    const prefs = JSON.parse(localStorage.getItem('inkleaf:prefs') ?? '{}');
    expect(prefs.splitScreen).toBe(true);
  });

  it('refreshes print measurements instead of remaining stuck on measuring', async () => {
    await mount();
    await runPalette('print preview', 'Print preview simulator');
    await settle(450);
    expect(document.querySelector('.dialog__title')?.textContent).toBe('Print preview simulator');
    expect(document.body.textContent).not.toContain('Measuring the document…');
    expect(document.body.textContent).toContain('Measured pages');
  });

  it('applies the clicked palette colour to only the selected heading level', async () => {
    await mount();
    await runPalette('colour palette', 'Document colour palette');
    const heading = document.querySelector<HTMLSelectElement>('#palette-heading');
    expect(heading).toBeTruthy();
    if (heading) typeInto(heading, '2');
    const page = host.querySelector<HTMLElement>('.page-inner');
    const beforeH1 = page?.style.getPropertyValue('--h1-color');
    const beforeH2 = page?.style.getPropertyValue('--h2-color');
    const swatches = [...document.querySelectorAll<HTMLButtonElement>('.palette-swatch')];
    expect(swatches.length).toBe(5);
    await act(async () => swatches.at(-1)?.click());
    await settle(30);
    expect(page?.style.getPropertyValue('--h1-color')).toBe(beforeH1);
    expect(page?.style.getPropertyValue('--h2-color')).not.toBe(beforeH2);
  });

  it('edits, appends, undoes, redoes and inserts a real sheet table', async () => {
    await mount();
    await act(async () => tab('Insert')?.click());
    await act(async () => button('Sheet editor')?.click());
    await settle(30);
    expect(document.querySelector('.dialog--full-screen')).toBeTruthy();
    expect(document.querySelectorAll('.sheet-table tbody tr')).toHaveLength(5);

    await clickText('Add row');
    expect(document.querySelectorAll('.sheet-table tbody tr')).toHaveLength(6);
    await clickText('Undo');
    expect(document.querySelectorAll('.sheet-table tbody tr')).toHaveLength(5);
    await clickText('Redo');
    expect(document.querySelectorAll('.sheet-table tbody tr')).toHaveLength(6);

    let cell = document.querySelector<HTMLInputElement>('[data-sheet-cell="0-0"]');
    expect(cell).toBeTruthy();
    await act(async () => cell?.focus());
    if (cell) typeInto(cell, 'Changed cell');
    await act(async () => cell?.blur());
    await settle(20);
    await clickText('Undo');
    cell = document.querySelector<HTMLInputElement>('[data-sheet-cell="0-0"]');
    expect(cell?.value).toBe('');

    await act(async () => cell?.focus());
    if (cell) typeInto(cell, 'Native header');
    await act(async () => cell?.blur());
    await settle(20);
    await clickText('Insert as table');
    await settle(80);
    expect(host.querySelector('.ProseMirror table')).toBeTruthy();
    expect(host.querySelector('.ProseMirror table')?.textContent).toContain('Native header');
    expect(document.querySelector('.dialog--full-screen')).toBeFalsy();
  });
});
