import { describe, expect, it } from 'vitest';
import { htmlToDoc } from '../src/editor/html';
import { defaultMeta } from '../src/editor/docMeta';
import { buildDocx } from '../src/io/exportDocx';
import { toMarkdown, toPlainText } from '../src/io/exportText';
import { importFile } from '../src/io/import';
import { docJson, listDocs, loadDoc, makeId, saveDoc, saveVersion, listVersions } from '../src/lib/storage';

const SAMPLE = `
<h1>Quarterly report</h1>
<p class="doc-p doc-p--caption">Operations · Q1 2026</p>
<p>Revenue grew by <strong>eleven per cent</strong> and costs stayed inside the envelope.</p>
<h2>Performance</h2>
<table><tbody>
<tr><th><p>Line</p></th><th><p>Target</p></th><th><p>Actual</p></th></tr>
<tr><td><p>Support</p></td><td><p>100</p></td><td><p>108</p></td></tr>
</tbody></table>
<ul><li>First point</li><li>Second point</li></ul>
<blockquote><p>Write first.</p></blockquote>
`;

describe('document IO', () => {
  it('writes Markdown and plain text with structure intact', () => {
    const doc = htmlToDoc(SAMPLE);
    const meta = defaultMeta({ endnotes: [{ id: 1, text: 'A note' }] });
    const md = toMarkdown(doc, meta);
    expect(md).toContain('# Quarterly report');
    expect(md).toContain('## Performance');
    expect(md).toContain('| Line |');
    expect(md).toContain('- First point');
    expect(md).toContain('Notes');
    expect(md).toContain('1. A note');

    const text = toPlainText(doc, meta);
    expect(text).toContain('Quarterly report');
    expect(text).toContain('Support');
    expect(text).toContain('A note');
    expect(text).not.toContain('<h1>');
  });

  it('builds a real .docx package', async () => {
    const doc = htmlToDoc(SAMPLE);
    const blob = await buildDocx({ doc, meta: defaultMeta(), name: 'Quarterly report' });
    expect(blob.size).toBeGreaterThan(4000);
    const bytes = new Uint8Array(await blob.arrayBuffer());
    expect(bytes[0]).toBe(0x50);
    expect(bytes[1]).toBe(0x4b);
  });

  it('round-trips a document through .docx', async () => {
    const blob = await buildDocx({ doc: htmlToDoc(SAMPLE), meta: defaultMeta(), name: 'Round trip' });
    const imported = await importFile(
      new File([blob], 'round-trip.docx', {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      }),
    );
    expect(imported.doc.textContent).toContain('Quarterly report');
    expect(imported.doc.textContent).toContain('Support');
    expect(imported.doc.textContent).toContain('Write first.');
  });

  it('reopens its own .inkleaf format', async () => {
    const payload = {
      format: 'inkleaf',
      version: 1,
      name: 'Native copy',
      doc: docJson(htmlToDoc(SAMPLE)),
      meta: defaultMeta({ footer: 'Native' }),
    };
    const imported = await importFile(new File([JSON.stringify(payload)], 'native.inkleaf', { type: 'application/json' }));
    expect(imported.name).toBe('Native copy');
    expect(imported.meta.footer).toBe('Native');
    expect(imported.doc.textContent).toContain('Quarterly report');
  });

  it('imports Markdown and plain text', async () => {
    const markdown = await importFile(new File([SAMPLE.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()], 'notes.md', { type: 'text/markdown' }));
    expect(markdown.name).toBe('notes');
    expect(markdown.doc.textContent).toContain('Quarterly report');

    const text = await importFile(new File(['First line\n\nSecond paragraph'], 'letter.txt', { type: 'text/plain' }));
    expect(text.doc.textContent).toContain('Second paragraph');
  });

  it('stores documents and versions even without IndexedDB', async () => {
    const id = makeId();
    await saveDoc({
      id,
      name: 'Stored document',
      updatedAt: Date.now(),
      words: 2,
      pages: 1,
      doc: docJson(htmlToDoc('<p>Stored body</p>')),
      meta: defaultMeta(),
    });
    const loaded = await loadDoc(id);
    expect(loaded?.name).toBe('Stored document');
    expect(loaded?.words).toBe(2);
    const docs = await listDocs();
    expect(docs.some((entry) => entry.id === id)).toBe(true);

    await saveVersion({ id: 'ver-test', docId: id, name: 'Snapshot', createdAt: Date.now(), words: 2, doc: docJson(htmlToDoc('<p>Old</p>')), meta: defaultMeta() });
    const versions = await listVersions(id);
    expect(versions.length).toBe(1);
  });
});
