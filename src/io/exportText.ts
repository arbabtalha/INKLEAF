import { Fragment, type Node as PMNode } from 'prosemirror-model';
import { defaultMeta, type DocMeta } from '../editor/docMeta';
import { schema } from '../editor/schema';

function markText(text: string, node: PMNode): string {
  let result = text;
  const marks = node.marks;
  const has = (name: string) => marks.some((mark) => mark.type.name === name);
  if (has('code')) result = `\`${result}\``;
  if (has('strike')) result = `~~${result}~~`;
  if (has('underline')) result = `<u>${result}</u>`;
  if (has('subscript')) result = `<sub>${result}</sub>`;
  if (has('superscript')) result = `<sup>${result}</sup>`;
  if (has('em')) result = `*${result}*`;
  if (has('strong')) result = `**${result}**`;
  const link = marks.find((mark) => mark.type.name === 'link');
  if (link) result = `[${result}](${String(link.attrs.href)})`;
  return result;
}

function inlineMarkdown(node: PMNode): string {
  let out = '';
  node.forEach((child) => {
    if (child.isText) out += markText(child.text ?? '', child);
    else if (child.type.name === 'hard_break') out += '  \n';
    else if (child.type.name === 'endnote_ref') out += `<sup>${child.attrs.n}</sup>`;
    else if (child.type.name === 'image') out += `![${String(child.attrs.alt ?? '')}](${String(child.attrs.src).startsWith('data:') ? '' : String(child.attrs.src)})`;
  });
  return out;
}

export function toMarkdown(doc: PMNode, meta: DocMeta): string {
  const lines: string[] = [];

  const block = (node: PMNode, listDepth = 0, ordered = false, index = 0): void => {
    switch (node.type.name) {
      case 'paragraph':
      case 'heading': {
        const text = inlineMarkdown(node);
        if (node.type.name === 'heading') {
          const level = Number(node.attrs.level) || 1;
          lines.push(`${'#'.repeat(Math.min(6, level))} ${text}`, '');
        } else if (node.attrs.variant === 'caption') {
          lines.push(`> ${text}`, '');
        } else {
          lines.push(text, '');
        }
        break;
      }
      case 'bullet_list':
      case 'ordered_list': {
        const isOrdered = node.type.name === 'ordered_list';
        let counter = Number(node.attrs.order) || 1;
        node.forEach((item) => {
          const prefix = typeof item.attrs.checked === 'boolean'
            ? `${'  '.repeat(listDepth)}- [${item.attrs.checked ? 'x' : ' '}] `
            : `${'  '.repeat(listDepth)}${isOrdered ? `${counter}.` : '-'} `;
          const parts: string[] = [];
          item.forEach((child, _offset, childIndex) => {
            if (child.type.name === 'paragraph' || child.type.name === 'heading') {
              parts.push((childIndex === 0 ? prefix : `${'  '.repeat(listDepth + 1)}`) + inlineMarkdown(child));
            } else if (child.type.name === 'bullet_list' || child.type.name === 'ordered_list') {
              block(child, listDepth + 1, child.type.name === 'ordered_list', 0);
            }
          });
          if (parts.length) lines.push(parts.join('\n'));
          counter += 1;
        });
        lines.push('');
        break;
      }
      case 'blockquote': {
        const inner: string[] = [];
        node.forEach((child) => {
          if (child.type.name === 'paragraph') inner.push(inlineMarkdown(child));
        });
        lines.push(
          inner
            .join('\n\n')
            .split('\n')
            .map((line) => `> ${line}`)
            .join('\n'),
          '',
        );
        break;
      }
      case 'code_block':
        lines.push('```', node.textContent, '```', '');
        break;
      case 'horizontal_rule':
        lines.push('---', '');
        break;
      case 'page_break':
        lines.push('<!-- page break -->', '');
        break;
      case 'image': {
        const src = String(node.attrs.src ?? '');
        if (src.startsWith('data:')) {
          lines.push(`*[image${node.attrs.alt ? `: ${String(node.attrs.alt)}` : ''} — embedded in the document]*`, '');
        } else {
          lines.push(`![${String(node.attrs.alt ?? '')}](${src})`, '');
        }
        break;
      }
      case 'table': {
        const rows: string[][] = [];
        node.forEach((row) => {
          const cells: string[] = [];
          row.forEach((cell) => {
            const text = cell.textBetween(0, cell.content.size, ' ').replace(/\|/g, '\\|').replace(/\n/g, ' ');
            cells.push(text);
          });
          rows.push(cells);
        });
        if (rows.length) {
          lines.push(`| ${rows[0].join(' | ')} |`, `| ${rows[0].map(() => '---').join(' | ')} |`);
          for (const row of rows.slice(1)) lines.push(`| ${row.join(' | ')} |`);
          lines.push('');
        }
        break;
      }
      default:
        break;
    }
    void ordered;
    void index;
  };

  doc.forEach((node) => block(node));

  if (meta.endnotes.length) {
    lines.push('## Notes', '');
    for (const note of [...meta.endnotes].sort((a, b) => a.id - b.id)) lines.push(`${note.id}. ${note.text}`);
    lines.push('');
  }
  if (meta.comments.length) {
    lines.push('## Comments', '');
    for (const comment of meta.comments) {
      lines.push(`- **${comment.author}** (${new Date(comment.createdAt).toLocaleDateString()}): ${comment.body}`);
      for (const reply of comment.replies) lines.push(`  - ${reply.author}: ${reply.body}`);
    }
    lines.push('');
  }

  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n';
}

