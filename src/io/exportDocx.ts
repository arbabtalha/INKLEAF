import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  Footer,
  Header,
  HeadingLevel,
  ImageRun,
  LevelFormat,
  PageNumber,
  PageOrientation,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  UnderlineType,
  WidthType,
  type ILevelsOptions,
  type IRunOptions,
  type ISectionOptions,
} from 'docx';
import type { Mark, Node as PMNode } from 'prosemirror-model';
import type { DocMeta } from '../editor/docMeta';
import { geometryFor } from '../editor/geometry';
import { FONT_STACKS } from '../editor/schema';
import { dataUrlToBytes } from '../lib/download';

interface ImageInfo {
  width: number;
  height: number;
  type: 'png' | 'jpg' | 'gif' | 'bmp';
  data: Uint8Array;
}

export interface DocxExportInput {
  doc: PMNode;
  meta: DocMeta;
  name: string;
}

const PX_TO_TWIPS = 15;
const hex = (color: string | null | undefined): string | undefined => {
  if (!color) return undefined;
  const value = color.trim();
  if (/^#[0-9a-f]{3}$/i.test(value)) {
    return value
      .slice(1)
      .split('')
      .map((c) => c + c)
      .join('')
      .toUpperCase();
  }
  if (/^#[0-9a-f]{6}$/i.test(value)) return value.slice(1).toUpperCase();
  return undefined;
};

function defaultsFont(meta: DocMeta): string {
  return meta.fontBody ?? 'Calibri';
}

function alignmentFor(align: string | null): (typeof AlignmentType)[keyof typeof AlignmentType] {
  switch (align) {
    case 'center':
      return AlignmentType.CENTER;
    case 'right':
      return AlignmentType.RIGHT;
    case 'justify':
      return AlignmentType.JUSTIFIED;
    default:
      return AlignmentType.LEFT;
  }
}

function imageTypeFromMime(mime: string): ImageInfo['type'] | null {
  switch (mime) {
    case 'image/png':
      return 'png';
    case 'image/jpeg':
    case 'image/jpg':
      return 'jpg';
    case 'image/gif':
      return 'gif';
    case 'image/bmp':
      return 'bmp';
    default:
      return null;
  }
}

async function loadImages(doc: PMNode): Promise<Map<string, ImageInfo>> {
  const sources = new Set<string>();
  doc.descendants((node) => {
    if (node.type.name === 'image' && typeof node.attrs.src === 'string' && node.attrs.src.startsWith('data:')) {
      sources.add(node.attrs.src);
    }
    return true;
  });

  const map = new Map<string, ImageInfo>();
  await Promise.all(
    [...sources].map(async (src) => {
      try {
        const { bytes, mime } = dataUrlToBytes(src);
        const type = imageTypeFromMime(mime);
        if (!type) return;
        const size = await new Promise<{ width: number; height: number }>((resolve, reject) => {
          const image = new Image();
          image.onload = () => resolve({ width: image.naturalWidth || 480, height: image.naturalHeight || 320 });
          image.onerror = () => reject(new Error('Image could not be decoded'));
          image.src = src;
        });
        map.set(src, { ...size, type, data: bytes });
      } catch {
        // An image that cannot be re-encoded is written as its alt text.
      }
    }),
  );
  return map;
}

type MutableRunOptions = { -readonly [K in keyof IRunOptions]: IRunOptions[K] };

function textRunOptions(marks: readonly Mark[], defaults: { font: string; size: number; color?: string }): IRunOptions {
  const options: MutableRunOptions = { font: defaults.font, size: defaults.size * 2, ...(defaults.color ? { color: hex(defaults.color) } : {}) };
  for (const mark of marks) {
    switch (mark.type.name) {
      case 'strong':
        options.bold = true;
        break;
      case 'em':
        options.italics = true;
        break;
      case 'underline':
        options.underline = { type: UnderlineType.SINGLE };
        break;
      case 'strike':
        options.strike = true;
        break;
      case 'subscript':
        options.subScript = true;
        break;
      case 'superscript':
        options.superScript = true;
        break;
      case 'code':
        options.font = 'Courier New';
        break;
      case 'highlight':
        options.shading = { fill: hex(mark.attrs.color as string) ?? 'FFF1CC' };
        break;
      case 'textStyle': {
        const color = hex(mark.attrs.color as string | null);
        if (color) options.color = color;
        if (mark.attrs.fontFamily) options.font = String(mark.attrs.fontFamily);
        if (mark.attrs.fontSize) options.size = Math.round(Number(mark.attrs.fontSize) * 2);
        if (mark.attrs.letterSpacing) options.characterSpacing = Math.round(Number(mark.attrs.letterSpacing) * 20);
        break;
      }
      default:
        break;
    }
  }
  return options as IRunOptions;
}

function inlineToRuns(node: PMNode, images: Map<string, ImageInfo>, defaults: { font: string; size: number; color?: string }, contentWidth: number): (TextRun | ExternalHyperlink)[] {
  const runs: (TextRun | ExternalHyperlink)[] = [];
  node.forEach((child) => {
    if (child.isText) {
      const text = child.text ?? '';
      if (!text) return;
      const link = child.marks.find((mark) => mark.type.name === 'link');
      const options = textRunOptions(child.marks, defaults);
      if (link && typeof link.attrs.href === 'string' && !link.attrs.href.startsWith('#')) {
        runs.push(new ExternalHyperlink({ link: link.attrs.href, children: [new TextRun({ ...options, text })] }));
      } else {
        runs.push(new TextRun({ ...options, text }));
      }
      return;
    }
    if (child.type.name === 'hard_break') {
      runs.push(new TextRun({ break: 1 }));
      return;
    }
    if (child.type.name === 'endnote_ref') {
      runs.push(new TextRun({ superScript: true, text: String(child.attrs.n), size: Math.round(defaults.size * 0.7 * 2) }));
      return;
    }
    if (child.type.name === 'image') {
      const run = imageRunFor(child, images, contentWidth);
      runs.push(run ?? new TextRun({ text: String(child.attrs.alt || '[image]'), italics: true }));
      return;
    }
    if (child.type.name === 'bookmark') {
      runs.push(new TextRun({ text: String(child.attrs.label || child.attrs.id || 'Bookmark'), ...textRunOptions([], defaults) }));
    }
  });
  return runs;
}

function imageRunFor(node: PMNode, images: Map<string, ImageInfo>, contentWidth: number): TextRun | null {
  const info = typeof node.attrs.src === 'string' ? images.get(node.attrs.src) : undefined;
  if (!info) return null;
  const width = Math.max(48, Math.round((contentWidth * Math.min(100, Math.max(10, Number(node.attrs.width) || 100))) / 100));
  const height = Math.round((width * info.height) / info.width);
  return new TextRun({
    children: [
      new ImageRun({
        type: info.type,
        data: info.data,
        transformation: { width, height },
        altText: {
          name: String(node.attrs.alt ?? ''),
          description: String(node.attrs.alt ?? ''),
          title: String(node.attrs.alt ?? ''),
        },
      }),
    ],
  });
}

function paragraphFor(
  node: PMNode,
  images: Map<string, ImageInfo>,
  meta: DocMeta,
  contentWidth: number,
  extra: { bulletLevel?: number; numbering?: { reference: string; level: number; instance: number }; pageBreakBefore?: boolean; checklistPrefix?: string } = {},
): Paragraph {
  const attrs = node.attrs as Record<string, unknown>;
  const isHeading = node.type.name === 'heading';
  const level = isHeading ? Math.min(6, Number(attrs.level) || 1) : 0;
  const headingSize = level === 1 ? meta.h1Size : level === 2 ? meta.h2Size : level === 3 ? meta.h3Size : meta.bodyFontSize;
  const headingColor = level === 1 ? meta.h1Color : level === 2 ? meta.h2Color : meta.h3Color;
  const defaults = {
    font: isHeading ? (meta.fontHeading ?? meta.fontBody ?? 'Calibri') : (meta.fontBody ?? 'Calibri'),
    size: isHeading ? headingSize : meta.bodyFontSize,
    color: isHeading ? headingColor : undefined,
  };
  const variant = attrs.variant as string | null;

  if (variant === 'title' || variant === 'subtitle' || variant === 'caption') {
    const text = node.textBetween(0, node.content.size, ' ');
    const size = variant === 'title' ? 56 : variant === 'subtitle' ? 28 : 20;
    return new Paragraph({
      children: [
        new TextRun({
          text: `${extra.checklistPrefix ?? ''}${text || ' '}`,
          bold: variant === 'title',
          italics: variant !== 'title',
          size,
          color: variant === 'caption' ? '4E5D5B' : undefined,
          font: 'Calibri',
        }),
      ],
      alignment: alignmentFor(attrs.align as string | null),
      spacing: { before: 120, after: variant === 'title' ? 160 : 120 },
      bidirectional: attrs.dir === 'rtl',
      pageBreakBefore: extra.pageBreakBefore,
    });
  }

  const runs = inlineToRuns(node, images, defaults, contentWidth);
  if (attrs.numberLabel) runs.unshift(new TextRun({ text: `${String(attrs.numberLabel)} `, bold: isHeading, font: defaults.font, size: Math.round(defaults.size * 2), color: hex(defaults.color) }));
  if (extra.checklistPrefix) runs.unshift(new TextRun({ text: extra.checklistPrefix, font: 'Arial', size: 20 }));
  const headingLevels = [
    HeadingLevel.HEADING_1,
    HeadingLevel.HEADING_2,
    HeadingLevel.HEADING_3,
    HeadingLevel.HEADING_4,
    HeadingLevel.HEADING_5,
    HeadingLevel.HEADING_6,
  ];

  return new Paragraph({
    heading: isHeading ? headingLevels[level - 1] : undefined,
    children: runs.length ? runs : [new TextRun({ text: '' })],
    alignment: alignmentFor(attrs.align as string | null),
    bidirectional: attrs.dir === 'rtl',
    pageBreakBefore: extra.pageBreakBefore,
    bullet: extra.bulletLevel != null ? { level: Math.min(8, extra.bulletLevel) } : undefined,
    numbering: extra.numbering,
    indent: attrs.indent || attrs.firstLineIndent ? {
      left: attrs.indent ? Math.round(Number(attrs.indent) * 720) : undefined,
      firstLine: attrs.firstLineIndent ? 360 : undefined,
    } : undefined,
    spacing: {
      line: attrs.lineHeight ? Math.round(Number(attrs.lineHeight) * 240) : 276,
      before: attrs.spaceBefore != null ? Math.round(Number(attrs.spaceBefore) * 20) : undefined,
      after: attrs.spaceAfter != null ? Math.round(Number(attrs.spaceAfter) * 20) : undefined,
    },
    shading: attrs.shading || attrs.coverStyle ? { fill: hex(attrs.shading as string) ?? (attrs.coverStyle === 'modern' ? '344E7D' : attrs.coverStyle === 'urdu' ? 'FFFDF0' : 'E8EEF9') } : undefined,
    border: attrs.border || attrs.coverStyle === 'minimal'
      ? {
          top: { style: BorderStyle.SINGLE, size: 4, color: '7C8D8A' },
          bottom: { style: BorderStyle.SINGLE, size: 4, color: '7C8D8A' },
          left: { style: BorderStyle.SINGLE, size: 4, color: '7C8D8A' },
          right: { style: BorderStyle.SINGLE, size: 4, color: '7C8D8A' },
        }
      : undefined,
  });
}

function listParagraphs(
  list: PMNode,
  level: number,
  instance: number,
  images: Map<string, ImageInfo>,
  meta: DocMeta,
  contentWidth: number,
  state: { orderedInstances: number },
): Paragraph[] {
  const out: Paragraph[] = [];
  const kind = list.type.name;
  const currentInstance = kind === 'ordered_list' ? ++state.orderedInstances : 0;
  list.forEach((item) => {
    const first = item.firstChild;
    if (first) {
      if (first.type.name === 'paragraph' || first.type.name === 'heading') {
        const checklistItem = typeof item.attrs.checked === 'boolean';
        out.push(
          paragraphFor(first, images, meta, contentWidth, {
            bulletLevel: kind === 'bullet_list' && !checklistItem ? level : undefined,
            numbering: kind === 'ordered_list' ? { reference: 'inkleaf-ordered', level: Math.min(8, level), instance: currentInstance || instance + 1 } : undefined,
            checklistPrefix: checklistItem ? (item.attrs.checked ? '☑ ' : '☐ ') : undefined,
          }),
        );
      }
    }
    item.forEach((child, _offset, index) => {
      if (index === 0) return;
      if (child.type.name === 'bullet_list' || child.type.name === 'ordered_list') {
        out.push(...listParagraphs(child, level + 1, instance, images, meta, contentWidth, state));
      } else if (child.type.name === 'paragraph' || child.type.name === 'heading') {
        out.push(paragraphFor(child, images, meta, contentWidth, { bulletLevel: kind === 'bullet_list' ? level + 1 : undefined }));
      }
    });
  });
  return out;
}

function blockToChildren(
  node: PMNode,
  images: Map<string, ImageInfo>,
  meta: DocMeta,
  contentWidth: number,
  state: { orderedInstances: number; pageBreakBefore: boolean },
): (Paragraph | Table)[] {
  switch (node.type.name) {
    case 'paragraph':
    case 'heading': {
      const paragraph = paragraphFor(node, images, meta, contentWidth, { pageBreakBefore: state.pageBreakBefore });
      state.pageBreakBefore = false;
      return [paragraph];
    }
    case 'page_break': {
      state.pageBreakBefore = true;
      return [];
    }
    case 'horizontal_rule': {
      const style = String(node.attrs.style ?? 'simple');
      const character = String(node.attrs.character ?? '---');
      return [
        new Paragraph({
          border: style === 'simple' || style === 'auto' ? { bottom: { style: BorderStyle.SINGLE, size: 6, color: 'CBD3D1' } } : undefined,
          children: [new TextRun({ text: style === 'simple' ? '' : character || '---', font: defaultsFont(meta), size: 20 })],
          alignment: style === 'simple' ? undefined : AlignmentType.CENTER,
          spacing: { before: 120, after: 120 },
        }),
      ];
    }
    case 'callout': {
      const children: Paragraph[] = [];
      const fills: Record<string, string> = { info: 'EFF6FF', warning: 'FFFbeb'.toUpperCase(), tip: 'F0FDF4', note: 'FAF5FF', important: 'FEF2F2', urdu: 'FFFDF0' };
      node.forEach((child) => {
        if (child.type.name === 'paragraph' || child.type.name === 'heading') {
          children.push(new Paragraph({
            children: inlineToRuns(child, images, { font: defaultsFont(meta), size: meta.bodyFontSize }, contentWidth),
            border: { left: { style: BorderStyle.SINGLE, size: 16, color: '3B82F6' } },
            shading: { fill: fills[String(node.attrs.variant ?? 'info')] ?? fills.info },
            spacing: { before: 80, after: 80 },
          }));
        }
      });
      return children.length ? children : [new Paragraph({ children: [new TextRun({ text: node.textContent })] })];
    }
    case 'equation': {
      const number = node.attrs.number == null ? '' : ` (${String(node.attrs.number)})`;
      return [new Paragraph({
        children: [new TextRun({ text: node.textContent || 'Equation', font: defaultsFont(meta), size: Math.round(meta.bodyFontSize * 2) }), new TextRun({ text: number, bold: true })],
        alignment: AlignmentType.CENTER,
        spacing: { before: 120, after: 120 },
      })];
    }
    case 'image': {
      const run = imageRunFor(node, images, contentWidth);
      const align = String(node.attrs.align ?? 'center');
      return [
        new Paragraph({
          children: run ? [run] : [new TextRun({ text: String(node.attrs.alt || '[image]'), italics: true })],
          alignment: alignmentFor(align),
          spacing: { before: 120, after: 120 },
        }),
      ];
    }
    case 'blockquote': {
      const children: Paragraph[] = [];
      node.forEach((child) => {
        if (child.type.name === 'paragraph') {
          children.push(
            new Paragraph({
              children: inlineToRuns(child, images, { font: 'Calibri', size: 11 }, contentWidth),
              indent: { left: 480 },
              border: { left: { style: BorderStyle.SINGLE, size: 12, color: '0B6B63' } },
              spacing: { before: 120, after: 120 },
            }),
          );
        }
      });
      return children;
    }
    case 'code_block': {
      return [
        new Paragraph({
          children: [new TextRun({ text: node.textContent, font: 'Courier New', size: 20 })],
          shading: { fill: 'F5F7F6' },
          spacing: { before: 120, after: 120 },
        }),
      ];
    }
    case 'bullet_list':
    case 'ordered_list': {
      return listParagraphs(node, 0, 0, images, meta, contentWidth, state);
    }
    case 'table': {
      const rows: TableRow[] = [];
      const tableStyle = String(node.attrs.style ?? 'default');
      let rowIndex = 0;
      node.forEach((row) => {
        const currentRow = rowIndex++;
        const cells: TableCell[] = [];
        row.forEach((cell) => {
          const cellChildren: (Paragraph | Table)[] = [];
          cell.forEach((child) => {
            cellChildren.push(
              ...blockToChildren(child, images, meta, Math.max(120, contentWidth / Math.max(1, row.childCount) - 24), {
                orderedInstances: state.orderedInstances,
                pageBreakBefore: false,
              }),
            );
          });
          const background = cell.attrs.background
            ? hex(String(cell.attrs.background))
            : tableStyle === 'striped' && currentRow % 2 === 1 ? 'F1F5F4'
              : tableStyle === 'colorful' && currentRow === 0 ? 'E8EEF9'
                : undefined;
          cells.push(
            new TableCell({
              children: cellChildren.length ? cellChildren : [new Paragraph({ children: [new TextRun({ text: '' })] })],
              columnSpan: Number(cell.attrs.colspan) > 1 ? Number(cell.attrs.colspan) : undefined,
              rowSpan: Number(cell.attrs.rowspan) > 1 ? Number(cell.attrs.rowspan) : undefined,
              shading: background ? { fill: background } : undefined,
              width: { size: 100 / Math.max(1, row.childCount), type: WidthType.PERCENTAGE },
            }),
          );
        });
        rows.push(new TableRow({ children: cells, tableHeader: false }));
      });
      return [
        new Table({
          rows,
          width: { size: 100, type: WidthType.PERCENTAGE },
          borders: tableStyle === 'minimal' || tableStyle === 'mcq'
            ? { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE }, insideHorizontal: { style: BorderStyle.NONE }, insideVertical: { style: BorderStyle.NONE } }
            : tableStyle === 'thick'
              ? { top: { style: BorderStyle.DOUBLE, size: 12, color: '14201F' }, bottom: { style: BorderStyle.DOUBLE, size: 12, color: '14201F' }, left: { style: BorderStyle.DOUBLE, size: 12, color: '14201F' }, right: { style: BorderStyle.DOUBLE, size: 12, color: '14201F' } }
              : undefined,
        }),
      ];
    }
    default:
      return [];
  }
}

