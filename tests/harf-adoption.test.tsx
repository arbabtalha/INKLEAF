import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { button, host, mount, runPalette, settle, tab, typeInto, unmount } from './helpers';

afterEach(() => unmount());

const bodyText = () => host.querySelector('.side-pane')?.textContent ?? '';

async function postComment(text: string): Promise<void> {
  await act(async () => tab('Insert')?.click());
  await runPalette('select all', 'Select all');
  await act(async () => button('Comment')?.click());
  const textarea = document.body.querySelector<HTMLTextAreaElement>('#comment-body');
  if (textarea) typeInto(textarea, text);
  const post = [...document.body.querySelectorAll<HTMLButtonElement>('.dialog button')].find((element) => element.textContent?.trim() === 'Post comment');
  await act(async () => post?.click());
  await settle(40);
}

describe('Harf v1.1 local-first adaptation', () => {
  it('asks for a document name and supports choosing the later auto-name flow', async () => {
    await mount();
    await runPalette('new document', 'New document');
    await settle(30);

    const nameInput = document.body.querySelector<HTMLInputElement>('#start-document-name');
    expect(nameInput?.placeholder).toBe('Document name');
    expect(host.querySelector('.start-name-dialog')?.textContent).toContain('I’ll do it later');
    const later = [...document.body.querySelectorAll<HTMLButtonElement>('button')].find((item) => item.textContent?.includes('I’ll do it later'));
    await act(async () => later?.click());
    await settle(60);

    expect(host.querySelector<HTMLInputElement>('.doc-title')?.value).toBe('Untitled document');
    expect(host.querySelector('.save-chip')?.textContent).toContain('Saved');
    expect(localStorage.getItem('inkleaf:last-doc')).toBeTruthy();
  });

  it('filters comments and restores all resolved threads with one undo', async () => {
    await mount();
    await postComment('Please ask @You to check this section.');

    const mentionFilter = host.querySelector<HTMLInputElement>('input[aria-label="Show comments with mentions"]');
    expect(mentionFilter).toBeTruthy();
    await act(async () => mentionFilter?.click());
    expect(bodyText()).toContain('Please ask @You');

    const author = host.querySelector<HTMLSelectElement>('select[aria-label="Filter comments by author"]');
    if (author) typeInto(author, 'You');
    expect(bodyText()).toContain('Please ask @You');

    const resolve = host.querySelector<HTMLButtonElement>('button[aria-label="Resolve comment"]');
    await act(async () => resolve?.click());
    await settle(30);
    expect(host.querySelector('button[aria-label="Reopen comment"]')).toBeTruthy();

    const editingMode = button('Document mode: Editing');
    await act(async () => editingMode?.click());
    const reviewing = [...document.body.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')].find((item) => item.textContent?.includes('Reviewing'));
    await act(async () => reviewing?.click());
    await settle(30);

    const removeResolved = host.querySelector<HTMLButtonElement>('button[aria-label="Delete resolved comments"]');
    await act(async () => removeResolved?.click());
    await settle(30);
    expect(bodyText()).not.toContain('Please ask @You');

    await runPalette('undo', 'Undo');
    await settle(40);
    expect(bodyText()).toContain('Please ask @You');
    expect(host.querySelector('button[aria-label="Reopen comment"]')).toBeTruthy();
  });

  it('makes Reviewing comment-only and Viewing read-only', async () => {
    await mount();
    await runPalette('select all', 'Select all');
    await runPalette('bold', 'Bold');
    const formattedBody = host.querySelector('.ProseMirror')?.innerHTML;
    const mode = button('Document mode: Editing');
    await act(async () => mode?.click());
    const reviewing = [...document.body.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')].find((item) => item.textContent?.includes('Reviewing'));
    await act(async () => reviewing?.click());
    await settle(30);
    expect(host.querySelector('.ProseMirror')?.getAttribute('contenteditable')).toBe('false');
    expect(button('Bold')?.disabled).toBe(true);
    expect(host.querySelector('.statusbar')?.textContent).toContain('Reviewing');
    await runPalette('undo', 'Undo');
    expect(host.querySelector('.ProseMirror')?.innerHTML).toBe(formattedBody);

    const reviewingMode = button('Document mode: Reviewing');
    await act(async () => reviewingMode?.click());
    const viewing = [...document.body.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')].find((item) => item.textContent?.includes('Viewing'));
    await act(async () => viewing?.click());
    await settle(30);
    expect(host.querySelector('.ProseMirror')?.getAttribute('contenteditable')).toBe('false');
    expect(host.querySelector<HTMLInputElement>('.doc-title')?.disabled).toBe(true);
    expect(host.querySelector('.statusbar')?.textContent).toContain('Viewing');
  });

  it('persists the chosen default paste behavior', async () => {
    await mount();
    const pasteOptions = button('Default paste behavior');
    await act(async () => pasteOptions?.click());
    const textOnly = [...document.body.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')].find((item) => item.textContent?.includes('Keep text only'));
    await act(async () => textOnly?.click());
    await settle(20);

    expect(localStorage.getItem('inkleaf:prefs')).toContain('text-only');
    expect(host.querySelector<HTMLButtonElement>('button[aria-label="Default paste behavior"]')?.textContent).toContain('Text only');
  });

  it('opens the local accessibility review from the command palette', async () => {
    await mount();
    await runPalette('accessibility review', 'Accessibility review');
    expect(host.querySelector('.side-pane')?.getAttribute('aria-label')).toBe('Accessibility');
    expect(bodyText()).toContain('local, document-only scan');
    expect(bodyText()).toContain('not a full compliance audit');
  });

  it('keeps the current document open when its local save fails', async () => {
    await mount();
    const currentTitle = host.querySelector<HTMLInputElement>('.doc-title')?.value;
    const originalSetItem = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key: string, value: string) {
      if (key.startsWith('inkleaf:doc:')) throw new Error('quota exceeded');
      return originalSetItem.call(this, key, value);
    });

    await runPalette('new document', 'New document');
    const later = [...document.body.querySelectorAll<HTMLButtonElement>('button')].find((item) => item.textContent?.includes('I’ll do it later'));
    await act(async () => later?.click());
    await settle(60);
    expect(host.querySelector<HTMLInputElement>('.doc-title')?.value).toBe(currentTitle);
    expect(host.querySelector('.save-chip')?.textContent).toContain('Save failed');
  });
});
