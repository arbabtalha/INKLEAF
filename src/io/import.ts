import type { Node as PMNode } from 'prosemirror-model';
import mammoth from 'mammoth/mammoth.browser';
import { htmlToDoc } from '../editor/html';
import { defaultMeta, normalizeDocMeta, type DocMeta } from '../editor/docMeta';
import { schema } from '../editor/schema';
import { sanitizeDocumentJSON } from '../editor/safeDocument';
import { parseMarkdown } from './markdown';

export interface ImportResult {
  doc: PMNode;
  meta: DocMeta;
  name: string;
  warnings: string[];
}

export const MAX_IMPORT_BYTES = 60 * 1024 * 1024;

const styleMap = [
  "p[style-name='Title'] => h1:fresh",
  "p[style-name='Subtitle'] => h2:fresh",
  "p[style-name='Quote'] => blockquote > p:fresh",
  "p[style-name='Intense Quote'] => blockquote > p:fresh",
  'u => u',
  'strike => s',
  'p:unordered-list(1) => ul > li:fresh',
  'p:unordered-list(2) => ul > li > ul > li:fresh',
  'p:ordered-list(1) => ol > li:fresh',
  'p:ordered-list(2) => ol > li > ol > li:fresh',
];

export function paragraphsFromText(text: string): PMNode {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const nodes = lines.map((line) => {
    if (!line.trim()) return schema.nodes.paragraph.create();
    return schema.nodes.paragraph.create(null, schema.text(line));
  });
  return schema.nodes.doc.create(null, nodes.length ? nodes : [schema.nodes.paragraph.create()]);
}

export async function importFile(file: File): Promise<ImportResult> {
  if (file.size > MAX_IMPORT_BYTES) {
    throw new Error('That file is larger than 60 MB. Open it in Word and split it first.');
  }
  const extension = (file.name.split('.').pop() ?? '').toLowerCase();
  const name = file.name.replace(/\.[^.]+$/, '') || 'Imported document';
  const warnings: string[] = [];

  if (extension === 'doc') {
    throw new Error('Legacy .doc files cannot be read safely. Open the file in Word and save it as .docx.');
  }

  if (extension === 'docx' || extension === 'dotx') {
    const arrayBuffer = await file.arrayBuffer();
    const result = await mammoth.convertToHtml({ arrayBuffer }, { styleMap, includeDefaultStyleMap: true });
    const doc = htmlToDoc(result.value || '<p></p>');
    const ignored = result.messages.filter((message) => message.type === 'warning').length;
    if (ignored) warnings.push(`${ignored} formatting detail${ignored === 1 ? '' : 's'} could not be mapped and were kept as plain text.`);
    return { doc, meta: defaultMeta(), name, warnings };
  }

  if (extension === 'html' || extension === 'htm') {
    const text = await file.text();
    return { doc: htmlToDoc(text), meta: defaultMeta(), name, warnings };
  }

  if (extension === 'md' || extension === 'markdown') {
    const text = await file.text();
    const imported = parseMarkdown(text);
    return { doc: imported.doc, meta: defaultMeta(), name, warnings: [...warnings, ...imported.warnings] };
  }

  if (extension === 'txt') {
    const text = await file.text();
    return { doc: paragraphsFromText(text), meta: defaultMeta(), name, warnings };
  }

  if (extension === 'inkleaf' || extension === 'json') {
    const text = await file.text();
    const parsed = JSON.parse(text) as { format?: string; name?: string; doc?: unknown; meta?: unknown };
    if (parsed.format !== 'inkleaf' || !parsed.doc) throw new Error('That JSON file is not an INKLEAF document.');
    sanitizeDocumentJSON(parsed.doc);
    const doc = schema.nodeFromJSON(parsed.doc);
    doc.check();
    return {
      doc,
      meta: normalizeDocMeta(parsed.meta),
      name: typeof parsed.name === 'string' ? parsed.name.slice(0, 160) || name : name,
      warnings,
    };
  }

  throw new Error('INKLEAF opens .docx, .txt, .md, .html and its own .inkleaf files.');
}
