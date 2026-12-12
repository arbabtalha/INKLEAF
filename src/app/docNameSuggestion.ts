import type { Node as PMNode } from 'prosemirror-model';

const STOP_WORDS = new Set(`
a an and are as at be been by can did do for from had has have he her here hers him his how i if in into is it its just may me my of on or our ours she so than that the their them then there these they this to was we were what when where which who will with would you your
about after all also any because before being but could each few get got more most other out over same some such very while within without
`.trim().split(/\s+/));

const GENERIC_NAME = /^(?:untitled(?: document)?|unknown document|document(?:\s+\d{4}[-. ]\d{2}[-. ]\d{2})?|new document|blank document)$/i;
const WORD_RE = /[\p{L}\p{N}][\p{L}\p{N}'’_-]*/gu;

export interface DocumentNameAnalysis {
  name: string | null;
  headingCount: number;
  wordCount: number;
  /** Changes once for each heading update and once per additional ten words. */
  revisionKey: string | null;
}

export function isGenericDocumentName(name: string): boolean {
  return GENERIC_NAME.test(name.trim().replace(/\.(?:docx?|txt|md|markdown|html|inkleaf)$/i, ''));
}

function cleanCandidate(value: string): string {
  return value
    .replace(/\s+/g, ' ')
    .replace(/[\u0000-\u001f<>:"/\\|?*]+/g, ' ')
    .replace(/^[\p{P}\p{S}\s]+|[\p{P}\p{S}\s]+$/gu, '')
    .slice(0, 72)
    .trim();
}

function titleCase(value: string): string {
  return value.replace(/[\p{L}\p{N}][\p{L}\p{N}'’_-]*/gu, (word) => {
    const first = word.charAt(0);
    return first.toLocaleUpperCase() + word.slice(1);
  });
}

/**
 * Content-only title analysis. A non-generic heading is enough to name a file;
 * without a heading, the analyzer waits until the document has ten words. Its
 * revision key changes for each new/edited final heading and every ten-word
 * threshold, so automatic titles can refresh without firing for every key.
 */
export function analyzeDocumentName(doc: PMNode): DocumentNameAnalysis {
  const blocks: { text: string; isHeading: boolean }[] = [];
  doc.descendants((node) => {
    if (node.isTextblock) {
      const text = node.textContent.trim();
      if (text) blocks.push({ text, isHeading: node.type.name === 'heading' });
    }
    return true;
  });

  const text = blocks.map((block) => block.text).join(' ').slice(0, 12000);
  const wordCount = text.match(WORD_RE)?.length ?? 0;
  const headings = blocks.filter((block) => block.isHeading).map((block) => block.text);
  const headingCount = headings.length;
  const finalHeading = headings.at(-1) ?? '';
  const wordBucket = Math.floor(wordCount / 10);

  if (finalHeading) {
    const cleaned = cleanCandidate(finalHeading);
    if (cleaned && !isGenericDocumentName(cleaned)) {
      return {
        name: titleCase(cleaned),
        headingCount,
        wordCount,
        revisionKey: `heading:${headingCount}:${finalHeading}:words:${wordBucket}`,
      };
    }
  }

  if (wordCount < 10) return { name: null, headingCount, wordCount, revisionKey: null };

  const words = text.match(WORD_RE) ?? [];
  const meaningful = words
    .map((word, index) => ({ word, index, key: word.toLocaleLowerCase() }))
    .filter(({ key }) => key.length > 2 && !STOP_WORDS.has(key) && !/^\d+$/.test(key));
  if (!meaningful.length) return { name: null, headingCount, wordCount, revisionKey: null };

  const frequency = new Map<string, number>();
  for (const { key } of meaningful) frequency.set(key, (frequency.get(key) ?? 0) + 1);
  const ranked = [...frequency.entries()]
    .map(([key, count]) => ({ key, count, first: meaningful.findIndex((item) => item.key === key) }))
    .sort((a, b) => b.count - a.count || a.first - b.first)
    .slice(0, 4)
    .sort((a, b) => a.first - b.first)
    .map(({ key }) => meaningful.find((item) => item.key === key)?.word ?? key);

  const candidate = cleanCandidate(ranked.join(' '));
  if (!candidate || isGenericDocumentName(candidate)) return { name: null, headingCount, wordCount, revisionKey: null };
  return { name: titleCase(candidate), headingCount, wordCount, revisionKey: `words:${wordBucket}` };
}

export function suggestDocumentName(doc: PMNode): string | null {
  return analyzeDocumentName(doc).name;
}
