import { afterEach, describe, expect, it } from 'vitest';
import { mount, runPalette, unmount } from './helpers';

afterEach(() => unmount());

describe('dialog routing', () => {
  it('uses the reference-specific analysis title instead of the default tool', async () => {
    await mount();
    await runPalette('document analysis', 'Document analysis');
    expect(document.querySelector('.dialog__title')?.textContent).toBe('Document analysis');
    expect(document.querySelector('.dialog__body')?.textContent).toContain('Words');
  });
});
