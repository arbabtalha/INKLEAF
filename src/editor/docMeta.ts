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
