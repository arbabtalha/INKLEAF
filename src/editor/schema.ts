import { Schema, type DOMOutputSpec, type NodeSpec, type MarkSpec, type Attrs, type ParseRule } from 'prosemirror-model';
import { tableNodes } from 'prosemirror-tables';
import { isSafeHyperlink } from './safeUrl';
import { isSafeEmbeddedImageSource } from './safeDocument';

/* -------------------------------------------------------------------------- */
/* Typography                                                                  */
/* -------------------------------------------------------------------------- */

/**
 * Documents keep the font names Word wrote. The renderer maps them to
 * metric-compatible open fonts so line breaks stay stable: Calibri → Carlito,
 * Cambria → Caladea, Arial → Arimo, Times New Roman → Tinos,
 * Courier New → Cousine.
 */
export const FONT_STACKS: Record<string, string> = {
  Calibri: '"Carlito", "Calibri", "Segoe UI", sans-serif',
  Cambria: '"Caladea", "Cambria", Georgia, serif',
  Arial: '"Arimo", Arial, "Helvetica Neue", sans-serif',
  'Times New Roman': '"Tinos", "Times New Roman", Times, serif',
  'Courier New': '"Cousine", "Courier New", monospace',
  'Noto Nastaliq Urdu': '"Noto Nastaliq Urdu", "Noto Naskh Arabic", serif',
  'Noto Naskh Arabic': '"Noto Naskh Arabic", "Noto Sans Arabic", serif',
  'DM Sans': '"DM Sans", sans-serif',
  Lora: '"Lora", Georgia, serif',
};

export const FONT_FAMILIES = Object.keys(FONT_STACKS);
export const FONT_SIZES = [8, 9, 10, 10.5, 11, 12, 14, 16, 18, 20, 22, 24, 26, 28, 32, 36, 40, 44, 48, 54, 60, 66, 72];
export const LINE_SPACINGS = [1, 1.15, 1.5, 2, 2.5, 3];

export const PT_PER_PX = 0.75;
export const ptToPx = (pt: number): number => Math.round(pt / PT_PER_PX * 100) / 100;

export function fontStack(family: string | null | undefined): string {
  if (!family) return FONT_STACKS.Calibri;
  return FONT_STACKS[family] ?? `"${family.replace(/"/g, '')}", sans-serif`;
}

/* -------------------------------------------------------------------------- */
/* Attributes                                                                  */
/* -------------------------------------------------------------------------- */

export type Align = 'left' | 'center' | 'right' | 'justify';

export interface ParagraphAttrs {
  align: Align | null;
  dir: 'ltr' | 'rtl' | null;
  lineHeight: number | null;
  spaceBefore: number | null;
  spaceAfter: number | null;
  indent: number;
  shading: string | null;
  border: boolean;
  variant: 'title' | 'subtitle' | 'caption' | 'pullquote' | null;
  firstLineIndent: boolean;
  numberLabel: string | null;
  dropCap: boolean;
  coverStyle: 'classic' | 'modern' | 'minimal' | 'urdu' | null;
  /** Table-of-contents entry metadata (generated, editable text). */
  toc: boolean;
  tocLevel: number;
  tocHref: string | null;
}

export const DEFAULT_PARAGRAPH_ATTRS: ParagraphAttrs = {
  align: null,
  dir: null,
  lineHeight: null,
  spaceBefore: null,
  spaceAfter: null,
  indent: 0,
  shading: null,
  border: false,
  variant: null,
  firstLineIndent: false,
  numberLabel: null,
  dropCap: false,
  coverStyle: null,
  toc: false,
  tocLevel: 0,
  tocHref: null,
};

const paragraphAttributes = {
  align: { default: null },
  dir: { default: null },
  lineHeight: { default: null },
  spaceBefore: { default: null },
  spaceAfter: { default: null },
  indent: { default: 0 },
  shading: { default: null },
  border: { default: false },
  variant: { default: null },
  firstLineIndent: { default: false },
  numberLabel: { default: null },
  dropCap: { default: false },
  coverStyle: { default: null },
  toc: { default: false },
  tocLevel: { default: 0 },
  tocHref: { default: null },
};

