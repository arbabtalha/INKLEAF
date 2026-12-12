import type { Node as PMNode } from 'prosemirror-model';
import mammoth from 'mammoth/mammoth.browser';
import { htmlToDoc } from '../editor/html';
import { defaultMeta, type DocMeta } from '../editor/docMeta';
import { schema } from '../editor/schema';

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

function paragraphsFromText(text: string): PMNode {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const nodes = lines.map((line) => {
    if (!line.trim()) return schema.nodes.paragraph.create();
    return schema.nodes.paragraph.create(null, schema.text(line));
  });
  return schema.nodes.doc.create(null, nodes.length ? nodes : [schema.nodes.paragraph.create()]);
}

const escapeHtml = (value: string): string =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** A deliberately small Markdown reader: headings, lists, quotes and inline emphasis. */
function markdownToHtml(source: string): string {
  const inline = (value: string): string =>
    escapeHtml(value)
      .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, '<img alt="$1" src="$2">')
      .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>')
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/__([^_]+)__/g, '<strong>$1</strong>')
      .replace(/\*([^*]+)\*/g, '<em>$1</em>')
      .replace(/_([^_]+)_/g, '<em>$1</em>')
      .replace(/~~([^~]+)~~/g, '<s>$1</s>');

  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  const out: string[] = [];
  let list: 'ul' | 'ol' | 'task' | null = null;
  let inCode = false;
  const code: string[] = [];

  const closeList = () => {
    if (list) {
      out.push(list === 'ol' ? '</ol>' : '</ul>');
      list = null;
    }
  };

  for (const raw of lines) {
    const line = raw.trimEnd();
    if (line.startsWith('```')) {
      if (inCode) {
        out.push(`<pre>${escapeHtml(code.join('\n'))}</pre>`);
        code.length = 0;
        inCode = false;
      } else {
        closeList();
        inCode = true;
      }
      continue;
    }
    if (inCode) {
      code.push(raw);
      continue;
    }
    if (!line.trim()) {
      closeList();
      continue;
    }
    const heading = /^(#{1,6})\s+(.*)$/.exec(line);
    if (heading) {
      closeList();
      out.push(`<h${heading[1].length}>${inline(heading[2])}</h${heading[1].length}>`);
      continue;
    }
    const task = /^[-*+]\s+\[([ xX])\]\s+(.*)$/.exec(line);
    if (task) {
      if (list !== 'task') {
        closeList();
        out.push('<ul data-checklist="true">');
        list = 'task';
      }
      const checked = task[1].toLowerCase() === 'x';
      out.push(`<li data-checklist-item="true" data-checked="${checked}"><div class="checklist-content"><p>${inline(task[2])}</p></div></li>`);
      continue;
    }
    if (/^[-*+]\s+/.test(line)) {
      if (list !== 'ul') {
        closeList();
        out.push('<ul>');
        list = 'ul';
      }
      out.push(`<li>${inline(line.replace(/^[-*+]\s+/, ''))}</li>`);
      continue;
    }
    if (/^\d+[.)]\s+/.test(line)) {
      if (list !== 'ol') {
        closeList();
        out.push('<ol>');
        list = 'ol';
      }
      out.push(`<li>${inline(line.replace(/^\d+[.)]\s+/, ''))}</li>`);
      continue;
    }
    if (line.startsWith('>')) {
      closeList();
      out.push(`<blockquote><p>${inline(line.slice(1).trim())}</p></blockquote>`);
      continue;
    }
    if (/^(-{3,}|\*{3,})$/.test(line.trim())) {
      closeList();
      out.push('<hr>');
      continue;
    }
    closeList();
    out.push(`<p>${inline(line)}</p>`);
  }
  closeList();
  if (inCode && code.length) out.push(`<pre>${escapeHtml(code.join('\n'))}</pre>`);
  return out.join('\n');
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
    return { doc: htmlToDoc(markdownToHtml(text)), meta: defaultMeta(), name, warnings };
  }

  if (extension === 'txt') {
    const text = await file.text();
    return { doc: paragraphsFromText(text), meta: defaultMeta(), name, warnings };
  }

  if (extension === 'inkleaf' || extension === 'json') {
    const text = await file.text();
    const parsed = JSON.parse(text) as { format?: string; name?: string; doc?: unknown; meta?: DocMeta };
    if (parsed.format !== 'inkleaf' || !parsed.doc) throw new Error('That JSON file is not an INKLEAF document.');
    const doc = schema.nodeFromJSON(parsed.doc);
    return {
      doc,
      meta: { ...defaultMeta(), ...(parsed.meta ?? {}) },
      name: parsed.name || name,
      warnings,
    };
  }

  throw new Error('INKLEAF opens .docx, .txt, .md, .html and its own .inkleaf files.');
}