/** Serialize a selected range using the same Markdown rules as file export. */
export function selectionToMarkdown(doc: PMNode, from: number, to: number): string {
  const slice = doc.slice(from, to);
  if (!slice.content.size) return '';
  let content = slice.content;
  if (content.firstChild?.isInline) {
    content = Fragment.from(schema.nodes.paragraph.create(null, content));
  }
  try {
    const selected = schema.nodes.doc.create(null, content);
    selected.check();
    return toMarkdown(selected, defaultMeta()).trim();
  } catch {
    return doc.textBetween(from, to, '\n', ' ');
  }
}

export function toPlainText(doc: PMNode, meta: DocMeta): string {
  const lines: string[] = [];
  doc.forEach((node) => {
    if (node.type.name === 'bullet_list' || node.type.name === 'ordered_list') {
      let counter = Number(node.attrs.order) || 1;
      node.forEach((item) => {
        const prefix = typeof item.attrs.checked === 'boolean'
          ? `${item.attrs.checked ? '☑' : '☐'} `
          : node.type.name === 'ordered_list' ? `${counter}. ` : '• ';
        lines.push(prefix + item.textBetween(0, item.content.size, ' ', ' '));
        counter += 1;
      });
      lines.push('');
      return;
    }
    if (node.type.name === 'table') {
      node.forEach((row) => {
        const cells: string[] = [];
        row.forEach((cell) => cells.push(cell.textBetween(0, cell.content.size, ' ', ' ')));
        lines.push(cells.join('\t'));
      });
      lines.push('');
      return;
    }
    if (node.type.name === 'page_break') {
      lines.push('', '\f', '');
      return;
    }
    if (node.type.name === 'image') {
      if (node.attrs.alt) lines.push(`[image: ${String(node.attrs.alt)}]`);
      return;
    }
    lines.push(node.textBetween(0, node.content.size, ' ', ' '), '');
  });

  if (meta.endnotes.length) {
    lines.push('Notes', '');
    for (const note of [...meta.endnotes].sort((a, b) => a.id - b.id)) lines.push(`${note.id}. ${note.text}`);
    lines.push('');
  }
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n';
}

export function emptyDoc(): PMNode {
  return schema.nodes.doc.create(null, [schema.nodes.paragraph.create()]);
}
