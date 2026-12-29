import { describe, expect, it } from 'vitest';
import * as XLSX from '@e965/xlsx';
import {
  analyzeWordFrequency,
  colLabel,
  convertCaseText,
  documentStats,
  fleschScore,
  generateColorPalette,
  generateFillBlanks,
  hexToHsl,
  hslToHex,
  normalizeGrid,
  parsePastedMCQs,
  parseSheetDelimited,
  sheetToCSV,
  smartQuotesAndDashes,
} from '../src/editor/textTools';
import { createTableNode } from '../src/editor/documentTools';
import { docToHtml, htmlToDoc } from '../src/editor/html';
import { schema } from '../src/editor/schema';

describe('EduPDF algorithms and local sheet support', () => {
  it('keeps text transformations deterministic and preserves case options', () => {
    expect(smartQuotesAndDashes('He said "hello" -- it\'s fine')).toBe('He said “hello” — it’s fine');
    expect(convertCaseText('hELLO world', 'title')).toBe('Hello World');
    expect(convertCaseText('hELLO world', 'sentence')).toBe('Hello world');
    const stats = documentStats('One sentence. Another sentence!\n\nA paragraph.');
    expect(stats.sentences).toBeGreaterThanOrEqual(2);
    expect(stats.words).toBeGreaterThan(0);
    expect(fleschScore(['simple', 'words'], 1)).not.toBeNull();
    expect(analyzeWordFrequency('alpha alpha beta gamma')).toContainEqual(['alpha', 2]);
  });

  it('parses quoted, CR-only and multi-cell delimited data', () => {
    expect(parseSheetDelimited('Name,Note\r\n"Ada, A.","line 1\nline 2"\r\n"Say ""hi""",ok')).toEqual([
      ['Name', 'Note'],
      ['Ada, A.', 'line 1\nline 2'],
      ['Say "hi"', 'ok'],
    ]);
    expect(parseSheetDelimited('a,b\rc,d\r')).toEqual([['a', 'b'], ['c', 'd']]);
    expect(normalizeGrid([['a'], ['b', 'c']])).toEqual([['a', ''], ['b', 'c']]);
    expect(colLabel(26)).toBe('AA');
  });

  it('escapes formula-like CSV cells and quotes delimiters', () => {
    expect(sheetToCSV([['=1+1', '+cmd', '-2', '@SUM(A1)', 'a,b', 'say "hi"']])).toBe("'=1+1,'+cmd,'-2,'@SUM(A1),\"a,b\",\"say \"\"hi\"\"\"");
  });

  it('round-trips a workbook through the installed local SheetJS engine', () => {
    const source = [['Name', 'Value'], ['Alpha', '2'], ['Beta', '3']];
    const sheet = XLSX.utils.aoa_to_sheet(source);
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, 'Data');
    const bytes = XLSX.write(book, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
    const reopened = XLSX.read(new Uint8Array(bytes), { type: 'array' });
    expect(reopened.SheetNames).toEqual(['Data']);
    expect(XLSX.utils.sheet_to_json(reopened.Sheets.Data, { header: 1, raw: false, defval: '' })).toEqual(source);
  });

  it('generates palette colours and native table style attributes', () => {
    const palette = generateColorPalette('#0b6b63');
    expect(palette).toHaveLength(5);
    expect(palette[0].hex).toBe('#0b6b63');
    expect(hslToHex(...hexToHsl('#0b6b63'))).toBe('#0b6b63');
    const table = createTableNode([['A', 'B'], ['1', '2']], true, 'striped');
    expect(table.attrs.style).toBe('striped');
    expect(docToHtml(schema.nodes.doc.create(null, [table]))).toContain('data-table-style="striped"');
  });

  it('uses native blocks for MCQs and marked blanks rather than EduPDF markup', () => {
    const questions = parsePastedMCQs('Q1. What is 2 + 2?\n(A) 3 (B) 4 (C) 5 (D) 6');
    expect(questions).toHaveLength(1);
    expect(questions[0].b).toBe('4');
    expect(generateFillBlanks('The [photosynthesis] process', 'marked')).toContain('________');
    expect(generateFillBlanks('The [photosynthesis] process', 'marked')).not.toContain('[photosynthesis]');
  });

  it('round-trips the new native block attributes through HTML', () => {
    const doc = schema.nodes.doc.create(null, [
      schema.nodes.callout.create({ variant: 'tip' }, schema.nodes.paragraph.create(null, schema.text('Remember this'))),
      schema.nodes.equation.create({ number: 2 }, schema.text('E = mc²')),
      schema.nodes.paragraph.create({ firstLineIndent: true, numberLabel: '(1)' }, schema.text('Numbered paragraph')),
    ]);
    const reopened = htmlToDoc(docToHtml(doc));
    expect(reopened.textContent).toContain('Remember this');
    expect(reopened.child(1).type.name).toBe('equation');
    expect(reopened.child(1).textContent).toBe('E = mc²');
    expect(reopened.lastChild?.attrs.firstLineIndent).toBe(true);
    expect(reopened.lastChild?.attrs.numberLabel).toBe('(1)');
  });
});

