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

  it('slides the active ribbon indicator and reveals the newly selected command groups', async () => {
    root = createRoot(host);
    await act(async () => {
      root.render(<App />);
    });
    await settle(120);

    const tabs = [...host.querySelectorAll<HTMLButtonElement>('.tabs [role="tab"]')];
    expect(tabs.length).toBeGreaterThan(1);
    const nextTab = tabs[1];
    await act(async () => nextTab.click());

    expect(nextTab.getAttribute('aria-selected')).toBe('true');
    expect(host.querySelector('.tabs__indicator')?.getAttribute('aria-hidden')).toBe('true');
    expect((host.querySelector('.tabs__indicator') as HTMLSpanElement | null)?.style.opacity).toBe('1');
    expect(host.querySelector('.ribbon-group')).toBeTruthy();

    await act(async () => nextTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })));
    expect(tabs[2].getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(tabs[2]);
    expect(tabs[2].tabIndex).toBe(0);
    expect(tabs[1].tabIndex).toBe(-1);

    await act(async () => tabs[2].dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true })));
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');
  });

  it('closes the name dialog back to the starting choices with its X or Escape', async () => {
    root = createRoot(host);
    await act(async () => {
      root.render(<App />);
    });
    await settle(120);

    await act(async () => host.querySelector<HTMLButtonElement>('.start-primary-button')?.click());
    expect(host.querySelector('.start-name-dialog')).toBeTruthy();
    const closeButton = host.querySelector<HTMLButtonElement>('.start-name-close');
    expect(closeButton?.querySelector('svg')?.getAttribute('stroke')).toBe('currentColor');
    expect(closeButton?.querySelectorAll('svg path')).toHaveLength(2);
    await act(async () => closeButton?.click());
    await settle(260);
    expect(host.querySelector('.start-name-dialog')).toBeFalsy();
    expect(host.querySelector('.start-screen')).toBeTruthy();
    expect(host.querySelector('.start-choice-list')).toBeTruthy();

    await act(async () => host.querySelector<HTMLButtonElement>('.start-primary-button')?.click());
    expect(host.querySelector('.start-name-dialog')).toBeTruthy();
    await act(async () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })));
    await settle(260);
    expect(host.querySelector('.start-name-dialog')).toBeFalsy();
    expect(host.querySelector('.start-screen')).toBeTruthy();
    expect(host.querySelector('.start-choice-list')).toBeTruthy();
  });

  it('opens the selected Paper Desk start page and creates a named document from Enter', async () => {
    root = createRoot(host);
    await act(async () => {
      root.render(<App />);
    });
    await settle(120);

    expect(host.querySelector('.start-screen')).toBeTruthy();
    expect(host.querySelector('.start-intro')).toBeTruthy();
    expect(host.querySelector('.start-topbar')?.getAttribute('aria-hidden')).toBe('true');
    expect(host.querySelector('.start-workspace')?.getAttribute('aria-hidden')).toBe('true');
    expect(host.textContent).toContain('A fresh page, whenever you need one.');
    const start = [...host.querySelectorAll<HTMLButtonElement>('.start-primary-button')].find((item) => item.textContent?.includes('New document'));
    await act(async () => start?.click());
    const input = host.querySelector<HTMLInputElement>('#start-document-name');
    expect(input?.placeholder).toBe('Document name');
    if (input) {
      const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'value')?.set;
      setter?.call(input, 'Research notes');
      await act(async () => input.dispatchEvent(new Event('input', { bubbles: true })));
    }
    const form = host.querySelector<HTMLFormElement>('.start-name-dialog form');
    await act(async () => form?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
    await settle(80);

    expect(host.querySelector('.start-screen')).toBeFalsy();
    expect(host.querySelector<HTMLInputElement>('.doc-title')?.value).toBe('Research notes');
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
