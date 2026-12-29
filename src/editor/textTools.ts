/*
 * EduPDF-compatible algorithms, expressed as pure TypeScript functions.
 * INKLEAF calls these from ProseMirror transactions; no DOM markup or
 * EduPDF placeholder syntax is stored in a document.
 */

export type CaseMode = 'upper' | 'lower' | 'title' | 'sentence' | 'toggle';

export function smartQuotesAndDashes(input: string): string {
  return input
    .replace(/---/g, '—')
    .replace(/--/g, '—')
    .replace(/"([^"]*)"/g, '“$1”')
    .replace(/([a-zA-Z])'([a-zA-Z])/g, '$1’$2')
    .replace(/'([^']*)'/g, '‘$1’');
}

export function cleanPastedText(input: string): string {
  return input
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .split('\n')
    .map((line) => line.trimEnd())
    .join('\n')
    .trim();
}

export function convertCaseText(input: string, mode: CaseMode): string {
  switch (mode) {
    case 'upper':
      return input.toUpperCase();
    case 'lower':
      return input.toLowerCase();
    case 'title':
      return input.replace(/\w\S*/g, (word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase());
    case 'sentence':
      return input.charAt(0).toUpperCase() + input.slice(1).toLowerCase();
    case 'toggle':
      return input === input.toUpperCase() ? input.toLowerCase() : input.toUpperCase();
  }
}

/** Join non-empty lines inside each paragraph, without joining headings or lists. */
export function joinScatteredLines(input: string): string {
  return input
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .join(' ');
}

export function joinAllShortLines(input: string): string {
  const result: string[] = [];
  let buffer = '';
  const flush = () => {
    if (buffer) result.push(buffer.trim());
    buffer = '';
  };
  for (const line of input.split('\n')) {
    const trimmed = line.trimEnd();
    if (!trimmed) {
      flush();
      result.push('');
    } else if (
      trimmed.length < 60 &&
      !trimmed.startsWith('#') &&
      !trimmed.startsWith('-') &&
      !trimmed.startsWith('*') &&
      !/^\d+\./.test(trimmed) &&
      !trimmed.startsWith('|') &&
      !trimmed.startsWith('[') &&
      !trimmed.startsWith('<<<') &&
      !trimmed.startsWith('>')
    ) {
      buffer += (buffer ? ' ' : '') + trimmed;
    } else {
      flush();
      result.push(trimmed);
    }
  }
  flush();
  return result.join('\n');
}

export function removeDuplicateLines(input: string): { text: string; removed: number } {
  const lines = input.split('\n');
  const seen = new Set<string>();
  const unique = lines.filter((line) => {
    const key = line.trim().toLowerCase();
    if (!key) return true;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return { text: unique.join('\n'), removed: lines.length - unique.length };
}

export function removeDuplicateWords(input: string): { text: string; removed: number } {
  let removed = 0;
  const text = input
    .split('\n')
    .map((line) => {
      const seen = new Set<string>();
      const words = line.split(' ').filter((word) => {
        const key = word.toLowerCase().replace(/[^a-z0-9]/g, '');
        if (!key) return true;
        if (seen.has(key)) {
          removed += 1;
          return false;
        }
        seen.add(key);
        return true;
      });
      return words.join(' ');
    })
    .join('\n');
  return { text, removed };
}

export interface RepeatedPhrase {
  text: string;
  count: number;
}

export function scanRepeatedPhrases(input: string): RepeatedPhrase[] {
  const sentences = input
    .split(/(?<=[.!?۔])\s+/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.split(/\s+/).length >= 8);
  const counts = new Map<string, number>();
  for (const sentence of sentences) counts.set(sentence, (counts.get(sentence) ?? 0) + 1);
  return [...counts.entries()]
    .filter(([, count]) => count >= 3)
    .map(([text, count]) => ({ text, count }));
}

export function applyRepeatedPhraseShortening(input: string, phrases: readonly RepeatedPhrase[]): { text: string; replaced: number } {
  let text = input;
  let replaced = 0;
  phrases.forEach((phrase, index) => {
    const escaped = phrase.text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const expression = new RegExp(escaped, 'g');
    let firstSeen = false;
    text = text.replace(expression, () => {
      if (!firstSeen) {
        firstSeen = true;
        return phrase.text;
      }
      replaced += 1;
      return `*(see note ${index + 1} above)*`;
    });
  });
  return { text, replaced };
}

export interface FindRule {
  find: string;
  replace: string;
}

export function runBatchFindReplace(input: string, rules: readonly FindRule[]): { text: string; replacements: number; rules: number } {
  let text = input;
  let replacements = 0;
  const active = rules.filter((rule) => rule.find.trim());
  for (const rule of active) {
    const escaped = rule.find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const expression = new RegExp(escaped, 'g');
    replacements += (text.match(expression) ?? []).length;
    text = text.replace(expression, rule.replace);
  }
  return { text, replacements, rules: active.length };
}

export function getDeleteTerms(raw: string): string[] {
  return raw.split('\n').map((line) => line.trim()).filter(Boolean);
}

export interface DeletePreviewRow {
  term: string;
  matches: number;
}

export function previewDeleteWords(input: string, rawTerms: string, caseSensitive = false): { rows: DeletePreviewRow[]; total: number } {
  const rows = getDeleteTerms(rawTerms).map((term) => {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const expression = new RegExp(escaped, caseSensitive ? 'g' : 'gi');
    return { term, matches: (input.match(expression) ?? []).length };
  });
  return { rows, total: rows.reduce((sum, row) => sum + row.matches, 0) };
}

export function runDeleteWords(input: string, rawTerms: string, caseSensitive = false): { text: string; deleted: number } {
  let text = input;
  let deleted = 0;
  for (const term of getDeleteTerms(rawTerms)) {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const expression = new RegExp(escaped, caseSensitive ? 'g' : 'gi');
    deleted += (text.match(expression) ?? []).length;
    text = text.replace(expression, '');
  }
  return { text, deleted };
}

export function autoFormatHeadingsText(input: string): { text: string; count: number } {
  const lines = input.split('\n');
  let count = 0;
  const chapter = /^(chapter|unit|lesson|topic|باب|سبق)\s+\d+/i;
  const section = /^(section|part|حصہ)\s+\d+/i;
  for (let index = 0; index < lines.length; index += 1) {
    const raw = lines[index];
    const text = raw.trim();
    if (!text || text.startsWith('#') || text.startsWith('|') || text.startsWith('<<<') || text.startsWith('[')) continue;
    const previousBlank = index === 0 || !lines[index - 1].trim();
    const nextBlank = index === lines.length - 1 || !lines[index + 1].trim();
    const allCaps = /^[A-Z0-9 ,.'\-:&]{4,60}$/.test(text) && /[A-Z]/.test(text) && text === text.toUpperCase();
    const standalone = previousBlank && nextBlank && text.length <= 70 && !/[.?!,;]$/.test(text);
    if (chapter.test(text)) {
      lines[index] = `# ${text}`;
      count += 1;
    } else if (section.test(text) || (allCaps && standalone)) {
      lines[index] = `## ${text}`;
      count += 1;
    }
  }
  return { text: lines.join('\n'), count };
}

export function parseKeywordList(raw: string): string[] {
  return raw.split(',').map((word) => word.trim()).filter(Boolean).map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
}

export function runKeywordHeadingConverterText(
  input: string,
  h1: string,
  h2: string,
  h3: string,
): { text: string; count: number } {
  const groups = [parseKeywordList(h1), parseKeywordList(h2), parseKeywordList(h3)];
  const expressions = groups.map((words) =>
    words.length ? new RegExp(`^(${[...words].sort((a, b) => b.length - a.length).join('|')})\\b`, 'i') : null,
  );
  if (!expressions.some(Boolean)) return { text: input, count: 0 };
  let count = 0;
  const lines = input.split('\n').map((raw) => {
    const text = raw.replace(/^#{1,3}\s+/, '').trim();
    if (!text || text.startsWith('|') || text.startsWith('<<<') || text.startsWith('[')) return raw;
    const level = expressions.findIndex((expression) => expression?.test(text));
    if (level < 0) return raw;
    count += 1;
    return `${'#'.repeat(level + 1)} ${text}`;
  });
  return { text: lines.join('\n'), count };
}

export function fixHeadingHierarchyText(input: string): { text: string; fixed: number } {
  let lastLevel = 0;
  let fixed = 0;
  const lines = input.split('\n').map((line) => {
    const match = line.match(/^(#{1,3})\s+(.*)$/);
    if (!match) return line;
    let level = match[1].length;
    if (level > lastLevel + 1) {
      level = lastLevel + 1;
      fixed += 1;
    }
    lastLevel = level;
    return `${'#'.repeat(level)} ${match[2]}`;
  });
  return { text: lines.join('\n'), fixed };
}

export function autoCapitalizeSentencesText(input: string): { text: string; count: number } {
  let count = 0;
  const lines = input.split('\n').map((line) => {
    if (!line.trim() || /^(?:#|\||<<<)/.test(line.trim())) return line;
    return line.replace(/(^\s*|[.!?۔]\s+)([a-z])/g, (_match, prefix: string, letter: string) => {
      count += 1;
      return prefix + letter.toUpperCase();
    });
  });
  return { text: lines.join('\n'), count };
}

export function autoNormalizeListsText(input: string, targetSymbol = '•'): { text: string; count: number } {
  let count = 0;
  const lines = input.split('\n').map((line) => {
    const match = line.match(/^(\s*)([-*•]|\d+[\.\)]|[a-zA-Z][\.\)])\s+(.*)$/);
    if (!match) return line;
    count += 1;
    return `${match[1]}${targetSymbol} ${match[3]}`;
  });
  return { text: lines.join('\n'), count };
}

export function autoFixParagraphSpacingText(input: string): { text: string; changed: boolean } {
  const text = input
    .replace(/\n{3,}/g, '\n\n')
    .replace(/([^\n])\n(#{1,3} )/g, '$1\n\n$2')
    .replace(/(^#{1,3} .+)\n([^\n#])/gm, '$1\n\n$2');
  return { text, changed: text !== input };
}

export function polishText(input: string): { text: string; changes: string[] } {
  const changes: string[] = [];
  let text = input;
  const before = text;
  text = smartQuotesAndDashes(text);
  if (text !== before) changes.push('Smart quotes & dashes');
  const beforeJoin = text;
  text = joinAllShortLines(text);
  if (text !== beforeJoin) changes.push('Joined scattered lines into paragraphs');
  const beforeDuplicate = text;
  text = text.replace(/\b(\w+)([ \t]+\1)+\b/gi, '$1');
  if (text !== beforeDuplicate) changes.push('Removed duplicate adjacent words');
  const beforeBlank = text;
  text = text.replace(/\n{3,}/g, '\n\n');
  if (text !== beforeBlank) changes.push('Collapsed extra blank lines');
  const beforeTrim = text;
  text = text.split('\n').map((line) => line.replace(/[ \t]+$/, '')).join('\n');
  if (text !== beforeTrim) changes.push('Trimmed trailing spaces');
  return { text, changes };
}

export function removeParagraphNumbersText(input: string): { text: string; removed: number } {
  let removed = 0;
  const text = input.split('\n').map((line) => {
    if (!/^\(\d+\)\s/.test(line.trim())) return line;
    removed += 1;
    return line.replace(/^(\s*)\(\d+\)\s/, '$1');
  }).join('\n');
  return { text, removed };
}

export function toRoman(input: number): string {
  const map: [number, string][] = [
    [1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'],
    [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I'],
  ];
  let number = Math.max(0, Math.floor(input));
  let result = '';
  for (const [value, symbol] of map) {
    while (number >= value) {
      result += symbol;
      number -= value;
    }
  }
  return result.toLowerCase();
}

export function autoNumberLinesText(input: string, style: 'numeric' | 'roman' | 'alpha' = 'numeric'): string {
  const counters = [0, 0, 0, 0];
  return input.split('\n').map((line) => {
    const indentation = line.match(/^(\s*)/)?.[1].length ?? 0;
    const depth = Math.min(3, Math.floor(indentation / 2));
    counters[depth] += 1;
    for (let index = depth + 1; index < 4; index += 1) counters[index] = 0;
    const trimmed = line.trimStart();
    if (!trimmed) return '';
    let label: string;
    if (style === 'numeric') label = counters.slice(0, depth + 1).filter(Boolean).join('.');
    else if (style === 'roman') label = toRoman(counters[depth]).toUpperCase() || String(counters[depth]);
    else {
      const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
      const lower = 'abcdefghijklmnopqrstuvwxyz';
      const alphabet = depth % 2 === 0 ? letters : lower;
      label = alphabet[counters[depth] - 1] ?? String(counters[depth]);
    }
    return `${'  '.repeat(depth)}${label}. ${trimmed}`;
  }).join('\n');
}

export interface DocumentStats {
  words: number;
  characters: number;
  sentences: number;
  paragraphs: number;
  estimatedPages: number;
  readingMinutes: number;
}

export function documentStats(input: string, words?: number, paragraphs?: number, measuredPages?: number): DocumentStats {
  const clean = input.replace(/\[\[note:[^\]]*\]\]/gi, '');
  const trimmed = clean.trim();
  const wordCount = words ?? (trimmed ? trimmed.split(/\s+/).filter(Boolean).length : 0);
  const sentenceMatches = clean.match(/[^.!?]+[.!?]+/g) ?? [];
  const sentences = Math.max(sentenceMatches.length, trimmed ? 1 : 0);
  const paragraphCount = paragraphs ?? clean.split('\n').filter((line) => {
    const text = line.trim();
    return text && !text.startsWith('#') && !text.startsWith('|') && !text.startsWith('-') && !/^\d+\.\s/.test(text) && text !== '---' && !text.startsWith('<<<');
  }).length;
  return {
    words: wordCount,
    characters: clean.length,
    sentences,
    paragraphs: paragraphCount,
    estimatedPages: Math.max(0, measuredPages ?? Math.ceil(wordCount / 400)),
    readingMinutes: Math.ceil(wordCount / 200),
  };
}

export function countSyllables(input: string): number {
  let word = input.toLowerCase().replace(/[^a-z]/g, '');
  if (!word) return 0;
  if (word.length <= 3) return 1;
  word = word.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '');
  word = word.replace(/^y/, '');
  return word.match(/[aeiouy]{1,2}/g)?.length ?? 1;
}

export function fleschScore(words: readonly string[], sentences: number): number | null {
  if (!words.length || !sentences) return null;
  const totalSyllables = words.reduce((sum, word) => sum + countSyllables(word), 0);
  const score = 206.835 - 1.015 * (words.length / sentences) - 84.6 * (totalSyllables / words.length);
  return Math.max(0, Math.min(100, Math.round(score)));
}

const STOP_WORDS = new Set('a an and are as at be been but by can could did do does for from had has have he her his how i if in into is it its me my no not of on or our she should so than that the their them then there these they this those to too under up was we were what when where which who will with would you your'.split(' '));

export function analyzeWordFrequency(input: string): [string, number][] {
  const words = input.toLowerCase().match(/[a-z']+/g) ?? [];
  const frequencies = new Map<string, number>();
  for (const word of words) {
    if (word.length < 3 || STOP_WORDS.has(word)) continue;
    frequencies.set(word, (frequencies.get(word) ?? 0) + 1);
  }
  return [...frequencies.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 10);
}

export interface NamedTerm {
  term: string;
  count: number;
}

export function scanBoldTerms(input: string): NamedTerm[] {
  const frequencies = new Map<string, NamedTerm>();
  for (const match of input.matchAll(/\*\*([^*\n]+)\*\*/g)) {
    const term = match[1].trim();
    if (!term || term.length > 40) continue;
    const key = term.toLowerCase();
    const existing = frequencies.get(key);
    if (existing) existing.count += 1;
    else frequencies.set(key, { term, count: 1 });
  }
  return [...frequencies.values()].sort((a, b) => a.term.localeCompare(b.term));
}

const COMMON_NON_ABBREVIATIONS = new Set(['THE', 'AND', 'FOR', 'THAT', 'WITH', 'FROM', 'THIS', 'HAVE', 'WERE', 'THEY', 'THEIR', 'THERE', 'WHICH', 'WOULD', 'COULD', 'SHOULD', 'ABOUT', 'AFTER', 'BEFORE', 'WHERE', 'WHILE', 'WHEN', 'INTO', 'ONTO']);

export function scanAbbreviations(input: string): NamedTerm[] {
  const frequencies = new Map<string, number>();
  for (const match of input.matchAll(/\b[A-Z]{2,}[A-Z0-9]*\b/g)) {
    const term = match[0];
    if (COMMON_NON_ABBREVIATIONS.has(term) || term.length > 12) continue;
    frequencies.set(term, (frequencies.get(term) ?? 0) + 1);
  }
  return [...frequencies.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([term, count]) => ({ term, count }));
}

export interface Mcq {
  question: string;
  a: string;
  b: string;
  c: string;
  d: string;
}

/** Parse numbered/Q-prefixed questions and A–D options without HTML. */
export function parsePastedMCQs(input: string): Mcq[] {
  const blocks = input.trim().split(/\n\s*\n|\n(?=(?:Q\d+|[1-9]\d*)[.)])/i);
  const results: Mcq[] = [];
  for (const block of blocks) {
    const lines = block.split('\n').map((line) => line.trim()).filter(Boolean);
    if (!lines.length) continue;
    const question = lines[0].replace(/^(?:Q\d+|[1-9]\d*)[.):\s]+/i, '').trim();
    const rest = lines.slice(1).join(' ');
    const option = (letter: string): string => {
      const expression = new RegExp(`(?:^|\\s)\\(?${letter}[.)]\\s*([\\s\\S]*?)(?=\\s*\\(?[ABCD][.)]|$)`, 'i');
      return rest.match(expression)?.[1].trim() ?? '';
    };
    if (question) results.push({ question, a: option('A'), b: option('B'), c: option('C'), d: option('D') });
  }
  return results;
}

export function generateFillBlanks(input: string, mode: 'auto' | 'marked' = 'auto', random: () => number = Math.random): string {
  const text = input.trim();
  if (mode === 'marked') return text.replace(/\[([^\]]+)\]/g, (_match, word: string) => '_'.repeat(Math.max(word.length, 8)));
  const stop = new Set('the and that this with from have been were they their there which would could should about after before where while when into onto'.split(' '));
  const candidates = new Set<string>();
  for (const word of text.split(/\s+/)) {
    const clean = word.replace(/[^\w]/g, '');
    if (clean.length > 5 && !stop.has(clean.toLowerCase())) candidates.add(word);
  }
  let count = 0;
  return text.replace(/\b(\w{6,})\b/g, (word) => {
    if (count < 8 && candidates.has(word) && random() > 0.4) {
      count += 1;
      return '_'.repeat(Math.max(word.length, 8));
    }
    return word;
  });
}

/** RFC-style delimited parser, including quoted delimiters and escaped quotes. */
export function parseSheetDelimited(text: string, delimiter = ','): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (quoted) {
      if (character === '"') {
        if (text[index + 1] === '"') {
          field += '"';
          index += 1;
        } else quoted = false;
      } else field += character;
    } else if (character === '"') quoted = true;
    else if (character === delimiter) {
      row.push(field);
      field = '';
    } else if (character === '\r') {
      // CRLF is handled by the following LF. A lone CR is also a valid row
      // delimiter in CSV files exported by older spreadsheet programs.
      if (text[index + 1] !== '\n') {
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
      }
    } else if (character === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += character;
  }
  if (field.length || row.length) {
    row.push(field);
    rows.push(row);
  }
  if (rows.length && rows[rows.length - 1].length === 1 && rows[rows.length - 1][0] === '') rows.pop();
  return rows;
}

export function normalizeGrid(grid: readonly (readonly string[])[]): string[][] {
  const columns = Math.max(1, ...grid.map((row) => row.length));
  return grid.map((row) => [...row, ...Array.from({ length: columns - row.length }, () => '')]);
}

export function escapeCsvCell(value: unknown): string {
  let text = value == null ? '' : String(value);
  // Spreadsheet programs interpret these prefixes as formulas. Keep the data
  // inert when a sheet is opened in Excel or another spreadsheet application.
  if (/^[=+\-@]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function sheetToCSV(data: readonly (readonly unknown[])[]): string {
  return data.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
}

export function colLabel(index: number): string {
  let label = '';
  let value = index + 1;
  while (value > 0) {
    const remainder = (value - 1) % 26;
    label = String.fromCharCode(65 + remainder) + label;
    value = Math.floor((value - 1) / 26);
  }
  return label;
}

export function hexToHsl(input: string): [number, number, number] {
  let hex = input.replace('#', '');
  if (hex.length === 3) hex = hex.split('').map((character) => character + character).join('');
  if (!/^[\da-f]{6}$/i.test(hex)) return [0, 0, 0];
  const red = parseInt(hex.slice(0, 2), 16) / 255;
  const green = parseInt(hex.slice(2, 4), 16) / 255;
  const blue = parseInt(hex.slice(4, 6), 16) / 255;
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const lightness = (max + min) / 2;
  const delta = max - min;
  let hue = 0;
  let saturation = 0;
  if (delta) {
    saturation = lightness > 0.5 ? delta / (2 - max - min) : delta / (max + min);
    if (max === red) hue = (green - blue) / delta + (green < blue ? 6 : 0);
    else if (max === green) hue = (blue - red) / delta + 2;
    else hue = (red - green) / delta + 4;
    hue *= 60;
  }
  return [hue, saturation * 100, lightness * 100];
}

export function hslToHex(hue: number, saturation: number, lightness: number): string {
  const h = ((hue % 360) + 360) % 360;
  const s = saturation / 100;
  const l = lightness / 100;
  const chroma = (1 - Math.abs(2 * l - 1)) * s;
  const x = chroma * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - chroma / 2;
  let rgb: [number, number, number] = [0, 0, 0];
  if (h < 60) rgb = [chroma, x, 0];
  else if (h < 120) rgb = [x, chroma, 0];
  else if (h < 180) rgb = [0, chroma, x];
  else if (h < 240) rgb = [0, x, chroma];
  else if (h < 300) rgb = [x, 0, chroma];
  else rgb = [chroma, 0, x];
  const component = (value: number) => Math.round((value + m) * 255).toString(16).padStart(2, '0');
  return `#${component(rgb[0])}${component(rgb[1])}${component(rgb[2])}`;
}

export interface PaletteColor {
  hex: string;
  label: string;
}

export function generateColorPalette(base: string): PaletteColor[] {
  const [hue, saturation, lightness] = hexToHsl(base);
  return [
    { hex: base, label: 'Base' },
    { hex: hslToHex(hue, saturation, Math.min(lightness + 22, 92)), label: 'Light' },
    { hex: hslToHex(hue, saturation, Math.max(lightness - 22, 8)), label: 'Dark' },
    { hex: hslToHex((hue + 30) % 360, saturation, lightness), label: 'Analog +30°' },
    { hex: hslToHex((hue + 180) % 360, saturation, lightness), label: 'Complement' },
  ];
}

export function buildPageNumberLabel(page: number, style: 'arabic' | 'roman' | 'none' | 'custom', custom = ''): string {
  if (style === 'none') return '';
  if (style === 'roman') return `— ${toRoman(page)} —`;
  if (style === 'custom') return `— ${custom ? custom + page : page} —`;
  return `— ${page} —`;
}
