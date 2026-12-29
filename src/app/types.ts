import type { EditorState } from 'prosemirror-state';
import type { Mark } from 'prosemirror-model';
import type { DocMeta, DocLanguage } from '../editor/docMeta';
import type { Margins } from '../editor/geometry';

export type TabId = 'home' | 'insert' | 'layout' | 'references' | 'review' | 'view' | 'table' | 'help';

export type DialogId =
  | 'templates'
  | 'import-text'
  | 'insert-table'
  | 'insert-image'
  | 'link'
  | 'header-footer'
  | 'page-setup'
  | 'watermark'
  | 'properties'
  | 'word-count'
  | 'shortcuts'
  | 'about'
  | 'command-palette'
  | 'symbols'
  | 'new-comment'
  | 'endnotes'
  | 'rename'
  | 'recent'
  | 'date-time'
  | 'edupdf-tools'
  | 'edupdf-blocks'
  | 'edupdf-design'
  | 'word-target'
  | 'sheet'
  | 'print-preview'
  | 'palette';

export type PaneId = 'outline' | 'comments' | 'find' | 'styles' | 'history' | 'accessibility';

export type ViewMode = 'print' | 'web' | 'read';

/** Editing changes the text; Reviewing is comment-only; Viewing is read-only. */
export type DocumentMode = 'editing' | 'reviewing' | 'viewing';

export type PasteBehavior = 'keep-source' | 'merge' | 'text-only';

export type ExportFormat = 'docx' | 'pdf' | 'html' | 'txt' | 'markdown' | 'inkleaf';

export type SaveState = 'idle' | 'dirty' | 'saving' | 'saved' | 'error';

export type ThemeMode = 'light' | 'dark';

export type RibbonMode = 'classic' | 'simple';

export type Tone = 'neutral' | 'success' | 'error' | 'info';

export interface DialogState {
  id: DialogId;
  payload?: Record<string, unknown>;
}

export interface UIState {
  docName: string;
  meta: DocMeta;
  theme: ThemeMode;
  viewMode: ViewMode;
  documentMode: DocumentMode;
  pasteBehavior: PasteBehavior;
  markdownTyping: boolean;
  autoFormatBold: boolean;
  zoom: number;
  ruler: boolean;
  ribbonMode: RibbonMode;
  showMarks: boolean;
  spellcheck: boolean;
  focusMode: boolean;
  splitScreen: boolean;
  repeatedWords: boolean;
  language: DocLanguage;
  pane: PaneId | null;
  dialog: DialogState | null;
  fileOpen: boolean;
  pageCount: number;
  wordCount: number;
  charCount: number;
  paragraphCount: number;
  saveState: SaveState;
  savedAt: number | null;
  reading: boolean;
  painterActive: boolean;
  painterMarks: readonly Mark[] | null;
  inTable: boolean;
  online: boolean;
  commentDraft: string;
  tocExists: boolean;
  recents: StoredDocSummary[];
  versions: VersionSummary[];
}

export interface AppApi {
  notify(message: string, tone?: Tone): void;
  getUi(): UIState;
  getMeta(): DocMeta;
  getDocState(): EditorState | null;
  openDialog(id: DialogId, payload?: Record<string, unknown>): void;
  closeDialog(): void;
  setFileOpen(open: boolean): void;
  togglePane(id: PaneId): void;
  setPane(id: PaneId | null): void;
  setViewMode(mode: ViewMode): void;
  setDocumentMode(mode: DocumentMode): void;
  setPasteBehavior(behavior: PasteBehavior): void;
  setMarkdownTyping(enabled: boolean): void;
  setAutoFormatBold(enabled: boolean): void;
  setTheme(theme: ThemeMode): void;
  setZoom(zoom: number | 'fit'): void;
  setRibbonMode(mode: RibbonMode): void;
  toggleRuler(): void;
  toggleMarks(): void;
  toggleSpellcheck(): void;
  toggleFocusMode(): void;
  setSplitScreen(enabled: boolean): void;
  setRepeatedWords(enabled: boolean): void;
  focusEditor(): void;
  save(): Promise<void>;
  saveVersion(): Promise<void>;
  saveCopy(): Promise<void>;
  newDocument(templateId?: string, requestedName?: string | null, autoName?: boolean): void;
  openPicker(): void;
  openFile(file: File): Promise<void>;
  openRecent(id: string): Promise<void>;
  exportAs(format: ExportFormat): Promise<void>;
  printDocument(): Promise<void>;
  rename(name: string): void;
  updateMeta(patch: Partial<DocMeta>): void;
  copySelection(): Promise<boolean>;
  copySelectionAsMarkdown(): Promise<boolean>;
  cutSelection(): Promise<boolean>;
  pasteClipboard(): Promise<boolean>;
  pasteMarkdown(): Promise<boolean>;
  startFormatPainter(marks: readonly Mark[] | null): void;
  setCommentDraft(draft: string): void;
  beginComment(): void;
  updateMargins(margins: Margins): void;
  loadRecents(): Promise<void>;
  loadVersions(): Promise<void>;
  addComment(body: string): void;
  replyComment(id: string, body: string): void;
  resolveComment(id: string, resolved: boolean): void;
  deleteComment(id: string): void;
  deleteResolvedComments(): void;
  selectComment(id: string): void;
  insertEndnote(text: string): void;
  updateEndnote(id: number, text: string): void;
  deleteEndnote(id: number): void;
  insertTableOfContents(): void;
  updateTableOfContents(): void;
  insertSymbol(symbol: string): void;
  insertDateTime(text: string): void;
  insertImage(src: string, alt: string, width: number): void;
  setLink(href: string, title: string): void;
  readAloud(): void;
  stopReading(): void;
  setLanguage(language: DocLanguage): void;
  restoreVersion(id: string): Promise<void>;
  deleteVersion(id: string): Promise<void>;
  goToPage(page: number): void;
  goToHeading(bookmark: string): void;
  requestPagination(): void;
  getHeadingPage(bookmark: string | null): number | null;
  insertTable(rows: number, cols: number, header: boolean): void;
  deleteTable(): void;
  toggleFullscreen(): Promise<void>;
}

export type TabKind = 'ribbon' | 'file';

export interface StoredDocSummary {
  id: string;
  name: string;
  updatedAt: number;
  words: number;
  pages: number;
}

export interface VersionSummary {
  id: string;
  docId: string;
  name: string;
  createdAt: number;
  words: number;
}