function sanitizeColor(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const v = value.trim();
  if (/^#[0-9a-fA-F]{3,8}$/.test(v)) return v;
  if (/^rgba?\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*(,\s*[\d.]+\s*)?\)$/.test(v)) return v;
  return null;
}

export function paragraphStyle(attrs: Partial<ParagraphAttrs>): string | null {
  const parts: string[] = [];
  if (attrs.align) parts.push(`text-align:${attrs.align}`);
  if (attrs.lineHeight) parts.push(`line-height:${attrs.lineHeight}`);
  if (attrs.spaceBefore != null) parts.push(`margin-top:${ptToPx(attrs.spaceBefore)}px`);
  if (attrs.spaceAfter != null) parts.push(`margin-bottom:${ptToPx(attrs.spaceAfter)}px`);
  if (attrs.indent) parts.push(`margin-left:${attrs.indent * 0.5}in`);
  if (attrs.shading) parts.push(`background-color:${attrs.shading}`);
  return parts.length ? parts.join(';') : null;
}

function blockDOM(
  tag: string,
  attrs: Partial<ParagraphAttrs> & { level?: number },
  extraClass = '',
  extraAttrs: Attrs = {},
): DOMOutputSpec {
  const domAttrs: Record<string, string> = { ...extraAttrs } as Record<string, string>;
  const style = paragraphStyle(attrs);
  if (style) domAttrs.style = style;
  if (attrs.dir) domAttrs.dir = attrs.dir;
  const classes = ['doc-p'];
  if (extraClass) classes.push(extraClass);
  if (attrs.border) classes.push('doc-p--bordered');
  if (attrs.variant) classes.push(`doc-p--${attrs.variant}`);
  if (attrs.firstLineIndent) classes.push('doc-p--first-line');
  if (attrs.dropCap) classes.push('doc-p--drop-cap');
  if (attrs.coverStyle) classes.push(`doc-p--cover-${attrs.coverStyle}`);
  if (attrs.numberLabel) domAttrs['data-number'] = attrs.numberLabel;
  if (attrs.coverStyle) domAttrs['data-cover-style'] = attrs.coverStyle;
  if (attrs.toc) {
    classes.push('doc-toc-entry');
    domAttrs['data-toc-level'] = String(attrs.tocLevel ?? 0);
  }
  domAttrs.class = classes.join(' ');
  return [tag, domAttrs, 0];
}

function parseParagraphAttrs(dom: HTMLElement): Partial<ParagraphAttrs> {
  const attrs: Partial<ParagraphAttrs> = {};
  const style = dom.style;
  const align = (style.textAlign || dom.getAttribute('align') || '').toLowerCase();
  if (align === 'left' || align === 'center' || align === 'right' || align === 'justify') attrs.align = align;
  const dir = (dom.getAttribute('dir') || '').toLowerCase();
  if (dir === 'ltr' || dir === 'rtl') attrs.dir = dir;
  const lh = parseFloat(style.lineHeight);
  if (Number.isFinite(lh) && lh > 0.5 && lh <= 4) attrs.lineHeight = Math.round(lh * 100) / 100;
  const marginTop = parseFloat(style.marginTop);
  if (Number.isFinite(marginTop) && marginTop > 0) attrs.spaceBefore = Math.round(marginTop * PT_PER_PX * 10) / 10;
  const marginBottom = parseFloat(style.marginBottom);
  if (Number.isFinite(marginBottom) && marginBottom > 0) attrs.spaceAfter = Math.round(marginBottom * PT_PER_PX * 10) / 10;
  const marginLeft = parseFloat(style.marginLeft);
  if (Number.isFinite(marginLeft) && marginLeft > 0) attrs.indent = Math.max(0, Math.round(marginLeft / 48));
  const background = sanitizeColor(style.backgroundColor);
  if (background) attrs.shading = background;
  if (dom.classList.contains('doc-p--bordered')) attrs.border = true;
  if (dom.classList.contains('doc-p--title')) attrs.variant = 'title';
  else if (dom.classList.contains('doc-p--subtitle')) attrs.variant = 'subtitle';
  else if (dom.classList.contains('doc-p--caption')) attrs.variant = 'caption';
  else if (dom.classList.contains('doc-p--pullquote')) attrs.variant = 'pullquote';
  attrs.firstLineIndent = dom.classList.contains('doc-p--first-line');
  attrs.dropCap = dom.classList.contains('doc-p--drop-cap');
  const numberLabel = dom.getAttribute('data-number');
  if (numberLabel) attrs.numberLabel = numberLabel;
  const coverStyle = dom.getAttribute('data-cover-style');
  if (coverStyle === 'classic' || coverStyle === 'modern' || coverStyle === 'minimal' || coverStyle === 'urdu') attrs.coverStyle = coverStyle;
  if (dom.classList.contains('doc-toc-entry')) {
    attrs.toc = true;
    attrs.tocLevel = Number(dom.getAttribute('data-toc-level') ?? 0);
  }
  return attrs;
}

