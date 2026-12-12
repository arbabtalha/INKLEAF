import { describe, expect, it } from 'vitest';
import { TEMPLATES } from '../src/editor/templates';
import { filterTemplates, templateInitial } from '../src/editor/templateSearch';

describe('the searchable template library', () => {
  it('contains exactly 100 uniquely identified templates with editable document content', () => {
    expect(TEMPLATES).toHaveLength(100);
    expect(new Set(TEMPLATES.map((template) => template.id)).size).toBe(100);

    for (const template of TEMPLATES) {
      expect(template.name.trim(), `${template.id} has a name`).not.toBe('');
      expect(template.description.trim(), `${template.id} has a description`).not.toBe('');
      expect(template.keywords.length, `${template.id} has search terms`).toBeGreaterThan(0);
      const document = template.build();
      expect(document.doc.type.name).toBe('doc');
      expect(document.doc.childCount, `${template.id} has starter content`).toBeGreaterThan(0);
      expect(document.suggestedName).not.toBe('');
    }
  });

  it('finds templates by title, related topic terms, category, and partial words', () => {
    expect(filterTemplates(TEMPLATES, { query: 'annual report' }).map(({ id }) => id)).toContain('annual-report');
    expect(filterTemplates(TEMPLATES, { query: 'assessment' }).map(({ id }) => id)).toContain('lesson-plan');
    expect(filterTemplates(TEMPLATES, { query: 'urdu' }).some(({ id }) => id === 'urdu-meeting-notes')).toBe(true);
    expect(filterTemplates(TEMPLATES, { query: 'invoic' }).map(({ id }) => id)).toContain('invoice');
    expect(filterTemplates(TEMPLATES, { query: 'résumé' }).map(({ id }) => id)).toContain('resume');
    expect(filterTemplates(TEMPLATES, { category: 'Education & Research' })).toHaveLength(12);
    expect(filterTemplates(TEMPLATES, { query: 'zz-not-a-real-topic' })).toHaveLength(0);
  });

  it('browses by the first A–Z letter while keeping non-Latin titles accessible in All', () => {
    const cTemplates = filterTemplates(TEMPLATES, { letter: 'C' });
    expect(cTemplates.length).toBeGreaterThan(0);
    expect(cTemplates.every((template) => templateInitial(template.name) === 'C')).toBe(true);
    expect(templateInitial('اردو خط')).toBeNull();
    expect(filterTemplates(TEMPLATES, { query: 'اردو' }).some(({ id }) => id === 'urdu')).toBe(true);
  });
});