function footnoteAppendix(meta: DocMeta, contentWidth: number): Paragraph[] {
  if (!meta.endnotes.length) return [];
  const out: Paragraph[] = [
    new Paragraph({
      children: [new TextRun({ text: 'Notes', bold: true, size: 24 })],
      spacing: { before: 360, after: 120 },
    }),
  ];
  for (const note of [...meta.endnotes].sort((a, b) => a.id - b.id)) {
    out.push(
      new Paragraph({
        children: [new TextRun({ text: `${note.id}. ${note.text}`, size: 20 })],
        indent: { left: 360, hanging: 360 },
      }),
    );
  }
  void contentWidth;
  return out;
}

function commentAppendix(doc: PMNode, meta: DocMeta): Paragraph[] {
  if (!meta.comments.length) return [];
  const anchors = new Map<string, string>();
  doc.descendants((node) => {
    if (!node.isText) return true;
    for (const mark of node.marks) {
      if (mark.type.name !== 'comment') continue;
      const id = String(mark.attrs.id);
      anchors.set(id, `${anchors.get(id) ?? ''}${node.text ?? ''}`);
    }
    return true;
  });

  const out: Paragraph[] = [
    new Paragraph({
      children: [new TextRun({ text: 'Comments', bold: true, size: 24 })],
      spacing: { before: 480, after: 120 },
    }),
  ];
  for (const comment of meta.comments) {
    const anchor = (anchors.get(comment.id) ?? '').slice(0, 160);
    out.push(
      new Paragraph({
        children: [
          new TextRun({ text: `${comment.author} · ${new Date(comment.createdAt).toLocaleString()}`, bold: true, size: 18, color: '4E5D5B' }),
          new TextRun({ text: anchor ? `  “${anchor}”` : '', italics: true, size: 18, color: '4E5D5B' }),
          new TextRun({ text: `\n${comment.body}`, size: 20 }),
        ],
        spacing: { after: 120 },
        indent: { left: 240 },
      }),
    );
    for (const reply of comment.replies) {
      out.push(
        new Paragraph({
          children: [new TextRun({ text: `${reply.author}: ${reply.body}`, size: 18, color: '4E5D5B' })],
          indent: { left: 600 },
        }),
      );
    }
  }
  return out;
}

