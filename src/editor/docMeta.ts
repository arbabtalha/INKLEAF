import { DEFAULT_PAGE_SETUP, type PageSetup } from './geometry';
import type { PageNumberStyle, PagePattern, TableStyle } from './settings';

export type DocLanguage = 'en' | 'ur' | 'ar';

export interface CommentReply {
  id: string;
  author: string;
  createdAt: number;
  body: string;
}

export interface CommentThread {
  id: string;
  author: string;
  createdAt: number;
  body: string;
  resolved: boolean;
  replies: CommentReply[];
}

export interface Endnote {
  id: number;
  text: string;
}

export interface DocMeta {
  version: 1;
  header: string;
  footer: string;
  pageNumbers: boolean;
  differentFirstPage: boolean;
  pageSetup: PageSetup;
  pageColor: string | null;
  watermark: string | null;
  language: DocLanguage;
  comments: CommentThread[];
  endnotes: Endnote[];
  createdAt: number;
  /* EduPDF document settings, normalized with the rest of the native file. */
  wordTarget: number | null;
  headingNumbering: boolean;
  chapterOpener: boolean;
  sectionDividers: boolean;
  firstLineIndent: boolean;
  dropCap: boolean;
  bulletSymbol: string;
  pageBorder: boolean;
  pageBorderColor: string;
  bgPattern: PagePattern;
  pageNumberStyle: PageNumberStyle;
  pageNumberCustom: string;
  watermarkColor: string;
  watermarkOpacity: number;
  watermarkAngle: number;
  marginGuide: boolean;
  headingGlow: boolean;
  headingPreset: string | null;
  styleTheme: string | null;
  academicTheme: string | null;
  fontBody: string | null;
  fontHeading: string | null;
  bodyFontSize: number;
  bodyLineHeight: number;
  h1Color: string;
  h2Color: string;
  h3Color: string;
  h1Size: number;
  h2Size: number;
  h3Size: number;
  columns: 1 | 2 | 3;
  tableStyle: TableStyle;
}

export const LANGUAGE_LABELS: Record<DocLanguage, string> = {
  en: 'English (US)',
  ur: 'Urdu',
  ar: 'Arabic',
};

