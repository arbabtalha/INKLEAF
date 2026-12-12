import { describe, expect, it } from 'vitest';
import { htmlToDoc } from '../src/editor/html';
import { analyzeDocumentName, isGenericDocumentName, suggestDocumentName } from '../src/app/docNameSuggestion';

describe('local document name suggestions', () => {
  it('uses the first heading as the strongest title signal', () => {
    const doc = htmlToDoc('<h1>Quarterly product launch plan</h1><p>Other unrelated writing.</p>');
    expect(suggestDocumentName(doc)).toBe('Quarterly Product Launch Plan');
  });

  it('uses distinctive repeated topic words when there is no heading', () => {
    const doc = htmlToDoc('<p>The community garden project needs a watering schedule. The garden team will prepare the watering schedule next week.</p>');
    expect(suggestDocumentName(doc)).toBe('Community Garden Watering Schedule');
  });

  it('waits for ten words without a heading, then refreshes at each ten-word threshold', () => {
    const shortDoc = htmlToDoc('<p>A short note about gardens.</p>');
    expect(analyzeDocumentName(shortDoc).name).toBeNull();
    const tenWords = htmlToDoc('<p>Community gardens need careful planning for water, sunlight, soil, access, and shared tools.</p>');
    const first = analyzeDocumentName(tenWords);
    expect(first.wordCount).toBe(13);
    expect(first.name).toBeTruthy();
    expect(first.revisionKey).toBe('words:1');
    const twentyWords = htmlToDoc('<p>Community gardens need careful planning for water, sunlight, soil, access, and shared tools. Garden members should plan watering schedules and share seasonal planting tasks.</p>');
    expect(analyzeDocumentName(twentyWords).revisionKey).toBe('words:2');
  });

  it('renames from every new heading, even before ten words', () => {
    const doc = htmlToDoc('<h1>Opening thoughts</h1><h2>Research goals</h2><p>One short line.</p>');
    const analysis = analyzeDocumentName(doc);
    expect(analysis.name).toBe('Research Goals');
    expect(analysis.headingCount).toBe(2);
  });

  it('does not suggest a title for an empty page and recognizes generic file names', () => {
    expect(suggestDocumentName(htmlToDoc('<p></p>'))).toBeNull();
    expect(isGenericDocumentName('Unknown document.docx')).toBe(true);
    expect(isGenericDocumentName('Research proposal.docx')).toBe(false);
  });
});