export async function buildDocx({ doc, meta, name }: DocxExportInput): Promise<Blob> {
  const geometry = geometryFor(meta.pageSetup);
  const images = await loadImages(doc);
  const state = { orderedInstances: 0, pageBreakBefore: false };
  const children: (Paragraph | Table)[] = [];

  doc.forEach((node) => {
    children.push(...blockToChildren(node, images, meta, geometry.contentWidth, state));
  });

  if (state.pageBreakBefore) {
    children.push(new Paragraph({ children: [new TextRun({ text: '' })], pageBreakBefore: true }));
  }

  children.push(...footnoteAppendix(meta, geometry.contentWidth));
  children.push(...commentAppendix(doc, meta));

  const header = meta.header
    ? new Header({
        children: [
          new Paragraph({
            children: [new TextRun({ text: meta.header, size: 18, color: '4E5D5B' })],
            alignment: AlignmentType.LEFT,
          }),
        ],
      })
    : undefined;

  const footerChildren: TextRun[] = [];
  if (meta.footer) footerChildren.push(new TextRun({ text: meta.footer, size: 18, color: '4E5D5B' }));
  if (meta.pageNumbers) {
    footerChildren.push(
      new TextRun({
        children: ['   Page ', PageNumber.CURRENT, ' of ', PageNumber.TOTAL_PAGES],
        size: 18,
        color: '4E5D5B',
      }),
    );
  }
  const footer = footerChildren.length ? new Footer({ children: [new Paragraph({ children: footerChildren })] }) : undefined;

  const levels: ILevelsOptions[] = Array.from({ length: 9 }, (_unused, level) => ({
    level,
    format: LevelFormat.DECIMAL,
    text: `%${level + 1}.`,
    alignment: AlignmentType.START,
    style: {
      paragraph: {
        indent: { left: 720 * (level + 1), hanging: 360 },
      },
    },
  }));

  const section: ISectionOptions = {
    properties: {
      page: {
        size: {
          width: Math.round(geometry.width * PX_TO_TWIPS),
          height: Math.round(geometry.height * PX_TO_TWIPS),
          orientation: meta.pageSetup.orientation === 'landscape' ? PageOrientation.LANDSCAPE : PageOrientation.PORTRAIT,
        },
        margin: {
          top: Math.round(meta.pageSetup.margins.top * 1440),
          bottom: Math.round(meta.pageSetup.margins.bottom * 1440),
          left: Math.round(meta.pageSetup.margins.left * 1440),
          right: Math.round(meta.pageSetup.margins.right * 1440),
        },
      },
      titlePage: meta.differentFirstPage,
    },
    headers: header
      ? meta.differentFirstPage
        ? { default: header, first: new Header({ children: [new Paragraph({ children: [new TextRun({ text: '' })] })] }) }
        : { default: header }
      : undefined,
    footers: footer
      ? meta.differentFirstPage
        ? { default: footer, first: new Footer({ children: [new Paragraph({ children: [new TextRun({ text: '' })] })] }) }
        : { default: footer }
      : undefined,
    children,
  };

  const document = new Document({
    creator: 'INKLEAF',
    title: name,
    description: 'Written in INKLEAF, a local-first word processor for the browser.',
    lastModifiedBy: 'INKLEAF',
    numbering: { config: [{ reference: 'inkleaf-ordered', levels }] },
    sections: [section],
  });

  return Packer.toBlob(document);
}

export function documentFontsUsed(doc: PMNode): string[] {
  const fonts = new Set<string>();
  doc.descendants((node) => {
    for (const mark of node.marks) {
      if (mark.type.name === 'textStyle' && mark.attrs.fontFamily) fonts.add(String(mark.attrs.fontFamily));
    }
    return true;
  });
  return [...fonts].filter((font) => font in FONT_STACKS);
}