/* -------------------------------------------------------------------------- */
/* Nodes                                                                       */
/* -------------------------------------------------------------------------- */

const paragraph: NodeSpec = {
  content: 'inline*',
  group: 'block',
  attrs: paragraphAttributes,
  parseDOM: [{ tag: 'p', getAttrs: (dom) => parseParagraphAttrs(dom as HTMLElement) }],
  toDOM: (node) => blockDOM('p', node.attrs as ParagraphAttrs),
};

const heading: NodeSpec = {
  content: 'inline*',
  group: 'block',
  defining: true,
  attrs: {
    level: { default: 1 },
    bookmark: { default: null },
    chapterOpener: { default: false },
    ...paragraphAttributes,
  },
  parseDOM: [1, 2, 3, 4, 5, 6].map((level) => ({
    tag: `h${level}`,
    getAttrs: (dom: HTMLElement) => ({
      level,
      bookmark: dom.id || null,
      chapterOpener: dom.classList.contains('doc-h--chapter'),
      ...parseParagraphAttrs(dom),
    }),
  })),
  toDOM: (node) =>
    blockDOM(
      `h${Math.min(6, Math.max(1, node.attrs.level as number))}`,
      node.attrs as ParagraphAttrs,
      `doc-h${node.attrs.chapterOpener ? ' doc-h--chapter' : ''}`,
      {
        ...(node.attrs.bookmark ? { id: String(node.attrs.bookmark) } : {}),
        ...(node.attrs.chapterOpener ? { 'data-chapter-opener': 'true' } : {}),
      },
    ),
};

const codeBlock: NodeSpec = {
  content: 'text*',
  marks: '',
  group: 'block',
  code: true,
  defining: true,
  attrs: { language: { default: null } },
  parseDOM: [{ tag: 'pre', preserveWhitespace: 'full', getAttrs: (dom: HTMLElement) => ({ language: dom.dataset.language ?? null }) }],
  toDOM: (node) => {
    const attrs: Record<string, string> = { class: 'doc-code' };
    if (node.attrs.language) attrs['data-language'] = node.attrs.language as string;
    return ['pre', attrs, ['code', 0]];
  },
};

const blockquote: NodeSpec = {
  content: 'block+',
  group: 'block',
  defining: true,
  parseDOM: [{ tag: 'blockquote' }],
  toDOM: () => ['blockquote', { class: 'doc-quote' }, 0],
};

const horizontalRule: NodeSpec = {
  group: 'block',
  atom: true,
  selectable: false,
  attrs: {
    style: { default: 'simple' },
    character: { default: '---' },
  },
  parseDOM: [
    { tag: 'hr', getAttrs: (dom) => ({ style: dom.getAttribute('data-style') || 'simple', character: dom.getAttribute('data-character') || '---' }) },
    {
      tag: 'div[data-divider]',
      getAttrs: (dom) => ({
        style: dom.getAttribute('data-style') || 'custom',
        character: dom.getAttribute('data-character') || dom.textContent || '---',
      }),
    },
  ],
  toDOM: (node) => {
    const style = String(node.attrs.style ?? 'simple');
    const character = String(node.attrs.character ?? '---');
    if (style === 'simple') return ['hr', { class: 'doc-rule', 'data-style': style },];
    return [
      'div',
      { class: `doc-rule doc-rule--${style}`, 'data-divider': style, 'data-style': style, 'data-character': character },
      ['span', { class: 'doc-rule__characters' }, character],
    ];
  },
};