export function defaultMeta(overrides: Partial<DocMeta> = {}): DocMeta {
  return {
    version: 1,
    header: '',
    footer: '',
    pageNumbers: true,
    differentFirstPage: false,
    pageSetup: { ...DEFAULT_PAGE_SETUP, margins: { ...DEFAULT_PAGE_SETUP.margins } },
    pageColor: null,
    watermark: null,
    language: 'en',
    comments: [],
    endnotes: [],
    createdAt: Date.now(),
    wordTarget: 500,
    headingNumbering: false,
    chapterOpener: false,
    sectionDividers: false,
    firstLineIndent: false,
    dropCap: false,
    bulletSymbol: '•',
    pageBorder: false,
    pageBorderColor: '#1e3a8a',
    bgPattern: 'none',
    pageNumberStyle: 'arabic',
    pageNumberCustom: '',
    watermarkColor: '#14201f',
    watermarkOpacity: 11,
    watermarkAngle: -24,
    marginGuide: false,
    headingGlow: false,
    headingPreset: null,
    styleTheme: null,
    academicTheme: null,
    fontBody: 'Calibri',
    fontHeading: null,
    bodyFontSize: 11,
    bodyLineHeight: 1.45,
    h1Color: '#14201f',
    h2Color: '#14201f',
    h3Color: '#14201f',
    h1Size: 20,
    h2Size: 15,
    h3Size: 12.5,
    columns: 1,
    tableStyle: 'default',
    ...overrides,
  };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const booleanValue = (value: unknown, fallback: boolean): boolean => typeof value === 'boolean' ? value : fallback;
const textValue = (value: unknown, fallback: string, max = 500): string => typeof value === 'string' ? value.slice(0, max) : fallback;
const numberValue = (value: unknown, fallback: number, min: number, max: number): number =>
  typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
const choiceValue = <T>(value: unknown, choices: readonly T[], fallback: T): T =>
  choices.includes(value as T) ? value as T : fallback;
const colorValue = (value: unknown, fallback: string): string => isSafePageColor(value) ? value : fallback;

export function isSafePageColor(value: unknown): value is string {
  return typeof value === 'string' && /^#(?:[\da-f]{3}|[\da-f]{4}|[\da-f]{6}|[\da-f]{8})$/i.test(value);
}

/** Restore safe defaults around untrusted or older document metadata. */
export function normalizeDocMeta(input: unknown): DocMeta {
  const source = isRecord(input) ? input : {};
  const base = defaultMeta();
  const setup = isRecord(source.pageSetup) ? source.pageSetup : {};
  const margins = isRecord(setup.margins) ? setup.margins : {};
  const margin = (key: keyof PageSetup['margins']) => {
    const value = margins[key];
    return typeof value === 'number' && Number.isFinite(value)
      ? Math.min(4, Math.max(0.2, value))
      : base.pageSetup.margins[key];
  };
  const size = ['a4', 'letter', 'legal', 'a5'].includes(String(setup.size))
    ? (setup.size as PageSetup['size'])
    : base.pageSetup.size;
  const orientation = setup.orientation === 'landscape' ? 'landscape' : 'portrait';
  const comments: CommentThread[] = Array.isArray(source.comments)
    ? source.comments.flatMap((item) => {
        if (!isRecord(item) || typeof item.id !== 'string' || typeof item.body !== 'string') return [];
        const replies = Array.isArray(item.replies)
          ? item.replies.flatMap((reply) => {
              if (!isRecord(reply) || typeof reply.id !== 'string' || typeof reply.body !== 'string') return [];
              return [{
                id: reply.id.slice(0, 160),
                author: typeof reply.author === 'string' ? reply.author.slice(0, 160) : 'You',
                createdAt: typeof reply.createdAt === 'number' && Number.isFinite(reply.createdAt) ? reply.createdAt : Date.now(),
                body: reply.body.slice(0, 20_000),
              }];
            })
          : [];
        return [{
          id: item.id.slice(0, 160),
          author: typeof item.author === 'string' ? item.author.slice(0, 160) : 'You',
          createdAt: typeof item.createdAt === 'number' && Number.isFinite(item.createdAt) ? item.createdAt : Date.now(),
          body: item.body.slice(0, 20_000),
          resolved: item.resolved === true,
          replies,
        }];
      })
    : [];
  const endnotes = Array.isArray(source.endnotes)
    ? source.endnotes.flatMap((item) => {
        if (!isRecord(item) || typeof item.text !== 'string') return [];
        const id = Number(item.id);
        if (!Number.isInteger(id) || id < 1) return [];
        return [{ id, text: item.text.slice(0, 20_000) }];
      })
    : [];

  return {
    version: 1,
    header: typeof source.header === 'string' ? source.header.slice(0, 10_000) : base.header,
    footer: typeof source.footer === 'string' ? source.footer.slice(0, 10_000) : base.footer,
    pageNumbers: source.pageNumbers !== false,
    differentFirstPage: source.differentFirstPage === true,
    pageSetup: { size, orientation, margins: { top: margin('top'), bottom: margin('bottom'), left: margin('left'), right: margin('right') } },
    pageColor: isSafePageColor(source.pageColor) ? source.pageColor : null,
    watermark: typeof source.watermark === 'string' ? source.watermark.slice(0, 500) || null : null,
    language: source.language === 'ur' || source.language === 'ar' ? source.language : 'en',
    comments,
    endnotes,
    createdAt: typeof source.createdAt === 'number' && Number.isFinite(source.createdAt) ? source.createdAt : base.createdAt,
    wordTarget: source.wordTarget === null ? null : numberValue(source.wordTarget, base.wordTarget ?? 500, 1, 1_000_000),
    headingNumbering: booleanValue(source.headingNumbering, base.headingNumbering),
    chapterOpener: booleanValue(source.chapterOpener, base.chapterOpener),
    sectionDividers: booleanValue(source.sectionDividers, base.sectionDividers),
    firstLineIndent: booleanValue(source.firstLineIndent, base.firstLineIndent),
    dropCap: booleanValue(source.dropCap, base.dropCap),
    bulletSymbol: textValue(source.bulletSymbol, base.bulletSymbol, 8) || '•',
    pageBorder: booleanValue(source.pageBorder, base.pageBorder),
    pageBorderColor: colorValue(source.pageBorderColor, base.pageBorderColor),
    bgPattern: choiceValue<PagePattern>(source.bgPattern, ['none', 'grid', 'lines'], base.bgPattern),
    pageNumberStyle: choiceValue<PageNumberStyle>(source.pageNumberStyle, ['arabic', 'roman', 'none', 'custom'], base.pageNumberStyle),
    pageNumberCustom: textValue(source.pageNumberCustom, base.pageNumberCustom, 30),
    watermarkColor: colorValue(source.watermarkColor, base.watermarkColor),
    watermarkOpacity: numberValue(source.watermarkOpacity, base.watermarkOpacity, 1, 100),
    watermarkAngle: numberValue(source.watermarkAngle, base.watermarkAngle, -180, 180),
    marginGuide: booleanValue(source.marginGuide, base.marginGuide),
    headingGlow: booleanValue(source.headingGlow, base.headingGlow),
    headingPreset: typeof source.headingPreset === 'string' ? source.headingPreset.slice(0, 80) : null,
    styleTheme: typeof source.styleTheme === 'string' ? source.styleTheme.slice(0, 80) : null,
    academicTheme: typeof source.academicTheme === 'string' ? source.academicTheme.slice(0, 80) : null,
    fontBody: typeof source.fontBody === 'string' ? source.fontBody.slice(0, 80) : base.fontBody,
    fontHeading: typeof source.fontHeading === 'string' ? source.fontHeading.slice(0, 80) : null,
    bodyFontSize: numberValue(source.bodyFontSize, base.bodyFontSize, 6, 72),
    bodyLineHeight: numberValue(source.bodyLineHeight, base.bodyLineHeight, 0.8, 4),
    h1Color: colorValue(source.h1Color, base.h1Color),
    h2Color: colorValue(source.h2Color, base.h2Color),
    h3Color: colorValue(source.h3Color, base.h3Color),
    h1Size: numberValue(source.h1Size, base.h1Size, 8, 72),
    h2Size: numberValue(source.h2Size, base.h2Size, 8, 72),
    h3Size: numberValue(source.h3Size, base.h3Size, 8, 72),
    columns: choiceValue<1 | 2 | 3>(source.columns, [1, 2, 3], base.columns),
    tableStyle: choiceValue<TableStyle>(source.tableStyle, ['default', 'colorful', 'striped', 'minimal', 'thick', 'mcq'], base.tableStyle),
  };
}

/** Rich text in a comment body is not interpreted: it is rendered as text. */
export function commentById(meta: DocMeta, id: string): CommentThread | undefined {
  return meta.comments.find((c) => c.id === id);
}

export function nextCommentId(meta: DocMeta): string {
  let n = meta.comments.length + 1;
  while (meta.comments.some((c) => c.id === `c${n}`)) n += 1;
  return `c${n}`;
}

export function nextEndnoteNumber(meta: DocMeta): number {
  return meta.endnotes.reduce((max, note) => Math.max(max, note.id), 0) + 1;
}
