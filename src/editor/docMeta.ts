import { DEFAULT_PAGE_SETUP, type PageSetup } from './geometry';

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
    ...overrides,
  };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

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
