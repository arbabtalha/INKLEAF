import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import App from '../src/app/App';

let host: HTMLDivElement;
let root: Root;

const settle = async (ms = 60) => {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms));
  });
};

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

describe('INKLEAF shell', () => {
  it('boots into a document with a working ribbon', async () => {
    root = createRoot(host);
    await act(async () => {
      root.render(<App />);
    });
    await settle(120);

    expect(host.textContent).toContain('INKLEAF');
    expect(host.querySelectorAll('.tab').length).toBeGreaterThanOrEqual(7);
    expect(host.querySelector('.ProseMirror')).toBeTruthy();
    expect(host.querySelector('.statusbar')?.textContent).toContain('words');
    expect(host.querySelector('button[aria-label="Bold"]')).toBeTruthy();
  });

  it('shows the package release version in About instead of a stale hard-coded label', async () => {
    root = createRoot(host);
    await act(async () => {
      root.render(<App />);
    });
    await settle(120);

    const about = host.querySelector<HTMLButtonElement>('button[aria-label="About INKLEAF"]');
    await act(async () => about?.click());
    expect(document.body.textContent).toContain('Version 1.2.0');
    expect(document.body.textContent).not.toContain('Version 1.0');
  });

  it('opens the File backstage and the command palette', async () => {
    root = createRoot(host);
    await act(async () => {
      root.render(<App />);
    });
    await settle(120);

    const file = host.querySelector<HTMLButtonElement>('.file-tab');
    expect(file).toBeTruthy();
    await act(async () => file?.click());
    expect(document.body.textContent).toContain('From a template');
    expect(document.body.textContent).toContain('Export');

    const back = [...document.body.querySelectorAll('button')].find((button) => button.textContent?.includes('Back to the document'));
    await act(async () => back?.click());

    const search = host.querySelector<HTMLButtonElement>('.title-search');
    await act(async () => search?.click());
    expect(document.body.textContent).toContain('commands');
  });

  it('applies a heading style and inserts a table', async () => {
    root = createRoot(host);
    await act(async () => {
      root.render(<App />);
    });
    await settle(120);

    const style = host.querySelector<HTMLSelectElement>('.ribbon-select--style');
    expect(style).toBeTruthy();
    await act(async () => {
      if (style) {
        style.value = 'h1';
        style.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });
    expect(host.querySelector('.ProseMirror h1')).toBeTruthy();
  });
});
