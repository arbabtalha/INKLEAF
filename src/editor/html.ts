import { DOMParser as PMDOMParser, DOMSerializer, Fragment, type Node as PMNode } from 'prosemirror-model';
import { schema } from './schema';

const parser = PMDOMParser.fromSchema(schema);
const serializer = DOMSerializer.fromSchema(schema);

/**
 * Parse an HTML string into the INKLEAF schema. The schema's parse rules are an
 * allow-list: unknown elements are unwrapped and scripts are never matched, so
 * pasted Word or Google Docs markup cannot inject executable content.
 */
export function htmlToDoc(html: string): PMNode {
  const parsed = new window.DOMParser().parseFromString(html, 'text/html');
  parsed.querySelectorAll('script, style, meta, link, iframe, object, embed').forEach((el) => el.remove());
  return parser.parse(parsed.body);
}

/** Parse a detached DOM body (used for clipboard and DOCX import). */
export function domToDoc(body: HTMLElement): PMNode {
  return parser.parse(body);
}

function visibleContent(doc: PMNode): Fragment {
  const nodes: PMNode[] = [];
  doc.forEach((node) => {
    if (node.type.name !== 'comment_state') nodes.push(node);
  });
  return Fragment.fromArray(nodes);
}

export function docToDomFragment(doc: PMNode): DocumentFragment {
  const fragment = document.createDocumentFragment();
  fragment.appendChild(serializer.serializeFragment(visibleContent(doc)));
  return fragment;
}

export function docToHtml(doc: PMNode): string {
  const wrap = document.createElement('div');
  wrap.appendChild(serializer.serializeFragment(visibleContent(doc)));
  for (const button of [...wrap.querySelectorAll<HTMLButtonElement>('.checklist-toggle')]) {
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = button.getAttribute('aria-checked') === 'true';
    checkbox.className = 'checklist-toggle';
    checkbox.setAttribute('aria-label', button.getAttribute('aria-label') ?? 'Checklist item');
    button.replaceWith(checkbox);
  }
  return wrap.innerHTML;
}

const escapeHtml = (value: string): string =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** A complete, standalone HTML document with the document's fonts embedded by name. */
export function standaloneHtml(title: string, doc: PMNode, extraCss = ''): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${escapeHtml(title)}</title>
<style>
  body { max-width: 46em; margin: 48px auto; padding: 0 24px; font-family: Carlito, Calibri, sans-serif; font-size: 12pt; line-height: 1.45; color: #14201f; }
  h1,h2,h3 { font-family: Caladea, Cambria, serif; line-height: 1.2; }
  table { border-collapse: collapse; width: 100%; }
  td, th { border: 1px solid #cbd3d1; padding: 6px 8px; }
  blockquote { border-left: 3px solid #cbd3d1; margin-left: 0; padding-left: 16px; color: #4e5d5b; }
  ul.doc-list--checklist { list-style: none; padding-left: 0; }
  .doc-checklist-item { display: flex; align-items: flex-start; gap: 8px; margin-bottom: 5px; }
  .checklist-content { flex: 1; min-width: 0; }
  .checklist-content > p { margin: 0; }
  .checklist-toggle { margin: 2px 0 0; accent-color: #0b6b63; vertical-align: top; }
  .doc-checklist-item.is-checked .checklist-content { color: #4e5d5b; text-decoration: line-through; }
  img { max-width: 100%; }
  code { font-family: 'JetBrains Mono', monospace; background: #f5f7f6; padding: 1px 4px; }
  ${extraCss}
</style>
</head>
<body>
${docToHtml(doc)}
</body>
</html>`;
}