const pageBreak: NodeSpec = {
  group: 'block',
  atom: true,
  selectable: true,
  attrs: {},
  parseDOM: [{ tag: 'div[data-page-break]' }],
  toDOM: (): DOMOutputSpec => [
    'div',
    { class: 'doc-page-break', 'data-page-break': 'true', contenteditable: 'false' },
    ['span', { class: 'doc-page-break__label' }, 'Page break'],
  ],
};

const callout: NodeSpec = {
  content: 'block+',
  group: 'block',
  defining: true,
  attrs: { variant: { default: 'info' } },
  parseDOM: [{ tag: 'div[data-callout]', getAttrs: (dom) => ({ variant: dom.getAttribute('data-callout') || 'info' }) }],
  toDOM: (node) => [
    'div',
    { class: `doc-callout doc-callout--${String(node.attrs.variant ?? 'info')}`, 'data-callout': String(node.attrs.variant ?? 'info') },
    0,
  ],
};

const equation: NodeSpec = {
  content: 'inline*',
  group: 'block',
  defining: true,
  attrs: { number: { default: null } },
  parseDOM: [{
    tag: 'div[data-equation]',
    contentElement: (dom) => dom.querySelector('.doc-equation__math') ?? dom,
    getAttrs: (dom) => ({ number: dom.getAttribute('data-equation-number') ? Number(dom.getAttribute('data-equation-number')) : null }),
  }],
  toDOM: (node) => [
    'div',
    {
      class: 'doc-equation',
      'data-equation': 'true',
      'data-equation-number': node.attrs.number == null ? null : String(node.attrs.number),
    },
    ['span', { class: 'doc-equation__math' }, 0],
    ['span', { class: 'doc-equation__number' }, node.attrs.number == null ? '' : `(${String(node.attrs.number)})`],
  ],
};

const bookmark: NodeSpec = {
  inline: true,
  group: 'inline',
  atom: true,
  selectable: true,
  attrs: { id: { default: '' }, label: { default: '' } },
  parseDOM: [{
    tag: 'a[data-bookmark]',
    getAttrs: (dom) => ({ id: dom.getAttribute('data-bookmark') || dom.id || '', label: dom.textContent || dom.getAttribute('data-label') || '' }),
  }],
  toDOM: (node) => [
    'a',
    {
      class: 'doc-bookmark',
      id: String(node.attrs.id),
      href: `#${String(node.attrs.id)}`,
      'data-bookmark': String(node.attrs.id),
      'data-label': String(node.attrs.label ?? ''),
    },
    String(node.attrs.label || node.attrs.id || 'Bookmark'),
  ],
};

const image: NodeSpec = {
  group: 'block',
  atom: true,
  draggable: true,
  attrs: {
    src: { default: null },
    alt: { default: '' },
    width: { default: 100 },
    align: { default: 'center' },
  },
  parseDOM: [
    {
      tag: 'img[src]',
      getAttrs: (dom: HTMLElement) => {
        const src = dom.getAttribute('src');
        if (!isSafeEmbeddedImageSource(src)) return false;
        return {
          src,
          alt: dom.getAttribute('alt') ?? '',
          width: Number(dom.getAttribute('data-width') ?? 100),
          align: dom.getAttribute('data-align') ?? 'center',
        };
      },
    },
  ],
  toDOM: (node) => {
    const { src, alt, width, align } = node.attrs as { src: string; alt: string; width: number; align: string };
    return [
      'div',
      { class: `doc-image doc-image--${align}`, 'data-width': String(width), 'data-align': align },
      ['img', { src, alt, draggable: 'true', style: `width:${Math.min(100, Math.max(10, Number(width)))}%` }],
    ];
  },
};

