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
    else if (child.type.name === 'bookmark') out += `[${String(child.attrs.label || child.attrs.id || 'Bookmark')}](#${String(child.attrs.id)})`;
  });
  return out;
}

export function toMarkdown(doc: PMNode, meta: DocMeta): string {
  const lines: string[] = [];

  const renderList = (list: PMNode, listDepth = 0): string[] => {
    const output: string[] = [];
    const isOrdered = list.type.name === 'ordered_list';
    let counter = Number(list.attrs.order) || 1;
    list.forEach((item) => {
      const prefix = typeof item.attrs.checked === 'boolean'
        ? `${'  '.repeat(listDepth)}- [${item.attrs.checked ? 'x' : ' '}] `
        : `${'  '.repeat(listDepth)}${isOrdered ? `${counter}.` : '-'} `;
      let hasTextBlock = false;
      item.forEach((child) => {
        if (child.type.name === 'paragraph' || child.type.name === 'heading') {
          output.push(`${hasTextBlock ? '  '.repeat(listDepth + 1) : prefix}${inlineMarkdown(child)}`);
          hasTextBlock = true;
        } else if (child.type.name === 'bullet_list' || child.type.name === 'ordered_list') {
          output.push(...renderList(child, listDepth + 1));
        }
      });
      if (!hasTextBlock && !item.childCount) output.push(prefix.trimEnd());
      counter += 1;
    });
    return output;
  };

  const block = (node: PMNode): void => {
    switch (node.type.name) {
      case 'paragraph':
      case 'heading': {
        const text = inlineMarkdown(node);
        const number = node.attrs.numberLabel ? `${String(node.attrs.numberLabel)} ` : '';
        if (node.type.name === 'heading') {
          const level = Number(node.attrs.level) || 1;
          lines.push(`${'#'.repeat(Math.min(6, level))} ${number}${text}`, '');
        } else if (node.attrs.variant === 'caption' || node.attrs.variant === 'pullquote') {
          lines.push(`> ${number}${text}`, '');
        } else {
          lines.push(`${number}${text}`, '');
        }
        break;
      }
      case 'bullet_list':
      case 'ordered_list':
        lines.push(...renderList(node), '');
        break;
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
        lines.push(node.attrs.style === 'simple' ? '---' : String(node.attrs.character ?? '---'), '');
        break;
      case 'callout': {
        const inner: string[] = [];
        node.forEach((child) => { if (child.type.name === 'paragraph' || child.type.name === 'heading') inner.push(inlineMarkdown(child)); });
        lines.push(...inner.map((line) => `> ${line}`), '');
        break;
      }
      case 'equation':
        lines.push(`${node.textContent}${node.attrs.number == null ? '' : ` (${String(node.attrs.number)})`}`, '');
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
    if (node.type.name === 'equation') {
      lines.push(`${node.textContent}${node.attrs.number == null ? '' : ` (${String(node.attrs.number)})`}`, '');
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
