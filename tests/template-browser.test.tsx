import { afterEach, describe, expect, it } from 'vitest';
import { clickText, mount, settle, typeInto, unmount } from './helpers';

afterEach(() => unmount());

describe('template browser', () => {
  it('searches the full collection, filters by topic/category/letter, and opens the selected template', async () => {
    await mount();
    await clickText('Templates', '.start-nav-button');
    await settle(30);

    expect(document.body.querySelectorAll('.template-card')).toHaveLength(100);

    const search = document.body.querySelector<HTMLInputElement>('#template-search-input');
    expect(search).toBeTruthy();
    if (!search) return;
    typeInto(search, 'unfindable topic xyz');
    await settle(25);
    expect(document.body.querySelector('.template-empty')).toBeTruthy();
    await clickText('Show all 100 templates');
    await settle(25);
    expect(document.body.querySelectorAll('.template-card')).toHaveLength(100);

    typeInto(search, 'assessment');
    await settle(25);
    expect(document.body.querySelectorAll('.template-card')).toHaveLength(1);
    expect(document.body.querySelector('.template-card')?.textContent).toContain('Lesson plan');

    typeInto(search, 'lesson plan');
    await settle(25);
    expect([...document.body.querySelectorAll('.template-card')].some((card) => card.textContent?.includes('Lesson plan'))).toBe(true);

    typeInto(search, '');
    const category = document.body.querySelector<HTMLSelectElement>('[aria-label="Filter templates by category"]');
    expect(category).toBeTruthy();
    if (!category) return;
    typeInto(category, 'Education & Research');
    await settle(25);
    expect(document.body.querySelectorAll('.template-card')).toHaveLength(12);

    const letterA = document.body.querySelector<HTMLButtonElement>('[aria-label="Templates starting with A"]');
    expect(letterA?.disabled).toBe(false);
    await clickText('A', '.template-alphabet__key');
    expect(document.body.querySelectorAll('.template-card')).toHaveLength(1);
    expect(document.body.querySelector('.template-card')?.textContent).toContain('Assignment brief');

    await clickText('Use Assignment brief', '.dialog__foot button');
    await settle(240);
    expect(document.body.querySelector('.start-name-dialog')).toBeTruthy();
    expect(document.body.querySelector<HTMLInputElement>('#start-document-name')?.value).toBe('');
    expect(document.body.querySelector<HTMLInputElement>('#start-document-name')?.placeholder).toBe('Document name');
  });
});