const endnoteRef: NodeSpec = {
  group: 'inline',
  inline: true,
  atom: true,
  selectable: true,
  attrs: { n: { default: 1 } },
  parseDOM: [{ tag: 'sup[data-endnote]', getAttrs: (dom: HTMLElement) => ({ n: Number(dom.getAttribute('data-endnote')) || 1 }) }],
  toDOM: (node): DOMOutputSpec => [
    'sup',
    { class: 'doc-endnote-ref', 'data-endnote': String(node.attrs.n), title: `Endnote ${node.attrs.n}` },
    String(node.attrs.n),
  ],
};

const hardBreak: NodeSpec = {
  inline: true,
  group: 'inline',
  selectable: false,
  parseDOM: [{ tag: 'br' }],
  toDOM: () => ['br'],
};

const tableNodesSpec = tableNodes({
  tableGroup: 'block',
  cellContent: 'block+',
  cellAttributes: {
    background: {
      default: null,
      getFromDOM: (dom) => (dom as HTMLElement).style.backgroundColor || null,
      setDOMAttr: (value, attrs) => {
        if (value) attrs.style = `background-color:${String(value)}`;
      },
    },
  },
});

const baseTableSpec = tableNodesSpec.table;
tableNodesSpec.table = {
  ...baseTableSpec,
  attrs: { style: { default: 'default' } },
  parseDOM: [{
    tag: 'table',
    getAttrs: (dom) => ({ style: dom.getAttribute('data-table-style') || 'default' }),
  }],
  toDOM: (node) => [
    'table',
    { class: `doc-table doc-table--${String(node.attrs.style ?? 'default')}`, 'data-table-style': String(node.attrs.style ?? 'default') },
    0,
  ],
};

/* -------------------------------------------------------------------------- */
/* Marks                                                                       */
/* -------------------------------------------------------------------------- */

function markStyle(attrs: Attrs): string | null {
  const parts: string[] = [];
  if (attrs.color) parts.push(`color:${attrs.color as string}`);
  if (attrs.fontFamily) parts.push(`font-family:${fontStack(attrs.fontFamily as string)}`);
  if (attrs.fontSize) parts.push(`font-size:${attrs.fontSize as number}pt`);
  if (attrs.letterSpacing) parts.push(`letter-spacing:${attrs.letterSpacing as number}pt`);
  return parts.length ? parts.join(';') : null;
}

