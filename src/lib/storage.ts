import { openDB, type IDBPDatabase } from 'idb';
import type { DocMeta } from '../editor/docMeta';
import type { PasteBehavior, StoredDocSummary, VersionSummary } from '../app/types';
import type { Node as PMNode } from 'prosemirror-model';

/**
 * Local-first storage. Documents, snapshots and preferences never leave the
 * browser. If IndexedDB is unavailable (private mode in some browsers), the
 * store degrades to localStorage and says so through `storageWarning()`.
 */

export interface StoredDoc {
  id: string;
  name: string;
  updatedAt: number;
  words: number;
  pages: number;
  doc: unknown;
  meta: DocMeta;
}

export interface StoredVersion {
  id: string;
  docId: string;
  name: string;
  createdAt: number;
  words: number;
  doc: unknown;
  meta: DocMeta;
}

const DB_NAME = 'inkleaf';
const DB_VERSION = 1;
const LAST_DOC_KEY = 'inkleaf:last-doc';
const PREFIX = 'inkleaf:';

let dbPromise: Promise<IDBPDatabase> | null = null;
let fallback = false;

function db(): Promise<IDBPDatabase> {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(database) {
        database.createObjectStore('docs', { keyPath: 'id' });
        database.createObjectStore('versions', { keyPath: 'id' });
      },
    }).catch((error) => {
      fallback = true;
      throw error;
    });
  }
  return dbPromise;
}

function readLocal<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeLocal(key: string, value: unknown): void {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // Quota exhausted: the caller surfaces the save error.
    throw new Error('Local storage is full. Remove an old document or version.');
  }
}

function allLocalDocs(): StoredDoc[] {
  const docs: StoredDoc[] = [];
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (!key?.startsWith(`${PREFIX}doc:`)) continue;
      const doc = readLocal<StoredDoc>(key.slice(PREFIX.length));
      if (doc) docs.push(doc);
    }
  } catch {
    // Ignore a storage that disappeared mid-read.
  }
  return docs;
}

export function storageWarning(): string | null {
  return fallback ? 'This browser blocks IndexedDB, so INKLEAF is using limited local storage.' : null;
}

export async function saveDoc(doc: StoredDoc): Promise<void> {
  try {
    await (await db()).put('docs', doc);
  } catch {
    writeLocal(`doc:${doc.id}`, doc);
  }
  try {
    localStorage.setItem(LAST_DOC_KEY, doc.id);
  } catch {
    // Not fatal: the document itself was saved.
  }
}

export async function loadDoc(id: string): Promise<StoredDoc | null> {
  try {
    const found = (await (await db()).get('docs', id)) as StoredDoc | undefined;
    if (found) return found;
  } catch {
    // fall through to localStorage
  }
  return readLocal<StoredDoc>(`doc:${id}`);
}

export async function deleteDoc(id: string): Promise<void> {
  try {
    await (await db()).delete('docs', id);
  } catch {
    // fall through
  }
  try {
    localStorage.removeItem(`${PREFIX}doc:${id}`);
  } catch {
    // ignore
  }
}

export async function listDocs(): Promise<StoredDocSummary[]> {
  let docs: StoredDoc[] = [];
  try {
    docs = (await (await db()).getAll('docs')) as StoredDoc[];
  } catch {
    docs = allLocalDocs();
  }
  return docs
    .map((doc) => ({ id: doc.id, name: doc.name, updatedAt: doc.updatedAt, words: doc.words, pages: doc.pages }))
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export function lastDocId(): string | null {
  try {
    return localStorage.getItem(LAST_DOC_KEY);
  } catch {
    return null;
  }
}

export async function saveVersion(version: StoredVersion): Promise<void> {
  try {
    await (await db()).put('versions', version);
  } catch {
    writeLocal(`version:${version.id}`, version);
  }
}

export async function listVersions(docId: string): Promise<VersionSummary[]> {
  let versions: StoredVersion[] = [];
  try {
    versions = (await (await db()).getAll('versions')) as StoredVersion[];
  } catch {
    versions = [];
    try {
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i);
        if (!key?.startsWith(`${PREFIX}version:`)) continue;
        const version = readLocal<StoredVersion>(key.slice(PREFIX.length));
        if (version) versions.push(version);
      }
    } catch {
      // ignore
    }
  }
  return versions
    .filter((version) => version.docId === docId)
    .map((version) => ({
      id: version.id,
      docId: version.docId,
      name: version.name,
      createdAt: version.createdAt,
      words: version.words,
    }))
    .sort((a, b) => b.createdAt - a.createdAt);
}

export async function loadVersion(id: string): Promise<StoredVersion | null> {
  try {
    const found = (await (await db()).get('versions', id)) as StoredVersion | undefined;
    if (found) return found;
  } catch {
    // fall through
  }
  return readLocal<StoredVersion>(`version:${id}`);
}

export async function deleteVersion(id: string): Promise<void> {
  try {
    await (await db()).delete('versions', id);
  } catch {
    // fall through
  }
  try {
    localStorage.removeItem(`${PREFIX}version:${id}`);
  } catch {
    // ignore
  }
}

/** Keep only the newest `limit` snapshots for a document. */
export async function trimVersions(docId: string, limit = 20): Promise<void> {
  const versions = await listVersions(docId);
  for (const version of versions.slice(limit)) {
    await deleteVersion(version.id);
  }
}

/* Preferences -------------------------------------------------------------- */

const PREFS_KEY = 'prefs';

export interface Prefs {
  theme: 'light' | 'dark';
  ribbonMode: 'classic' | 'simple';
  ruler: boolean;
  spellcheck: boolean;
  pasteBehavior: PasteBehavior;
  markdownTyping: boolean;
  autoFormatBold: boolean;
  zoom: number;
  splitScreen: boolean;
  repeatedWords: boolean;
}

export function loadPrefs(): Partial<Prefs> {
  return readLocal<Partial<Prefs>>(PREFS_KEY) ?? {};
}

export function savePrefs(prefs: Partial<Prefs>): void {
  try {
    writeLocal(PREFS_KEY, { ...loadPrefs(), ...prefs });
  } catch {
    // Preferences are not worth interrupting the user for.
  }
}

export function makeId(prefix = 'doc'): string {
  const random = crypto.randomUUID?.() ?? Math.random().toString(36).slice(2);
  return `${prefix}-${random}`;
}

export function docJson(doc: PMNode): unknown {
  return JSON.parse(JSON.stringify(doc.toJSON()));
}
