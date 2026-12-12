import { describe, expect, it } from 'vitest';
import { docToHtml, htmlToDoc } from '../src/editor/html';
import { EditorState, TextSelection, type Transaction } from 'prosemirror-state';
import { EditorView } from 'prosemirror-view';
import { buildInputRules } from '../src/editor/editor';
import { getPagination, paginationKey, paginationPlugin, refreshPagination, type PaginationMeta } from '../src/editor/plugins/pagination';
import { isChecklistActive, toggleChecklist } from '../src/editor/transform';
import { normalizeClipboardUrl, stripSourceFormatting } from '../src/editor/paste';
import { collectAccessibilityIssues } from '../src/components/panes/AccessibilityPane';
import { sameDocumentOutsideComments } from '../src/editor/transactionAccess';
import { schema } from '../src/editor/schema';
import { defaultMeta } from '../src/editor/docMeta';
import { buildDocx } from '../src/io/exportDocx';
import { toMarkdown, toPlainText, selectionToMarkdown } from '../src/io/exportText';
import { parseMarkdown } from '../src/io/markdown';
import { isSafeHyperlink } from '../src/editor/safeUrl';
import { isSafeEmbeddedImageSource } from '../src/editor/safeDocument';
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

  it('normalizes incomplete metadata and removes unsafe hyperlinks from untrusted INKLEAF files', async () => {
    const unsafeLink = schema.nodes.doc.create(null, [
      schema.nodes.paragraph.create(null, schema.text('Click me', [schema.marks.link.create({ href: 'javascript:alert(1)' })])),
      schema.nodes.image.create({ src: 'https://tracking.example/image.png', alt: 'remote' }),
      schema.nodes.image.create({ src: 'data:image/svg+xml;base64,PHN2Zz4=', alt: 'svg' }),
    ]);
    const payload = {
      format: 'inkleaf',
      name: 'Untrusted',
      doc: unsafeLink.toJSON(),
      meta: { pageSetup: {}, pageColor: 'white\" onload=\"alert(1)', comments: 'invalid', endnotes: null },
    };
    const imported = await importFile(new File([JSON.stringify(payload)], 'untrusted.inkleaf'));
    expect(imported.doc.textContent).toBe('Click me');
    expect(imported.doc.firstChild?.firstChild?.marks.some((mark) => mark.type.name === 'link')).toBe(false);
    expect(imported.doc.childCount).toBe(1);
    expect(imported.meta.pageSetup.size).toBe('a4');
    expect(imported.meta.pageSetup.margins.top).toBe(1);
    expect(imported.meta.pageColor).toBe(null);
    expect(imported.meta.comments).toEqual([]);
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

  it('keeps nested list items in order when exporting Markdown', () => {
    const doc = htmlToDoc('<ul><li><p>Parent item</p><ul><li><p>Nested item</p></li></ul></li><li><p>Sibling item</p></li></ul>');
    const markdown = toMarkdown(doc, defaultMeta());
    expect(markdown).toContain('- Parent item\n  - Nested item\n- Sibling item');
  });

  it('imports Markdown and plain text', async () => {
    const markdown = await importFile(new File([SAMPLE.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()], 'notes.md', { type: 'text/markdown' }));
    expect(markdown.name).toBe('notes');
    expect(markdown.doc.textContent).toContain('Quarterly report');

    const text = await importFile(new File(['First line\n\nSecond paragraph'], 'letter.txt', { type: 'text/plain' }));
    expect(text.doc.textContent).toContain('Second paragraph');
  });

  it('parses and copies Markdown structure without allowing remote HTML or images', () => {
    const parsed = parseMarkdown('# Title\n\nA **bold** word and a ~~removed~~ phrase.\n\n| Name | Status |\n| --- | --- |\n| Draft | Ready |\n\n- [x] Checked\n- [ ] Pending\n\n<script>alert(1)</script>\n\n![diagram](https://example.invalid/image.png)');
    expect(parsed.doc.textContent).toContain('Title');
    expect(parsed.doc.textContent).toContain('Draft');
    expect(parsed.doc.textContent).toContain('Checked');
    expect(parsed.doc.textContent).toContain('alert(1)');
    expect(parsed.doc.textContent).toContain('image: diagram');
    expect(parsed.warnings).toHaveLength(1);
    expect(parsed.warnings[0]).toContain('2 unsupported Markdown elements');
    const markdown = toMarkdown(parsed.doc, defaultMeta());
    expect(markdown).toContain('| Name | Status |');
    expect(markdown).toContain('- [x] Checked');

    const selection = htmlToDoc('<p>Some <strong>important</strong> words.</p>');
    expect(selectionToMarkdown(selection, 1, selection.content.size - 1)).toContain('**important**');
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

  it('round-trips checklist state through Markdown, HTML and text export', async () => {
    const imported = await importFile(new File(['- [x] Ship the draft\n- [ ] Review the copy'], 'tasks.md', { type: 'text/markdown' }));
    const list = imported.doc.firstChild;
    expect(list?.type.name).toBe('bullet_list');
    expect(list?.attrs.checklist).toBe(true);
    expect(list?.firstChild?.attrs.checked).toBe(true);
    expect(list?.lastChild?.attrs.checked).toBe(false);
    expect(toMarkdown(imported.doc, defaultMeta())).toContain('- [x] Ship the draft');
    expect(toMarkdown(imported.doc, defaultMeta())).toContain('- [ ] Review the copy');
    expect(toPlainText(imported.doc, defaultMeta())).toContain('☑ Ship the draft');
    expect(docToHtml(imported.doc)).toContain('type="checkbox"');
  });

  it('invalidates cached page measurements when pagination is refreshed', () => {
    const config = { enabled: true, pageHeight: 1123, contentHeight: 930, marginTop: 96, marginBottom: 96, gap: 26 };
    const view = new EditorView(document.createElement('div'), {
      state: EditorState.create({
        doc: schema.nodes.doc.create(null, [schema.nodes.paragraph.create()]),
        plugins: [paginationPlugin(() => config)],
      }),
    });
    const measured: PaginationMeta = {
      type: 'set', breaks: [], pages: 1, streamHeight: 100, stride: 1149, contentHeight: 930, configKey: 'cached',
    };
    view.dispatch(view.state.tr.setMeta(paginationKey, measured));
    expect(getPagination(view)?.configKey).toBe('cached');
    refreshPagination(view);
    expect(getPagination(view)?.configKey).toBe('');
    view.destroy();
  });

  it('gates Markdown typing rules and keeps the single-asterisk formats exclusive', () => {
    let markdownTyping = false;
    let autoFormatBold = false;
    const view = new EditorView(document.createElement('div'), {
      state: EditorState.create({
        doc: schema.nodes.doc.create(null, [schema.nodes.paragraph.create()]),
        plugins: [buildInputRules({ getMarkdownTyping: () => markdownTyping, getAutoFormatBold: () => autoFormatBold })],
      }),
    });
    const type = (text: string) => {
      for (const character of text) {
        const { from, to } = view.state.selection;
        let handled = false;
        view.someProp('handleTextInput', (handler) => {
          if (handler(view, from, to, character, () => view.state.tr.insertText(character, from, to))) {
            handled = true;
            return true;
          }
          return false;
        });
        if (!handled) view.dispatch(view.state.tr.insertText(character));
      }
    };

    type('# ');
    expect(view.state.doc.firstChild?.type.name).toBe('paragraph');
    markdownTyping = true;
    view.dispatch(view.state.tr.delete(1, view.state.doc.content.size - 1));
    type('# ');
    expect(view.state.doc.firstChild?.type.name).toBe('heading');
    type('Heading');
    view.destroy();

    const formatView = new EditorView(document.createElement('div'), {
      state: EditorState.create({
        doc: schema.nodes.doc.create(null, [schema.nodes.paragraph.create()]),
        plugins: [buildInputRules({ getMarkdownTyping: () => false, getAutoFormatBold: () => true })],
      }),
    });
    for (const character of '*bold*') {
      const { from, to } = formatView.state.selection;
      let handled = false;
      formatView.someProp('handleTextInput', (handler) => {
        if (handler(formatView, from, to, character, () => formatView.state.tr.insertText(character, from, to))) { handled = true; return true; }
        return false;
      });
      if (!handled) formatView.dispatch(formatView.state.tr.insertText(character));
    }
    expect(formatView.state.doc.textContent).toBe('bold');
    expect(formatView.state.doc.firstChild?.firstChild?.marks.some((mark) => mark.type.name === 'strong')).toBe(true);
    formatView.destroy();
  });

  it('wraps selected paragraphs in a checklist and toggles the list back', () => {
    const doc = htmlToDoc('<p>Write the outline</p><p>Review the result</p>');
    const state = EditorState.create({ doc, selection: TextSelection.create(doc, 1, doc.content.size - 1) });
    const wrapped: { transaction?: Transaction } = {};
    expect(toggleChecklist()(state, (tr) => { wrapped.transaction = tr; })).toBe(true);
    expect(wrapped.transaction).toBeTruthy();
    const checklistDoc = wrapped.transaction!.doc;
    const list = checklistDoc.firstChild;
    expect(list?.type.name).toBe('bullet_list');
    expect(list?.attrs.checklist).toBe(true);
    expect(list?.childCount).toBe(2);
    expect(list?.firstChild?.attrs.checked).toBe(false);
    const checklistState = EditorState.create({ doc: checklistDoc, selection: TextSelection.atStart(checklistDoc) });
    expect(isChecklistActive(checklistState)).toBe(true);

    const unwrapped: { transaction?: Transaction } = {};
    expect(toggleChecklist()(checklistState, (tr) => { unwrapped.transaction = tr; })).toBe(true);
    expect(unwrapped.transaction?.doc.firstChild?.attrs.checklist).toBe(false);
    expect(unwrapped.transaction?.doc.firstChild?.firstChild?.attrs.checked).toBe(null);
  });

  it('links only safe pasted URLs and strips source styling without loading external images', () => {
    expect(normalizeClipboardUrl('example.com/brief')).toBe('https://example.com/brief');
    expect(normalizeClipboardUrl('javascript:alert(1)')).toBe(null);
    expect(normalizeClipboardUrl('mailto:editor@example.com')).toBe('mailto:editor@example.com');
    expect(isSafeHyperlink('https://example.com/path')).toBe(true);
    expect(isSafeHyperlink('#section-2')).toBe(true);
    expect(isSafeHyperlink('javascript:alert(1)')).toBe(false);
    expect(isSafeHyperlink('//evil.example/path')).toBe(false);
    expect(isSafeEmbeddedImageSource('data:image/png;base64,iVBORw0KGgo=')).toBe(true);
    expect(isSafeEmbeddedImageSource('https://tracker.example/image.png')).toBe(false);
    expect(isSafeEmbeddedImageSource('data:image/svg+xml;base64,PHN2Zz4=')).toBe(false);
    const remoteImageDoc = htmlToDoc('<p>Local first</p><img src="https://tracker.example/pixel.png">');
    expect(remoteImageDoc.childCount).toBe(1);
    const merged = stripSourceFormatting('<p style="color:red"><strong>Keep emphasis</strong><img src="https://example.com/remote.png"></p>');
    expect(merged).not.toContain('style=');
    expect(merged).not.toContain('<img');
    expect(merged).toContain('<strong>Keep emphasis</strong>');
  });

  it('flags missing image alt text and skipped heading levels without external requests', () => {
    const doc = htmlToDoc('<h1>Plan</h1><h3>Execution</h3><p><img src="data:image/png;base64,iVBORw0KGgo="></p><p><img src="data:image/png;base64,iVBORw0KGgo=" alt="Project timeline"></p>');
    const issues = collectAccessibilityIssues(doc);
    expect(issues.map((issue) => issue.title)).toEqual(['Heading level skips a step', 'Image is missing alternative text']);
    expect(issues).toHaveLength(2);
  });

  it('recognizes comment-only transactions while rejecting body changes', () => {
    const original = htmlToDoc('<p>Protected words</p>');
    const state = EditorState.create({ doc: original });
    const commentMark = schema.marks.comment.create({ id: 'c-1' });
    const withComment = state.tr
      .addMark(1, 8, commentMark)
      .insert(original.content.size, schema.nodes.comment_state.create({ threads: [{ id: 'c-1', body: 'Review this' }] }))
      .doc;
    const bodyEdited = state.tr.insertText('Edited ', 1).doc;
    expect(sameDocumentOutsideComments(original, withComment)).toBe(true);
    expect(sameDocumentOutsideComments(original, bodyEdited)).toBe(false);
  });
});