const textStyle: MarkSpec = {
  attrs: {
    color: { default: null },
    fontFamily: { default: null },
    fontSize: { default: null },
    letterSpacing: { default: null },
  },
  parseDOM: [
    {
      tag: 'span[style]',
      getAttrs: (dom) => {
        const el = dom as HTMLElement;
        const attrs: Record<string, string | number> = {};
        const color = sanitizeColor(el.style.color);
        if (color) attrs.color = color;
        const fontFamily = el.style.fontFamily?.split(',')[0]?.replace(/["']/g, '').trim();
        if (fontFamily && FONT_STACKS[fontFamily]) attrs.fontFamily = fontFamily;
        const size = el.style.fontSize;
        if (size) {
          const pt = size.endsWith('pt') ? parseFloat(size) : parseFloat(size) * PT_PER_PX;
          if (Number.isFinite(pt)) attrs.fontSize = Math.round(pt * 2) / 2;
        }
        const spacing = parseFloat(el.style.letterSpacing);
        if (Number.isFinite(spacing)) attrs.letterSpacing = Math.round(spacing * PT_PER_PX * 10) / 10;
        return Object.keys(attrs).length ? (attrs as Attrs) : false;
      },
    },
  ],
  toDOM: (mark): DOMOutputSpec => {
    const style = markStyle(mark.attrs);
    return ['span', style ? { style } : { class: 'doc-text' }, 0];
  },
};

const marks: Record<string, MarkSpec> = {
  link: {
    attrs: { href: { default: '' }, title: { default: null } },
    inclusive: false,
    parseDOM: [
      {
        tag: 'a[href]',
        getAttrs: (dom: HTMLElement) => {
          const href = dom.getAttribute('href') ?? '';
          if (!isSafeHyperlink(href)) return false;
          return { href, title: dom.getAttribute('title') };
        },
      },
    ],
    toDOM: (mark) => [
      'a',
      {
        href: mark.attrs.href as string,
        title: (mark.attrs.title as string | null) ?? null,
        rel: 'noopener noreferrer',
        target: (mark.attrs.href as string).startsWith('#') ? null : '_blank',
      },
      0,
    ],
  },
  strong: {
    parseDOM: [{ tag: 'strong' }, { tag: 'b' }, { style: 'font-weight', getAttrs: (value) => /^(bold(er)?|[5-9]\d{2})$/.test(String(value)) }] as ParseRule[],
    toDOM: () => ['strong', 0],
  },
  em: {
    parseDOM: [{ tag: 'em' }, { tag: 'i' }, { style: 'font-style=italic' }],
    toDOM: () => ['em', 0],
  },
  underline: {
    parseDOM: [{ tag: 'u' }, { style: 'text-decoration=underline' }],
    toDOM: () => ['u', 0],
  },
  strike: {
    parseDOM: [{ tag: 's' }, { tag: 'strike' }, { tag: 'del' }, { style: 'text-decoration=line-through' }],
    toDOM: () => ['s', 0],
  },
  code: {
    parseDOM: [{ tag: 'code' }],
    toDOM: () => ['code', { class: 'doc-inline-code' }, 0],
  },
  subscript: {
    excludes: 'superscript',
    parseDOM: [{ tag: 'sub' }, { style: 'vertical-align=sub' }],
    toDOM: () => ['sub', 0],
  },
  superscript: {
    excludes: 'subscript',
    parseDOM: [{ tag: 'sup' }, { style: 'vertical-align=super' }],
    toDOM: () => ['sup', 0],
  },
  highlight: {
    attrs: { color: { default: '#FFF1CC' } },
    parseDOM: [
      {
        tag: 'mark',
        getAttrs: (dom: HTMLElement) => ({ color: sanitizeColor(dom.style.backgroundColor) ?? '#FFF1CC' }),
      },
    ],
    toDOM: (mark) => ['mark', { style: `background-color:${mark.attrs.color as string}`, class: 'doc-mark' }, 0],
  },
  textStyle,
  comment: {
    attrs: { id: { default: null } },
    inclusive: false,
    excludes: '',
    parseDOM: [{ tag: 'span[data-comment-id]', getAttrs: (dom: HTMLElement) => ({ id: dom.getAttribute('data-comment-id') }) }],
    toDOM: (mark) => [
      'span',
      {
        class: 'doc-comment',
        'data-comment-id': String(mark.attrs.id),
        title: 'Comment',
      },
      0,
    ],
  },
};

/* -------------------------------------------------------------------------- */
/* Schema                                                                      */
/* -------------------------------------------------------------------------- */

const orderedList: NodeSpec = {
  attrs: { order: { default: 1 }, tight: { default: false } },
  parseDOM: [
    {
      tag: 'ol',
      getAttrs: (dom: HTMLElement) => ({
        order: dom.hasAttribute('start') ? Number(dom.getAttribute('start')) || 1 : 1,
        tight: dom.hasAttribute('data-tight') ? dom.getAttribute('data-tight') === 'true' : false,
      }),
    },
  ],
  toDOM: (node) => [
    'ol',
    {
      start: Number(node.attrs.order) === 1 ? null : String(node.attrs.order),
      class: node.attrs.tight ? 'doc-list doc-list--tight' : 'doc-list',
    },
    0,
  ],
  content: 'list_item+',
  group: 'block',
};

const bulletList: NodeSpec = {
  attrs: { tight: { default: false }, checklist: { default: false }, bullet: { default: null } },
  parseDOM: [
    {
      tag: 'ul',
      getAttrs: (dom: HTMLElement) => ({
        tight: dom.hasAttribute('data-tight') ? dom.getAttribute('data-tight') === 'true' : false,
        checklist: dom.hasAttribute('data-checklist') ? dom.getAttribute('data-checklist') === 'true' : false,
        bullet: dom.getAttribute('data-bullet'),
      }),
    },
  ],
  toDOM: (node) => [
    'ul',
    {
      class: `doc-list${node.attrs.tight ? ' doc-list--tight' : ''}${node.attrs.checklist ? ' doc-list--checklist' : ''}${node.attrs.bullet ? ' doc-list--custom-bullet' : ''}`,
      'data-checklist': node.attrs.checklist ? 'true' : null,
      'data-bullet': node.attrs.bullet ? String(node.attrs.bullet) : null,
    },
    0,
  ],
  content: 'list_item+',
  group: 'block',
};

const commentState: NodeSpec = {
  group: 'block',
  atom: true,
  selectable: false,
  attrs: { threads: { default: [] } },
  parseDOM: [
    {
      tag: 'div[data-inkleaf-comment-state]',
      getAttrs: (dom: HTMLElement) => {
        const raw = dom.getAttribute('data-inkleaf-comment-state') ?? '';
        if (raw.length > 100_000) return { threads: [] };
        try {
          const parsed = JSON.parse(raw) as unknown;
          return { threads: Array.isArray(parsed) ? parsed : [] };
        } catch {
          return { threads: [] };
        }
      },
    },
  ],
  toDOM: (node) => [
    'div',
    {
      class: 'doc-comment-state',
      'data-inkleaf-comment-state': JSON.stringify(node.attrs.threads ?? []),
      'aria-hidden': 'true',
      style: 'display:none',
    },
  ],
};

const listItem: NodeSpec = {
  attrs: { value: { default: null }, checked: { default: null } },
  parseDOM: [
    {
      tag: 'li[data-checklist-item]',
      contentElement: '.checklist-content',
      getAttrs: (dom: HTMLElement) => ({
        value: dom.hasAttribute('data-value') ? Number(dom.getAttribute('data-value')) || null : null,
        checked: dom.getAttribute('data-checked') === 'true',
      }),
    },
    {
      tag: 'li',
      getAttrs: (dom: HTMLElement) => ({
        value: dom.hasAttribute('data-value') ? Number(dom.getAttribute('data-value')) || null : null,
      }),
    },
  ],
  toDOM: (node) => {
    if (typeof node.attrs.checked === 'boolean') {
      const checked = node.attrs.checked as boolean;
      return [
        'li',
        {
          class: checked ? 'doc-checklist-item is-checked' : 'doc-checklist-item',
          'data-checklist-item': 'true',
          'data-checked': String(checked),
        },
        [
          'button',
          {
            type: 'button',
            class: 'checklist-toggle',
            contenteditable: 'false',
            'data-checklist-toggle': 'true',
            role: 'checkbox',
            'aria-checked': String(checked),
            'aria-label': checked ? 'Mark item incomplete' : 'Mark item complete',
            tabindex: '0',
          },
          checked ? '✓' : '',
        ],
        ['div', { class: 'checklist-content' }, 0],
      ];
    }
    return node.attrs.value ? ['li', { 'data-value': String(node.attrs.value) }, 0] : ['li', 0];
  },
  defining: true,
  content: 'paragraph block*',
};

export const schema = new Schema({
  nodes: {
    doc: { content: 'block+' },
    text: { group: 'inline' },
    paragraph,
    heading,
    blockquote,
    horizontal_rule: horizontalRule,
    page_break: pageBreak,
    callout,
    equation,
    bookmark,
    image,
    code_block: codeBlock,
    bullet_list: bulletList,
    ordered_list: orderedList,
    list_item: listItem,
    comment_state: commentState,
    endnote_ref: endnoteRef,
    hard_break: hardBreak,
    table: tableNodesSpec.table,
    table_row: tableNodesSpec.table_row,
    table_cell: tableNodesSpec.table_cell,
    table_header: tableNodesSpec.table_header,
  },
  marks,
});

export type InkleafNode = keyof typeof schema.nodes;
export type InkleafMark = keyof typeof schema.marks;

export const BLOCK_NODES = [
  'paragraph',
  'heading',
  'blockquote',
  'horizontal_rule',
  'page_break',
  'callout',
  'equation',
  'image',
  'code_block',
  'bullet_list',
  'ordered_list',
  'table',
] as const;
