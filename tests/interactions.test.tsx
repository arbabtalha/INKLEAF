import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import App from '../src/app/App';

let host: HTMLDivElement;
let root: Root;

const settle = async (ms = 40) =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms));
  });

const button = (label: string) => document.body.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`);

const typeInto = (element: HTMLInputElement | HTMLTextAreaElement, value: string) => {
  const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(element), 'value')?.set;
  setter?.call(element, value);
  element.dispatchEvent(new Event('input', { bubbles: true }));
  element.dispatchEvent(new Event('change', { bubbles: true }));
};
const tab = (label: string) => [...document.querySelectorAll<HTMLButtonElement>('.tab')].find((element) => element.textContent === label);

async function mount() {
  root = createRoot(host);
  await act(async () => {
    root.render(<App />);
  });
  await settle(120);
}

beforeEach(() => {
  localStorage.clear();
  host = document.createElement('div');
  document.body.appendChild(host);
});

afterEach(() => {
  act(() => root?.unmount());
  host.remove();
  document.body.innerHTML = '';
});

describe('INKLEAF interactions', () => {
  it('moves between ribbon tabs', async () => {
    await mount();
    await act(async () => tab('Insert')?.click());
    expect(host.querySelector('.ribbon')?.getAttribute('aria-label')).toContain('Insert');
    await act(async () => tab('Layout')?.click());
    expect(host.querySelector('.ribbon')?.getAttribute('aria-label')).toContain('Layout');
    await act(async () => tab('References')?.click());
    expect(host.querySelector('.ribbon')?.getAttribute('aria-label')).toContain('References');
  });

  it('inserts a table through the dialog and exposes the table tab', async () => {
    await mount();
    await act(async () => tab('Insert')?.click());
    await act(async () => button('Table')?.click());
    expect(document.body.textContent).toContain('Insert a table');
    const insert = [...document.querySelectorAll<HTMLButtonElement>('.dialog button')].find((element) => element.textContent === 'Insert table');
    await act(async () => insert?.click());
    await settle(60);
    expect(host.querySelector('.ProseMirror table')).toBeTruthy();
    expect(host.querySelector('.tab--contextual')).toBeTruthy();
  });

  it('finds text and marks the matches', async () => {
    await mount();
    await act(async () => button('Find')?.click());
    const input = host.querySelector<HTMLInputElement>('.find-box input[aria-label="Find in document"]');
    expect(input).toBeTruthy();
    await act(async () => {
      if (input) typeInto(input, 'INKLEAF');
    });
    await settle(30);
    expect(host.querySelectorAll('mark.find-hit, .find-hit').length).toBeGreaterThan(0);
    expect(host.querySelector('.find-count')?.textContent).toMatch(/of/);
  });

  it('builds a table of contents from headings', async () => {
    await mount();
    const style = host.querySelector<HTMLSelectElement>('.ribbon-select--style');
    await act(async () => {
      if (style) {
        style.value = 'h2';
        style.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });
    await act(async () => tab('References')?.click());
    await act(async () => button('Table of contents')?.click());
    await settle(40);
    expect(host.querySelectorAll('.doc-toc-entry').length).toBeGreaterThan(0);
  });

  it('switches theme, layout and zoom from the shell', async () => {
    await mount();
    await act(async () => button('Toggle theme')?.click());
    expect(document.documentElement.dataset.theme).toBe('dark');
    await act(async () => button('Toggle theme')?.click());
    expect(document.documentElement.dataset.theme).toBe('light');

    const zoom = host.querySelector<HTMLInputElement>('.zoom__range');
    await act(async () => {
      if (zoom) typeInto(zoom, '150');
    });
    expect(host.querySelector('.status-item--zoom')?.textContent).toBe('150%');
  });

  it('opens a document property dialog from the palette', async () => {
    await mount();
    await act(async () => host.querySelector<HTMLButtonElement>('.title-search')?.click());
    const search = document.body.querySelector<HTMLInputElement>('.palette__search input');
    expect(search).toBeTruthy();
    await act(async () => {
      if (search) typeInto(search, 'document properties');
    });
    await settle(20);
    const option = [...document.querySelectorAll<HTMLButtonElement>('.palette__item')].find((element) => element.textContent?.includes('Document properties'));
    expect(option).toBeTruthy();
    await act(async () => option?.click());
    await settle(20);
    expect(document.body.textContent).toContain('What this document is');
  });

  it('keeps Markdown typing and single-asterisk AutoFormat mutually exclusive', async () => {
    await mount();
    const markdown = button('Markdown typing shortcuts');
    const autoFormat = button('AutoFormat *text* as bold');
    expect(markdown).toBeTruthy();
    expect(autoFormat).toBeTruthy();
    await act(async () => markdown?.click());
    expect(markdown?.getAttribute('aria-pressed')).toBe('true');
    await act(async () => autoFormat?.click());
    expect(autoFormat?.getAttribute('aria-pressed')).toBe('true');
    expect(markdown?.getAttribute('aria-pressed')).toBe('false');
    await settle(20);
    const preferences = JSON.parse(localStorage.getItem('inkleaf:prefs') ?? '{}');
    expect(preferences.markdownTyping).toBe(false);
    expect(preferences.autoFormatBold).toBe(true);
  });

  it('switches to the simple ribbon and back', async () => {
    await mount();
    const simple = [...host.querySelectorAll<HTMLButtonElement>('.segmented button')].find((element) => element.textContent === 'Simple');
    await act(async () => simple?.click());
    expect(host.querySelector('.ribbon--simple')).toBeTruthy();
    const showAll = [...host.querySelectorAll<HTMLButtonElement>('button')].find((element) => element.textContent?.includes('Show every command'));
    await act(async () => showAll?.click());
    expect(host.querySelector('.ribbon--simple')).toBeFalsy();
  });
});
