import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Fragment, Node as PMNode } from 'prosemirror-model';
import { TextSelection } from 'prosemirror-state';
import { closeHistory } from 'prosemirror-history';
import type { EditorView } from 'prosemirror-view';
import { deleteTable } from 'prosemirror-tables';
import type { DialogId, DocumentMode, ExportFormat, PaneId, PasteBehavior, RibbonMode, ThemeMode, Tone, UIState, ViewMode } from './types';
import type { AppApi } from './types';
import { AppProvider, type AppContextValue } from '../components/AppContext';
import { TitleBar } from '../components/shell/TitleBar';
import { SimpleBar, TabRow } from '../components/shell/TabRow';
import { Ribbon } from '../components/ribbon/Ribbon';
import { OutlinePane } from '../components/panes/OutlinePane';
import { RightPane } from '../components/panes/RightPane';
import { EditorCanvas } from '../components/canvas/EditorCanvas';
import { SplitPreview } from '../components/canvas/SplitPreview';
import { useLiquidButtonFx } from '../components/ui/useLiquidButtonFx';
import { StatusBar } from '../components/shell/StatusBar';
import { Backstage } from '../components/shell/Backstage';
import { StartScreen } from '../components/shell/StartScreen';
import { Dialogs } from '../components/dialogs/Dialogs';
import { ToastStack, type ToastItem } from '../components/ui/Toasts';
import { getCommand } from '../commands';
import { commandAllowedInMode } from '../commands/access';
import type { TabId } from './types';
import { defaultMeta, nextCommentId, normalizeDocMeta, type CommentThread, type DocLanguage, type DocMeta } from '../editor/docMeta';
import { geometryFor } from '../editor/geometry';
import { schema } from '../editor/schema';
import { templateById, welcomeDocument } from '../editor/templates';
import { countWords, applyTransaction, isInTable, setLink, insertTable as insertTableCommand } from '../editor/transform';
import { getPagination, refreshPagination } from '../editor/plugins/pagination';
import { setActiveComment } from '../editor/plugins/activeComment';
import { setRepeatedWordHighlight } from '../editor/plugins/repeatedWords';
import { clearFind } from '../editor/plugins/find';
import {
  deleteVersion as deleteStoredVersion,
  docJson,
  lastDocId,
  listDocs,
  listVersions,
  loadDoc,
  loadPrefs,
  loadVersion,
  makeId,
  saveDoc,
  savePrefs,
  saveVersion as saveStoredVersion,
  storageWarning,
  type Prefs,
  type StoredDoc,
} from '../lib/storage';
import { downloadBlob, downloadText, readFileAsDataUrl, safeFilename } from '../lib/download';
import { buildDocx } from '../io/exportDocx';
import { toMarkdown, toPlainText, selectionToMarkdown, emptyDoc } from '../io/exportText';
import { parseMarkdown } from '../io/markdown';
import { docToHtml, standaloneHtml } from '../editor/html';
import { importFile } from '../io/import';
import { printDocument as printMeasured } from '../io/print';
import { applyMarks, hasToc, headingsOf, insertToc, isEmptyDocument, replaceToc, currentTopLevelInsertPos } from './docUtils';
import { normalizeClipboardUrl, stripSourceFormatting } from '../editor/paste';
import { analyzeDocumentName, isGenericDocumentName } from './docNameSuggestion';
import { isSafeHyperlink } from '../editor/safeUrl';
import { isSafeEmbeddedImageSource, sanitizeDocumentJSON } from '../editor/safeDocument';
import { sameDocumentOutsideComments } from '../editor/transactionAccess';
import { Icon } from '../components/ui/Icon';
import mark from '../assets/brand/mark.svg?raw';

interface BootDoc {
  id: string;
  name: string;
  doc: PMNode;
  meta: DocMeta;
}

function dateBasedDocumentName(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `Document ${year}-${month}-${day}`;
}

const nextFrames = (count = 1) =>
  new Promise<void>((resolve) => {
    const step = (remaining: number) => {
      if (remaining <= 0) {
        resolve();
        return;
      }
      requestAnimationFrame(() => step(remaining - 1));
    };
    step(count);
  });

const prefersDark = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches;

function initialUi(prefs: Partial<Prefs>): UIState {
  return {
    docName: 'Untitled document',
    meta: defaultMeta({ footer: 'INKLEAF' }),
    theme: prefs.theme ?? (prefersDark() ? 'dark' : 'light'),
    viewMode: 'print',
    documentMode: 'editing',
    pasteBehavior: prefs.pasteBehavior ?? 'keep-source',
    markdownTyping: prefs.markdownTyping ?? false,
    autoFormatBold: prefs.autoFormatBold ?? false,
    zoom: prefs.zoom ?? 1,
    ruler: prefs.ruler ?? true,
    ribbonMode: prefs.ribbonMode ?? 'classic',
    showMarks: false,
    spellcheck: prefs.spellcheck ?? true,
    focusMode: false,
    splitScreen: prefs.splitScreen ?? false,
    repeatedWords: prefs.repeatedWords ?? false,
    language: 'en',
    pane: window.innerWidth >= 1420 ? 'outline' : null,
    dialog: null,
    fileOpen: false,
    pageCount: 1,
    wordCount: 0,
    charCount: 0,
    paragraphCount: 0,
    saveState: 'idle',
    savedAt: null,
    reading: false,
    painterActive: false,
    painterMarks: null,
    inTable: false,
    online: navigator.onLine,
    commentDraft: '',
    tocExists: false,
    recents: [],
    versions: [],
  };
}

const errorMessage = (error: unknown, fallback: string): string =>
  error instanceof Error && error.message ? error.message : fallback;

function commentThreadsInDoc(doc: PMNode): CommentThread[] | null {
  let threads: CommentThread[] | null = null;
  doc.forEach((node) => {
    if (node.type.name === 'comment_state' && Array.isArray(node.attrs.threads)) {
      threads = node.attrs.threads as CommentThread[];
    }
  });
  return threads;
}

function docWithCommentThreads(doc: PMNode, meta: DocMeta): PMNode {
  const embedded = commentThreadsInDoc(doc);
  const threads = embedded ?? meta.comments ?? [];
  if (embedded && sameThreads(embedded, threads)) return doc;
  if (!embedded && !threads.length) return doc;

  const content: PMNode[] = [];
  doc.forEach((node) => {
    if (node.type.name !== 'comment_state') content.push(node);
  });
  if (threads.length) content.push(schema.nodes.comment_state.create({ threads }));
  return doc.type.create(doc.attrs, Fragment.fromArray(content), doc.marks);
}

function metaWithDocumentThreads(doc: PMNode, meta: DocMeta): DocMeta {
  const embedded = commentThreadsInDoc(doc);
  return embedded ? { ...meta, comments: embedded } : meta;
}

function sameThreads(a: readonly CommentThread[], b: readonly CommentThread[]): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function applyCommentThreads(
  view: EditorView,
  threads: readonly CommentThread[],
  options: { add?: { id: string; from: number; to: number }; removeIds?: readonly string[]; close?: boolean } = {},
): boolean {
  const doc = view.state.doc;
  const tr = view.state.tr;
  if (options.add) {
    const { id, from, to } = options.add;
    if (from < to) tr.addMark(from, to, schema.marks.comment.create({ id }));
  }

  if (options.removeIds?.length) {
    const ids = new Set(options.removeIds);
    const ranges: { from: number; to: number; mark: import('prosemirror-model').Mark }[] = [];
    doc.descendants((node, pos) => {
      if (!node.isText) return true;
      for (const mark of node.marks) {
        if (mark.type.name === 'comment' && ids.has(String(mark.attrs.id))) {
          ranges.push({ from: pos, to: pos + node.nodeSize, mark });
        }
      }
      return true;
    });
    for (const range of ranges) tr.removeMark(range.from, range.to, range.mark);
  }

  const stateNodes: { pos: number; node: PMNode }[] = [];
  doc.forEach((node, offset) => {
    if (node.type.name === 'comment_state') stateNodes.push({ pos: offset, node });
  });
  const stateEntry = stateNodes[0];
  if (stateEntry && threads.length) {
    if (!sameThreads((stateEntry.node.attrs.threads as CommentThread[]) ?? [], threads)) {
      tr.setNodeMarkup(stateEntry.pos, undefined, { ...stateEntry.node.attrs, threads: [...threads] });
    }
  } else if (stateEntry) {
    tr.delete(stateEntry.pos, stateEntry.pos + stateEntry.node.nodeSize);
  } else if (threads.length) {
    tr.insert(doc.content.size, schema.nodes.comment_state.create({ threads: [...threads] }));
  }

  if (!tr.docChanged) return false;
  view.dispatch((options.close ? closeHistory(tr) : tr).scrollIntoView());
  return true;
}

export default function App() {
  useLiquidButtonFx();
  const [ui, setUi] = useState<UIState>(() => initialUi(loadPrefs()));
  const [bootDoc, setBootDoc] = useState<BootDoc | null>(null);
  const [booting, setBooting] = useState(true);
  const [editorKey, setEditorKey] = useState(0);
  const [revision, setRevision] = useState(0);
  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [startScreenOpen, setStartScreenOpen] = useState(true);
  const [nameRequest, setNameRequest] = useState<{ templateId: string } | null>(null);
  const [introCycle, setIntroCycle] = useState(0);

  const uiRef = useRef(ui);
  uiRef.current = ui;
  const viewRef = useRef<EditorView | null>(null);
  const docIdRef = useRef<string | null>(null);
  const autoNameDocRef = useRef<string | null>(null);
  const autoNameKeyRef = useRef<string | null>(null);
  const autoNameTimerRef = useRef<number | null>(null);
  const saveTimer = useRef<number | null>(null);
  const measureFrame = useRef<number | null>(null);
  const toastSeq = useRef(0);
  const editSeq = useRef(0);
  const saveQueue = useRef<Promise<void>>(Promise.resolve());
  const persistRef = useRef<() => Promise<boolean>>(async () => false);

  useEffect(() => {
    let hiddenAt = 0;
    const resumeAtStart = () => {
      if (!hiddenAt || Date.now() - hiddenAt < 60_000) return;
      hiddenAt = 0;
      setStartScreenOpen(true);
      setNameRequest(null);
      setIntroCycle((value) => value + 1);
    };
    const onVisibility = () => {
      if (document.hidden) hiddenAt = Date.now();
      else resumeAtStart();
    };
    const onPageHide = () => { hiddenAt = Date.now(); };
    const onPageShow = (event: PageTransitionEvent) => { if (event.persisted) resumeAtStart(); };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('pageshow', onPageShow);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('pageshow', onPageShow);
    };
  }, []);

  const view = viewRef.current;
  const geometry = useMemo(() => geometryFor(ui.meta.pageSetup), [ui.meta.pageSetup]);
  const pagination = getPagination(view);
  const pageCount = Math.max(1, pagination?.pages ?? ui.pageCount);
  const streamHeight = pagination?.streamHeight ?? 0;
  const isEmpty = view ? isEmptyDocument(view.state.doc) : true;

  const closeFile = useCallback(() => setUi((previous) => ({ ...previous, fileOpen: false })), []);

  const notify = useCallback((message: string, tone: Tone = 'neutral') => {
    toastSeq.current += 1;
    const id = toastSeq.current;
    setToasts((items) => [...items.slice(-3), { id, message, tone }]);
  }, []);
  const requireEditing = useCallback(() => {
    if (uiRef.current.documentMode === 'editing' && uiRef.current.viewMode !== 'read') return true;
    notify('Switch to Editing mode to change document content.', 'neutral');
    return false;
  }, [notify]);
  const requireCommenting = useCallback(() => {
    if (uiRef.current.documentMode !== 'viewing' && uiRef.current.viewMode !== 'read') return true;
    notify('Switch out of Viewing mode to change comments.', 'neutral');
    return false;
  }, [notify]);
  const dismissToast = useCallback((id: number) => setToasts((items) => items.filter((toast) => toast.id !== id)), []);

  const measure = useCallback((target: EditorView) => {
    const shape = getPagination(target);
    const counts = countWords(target.state.doc);
    const next = {
      pageCount: Math.max(1, shape?.pages ?? 1),
      wordCount: counts.words,
      charCount: counts.characters,
      paragraphCount: counts.paragraphs,
      inTable: isInTable(target.state),
      tocExists: hasToc(target.state.doc),
    };
    setUi((previous) => {
      const same =
        previous.pageCount === next.pageCount &&
        previous.wordCount === next.wordCount &&
        previous.charCount === next.charCount &&
        previous.paragraphCount === next.paragraphCount &&
        previous.inTable === next.inTable &&
        previous.tocExists === next.tocExists;
      return same ? previous : { ...previous, ...next };
    });
  }, []);

  const scheduleMeasure = useCallback(
    (target: EditorView) => {
      if (measureFrame.current) cancelAnimationFrame(measureFrame.current);
      measureFrame.current = requestAnimationFrame(() => {
        measureFrame.current = null;
        measure(target);
      });
    },
    [measure],
  );

  const writeCurrentDocument = useCallback(async (): Promise<boolean> => {
    const target = viewRef.current;
    const id = docIdRef.current;
    if (!target || !id) return false;
    const seq = editSeq.current;
    const counts = countWords(target.state.doc);
    const record: StoredDoc = {
      id,
      name: uiRef.current.docName.trim() || 'Untitled document',
      updatedAt: Date.now(),
      words: counts.words,
      pages: getPagination(target)?.pages ?? uiRef.current.pageCount,
      doc: docJson(target.state.doc),
      meta: uiRef.current.meta,
    };
    setUi((previous) => (previous.saveState === 'saving' ? previous : { ...previous, saveState: 'saving' }));
    try {
      await saveDoc(record);
      if (docIdRef.current === id) {
        setUi((previous) => ({
          ...previous,
          saveState: editSeq.current === seq ? 'saved' : 'dirty',
          savedAt: record.updatedAt,
        }));
      }
      return true;
    } catch (error) {
      if (docIdRef.current === id) setUi((previous) => ({ ...previous, saveState: 'error' }));
      notify(errorMessage(error, 'The document could not be saved in this browser.'), 'error');
      return false;
    }
  }, [notify]);

  const enqueueSave = useCallback((): Promise<boolean> => {
    const task = saveQueue.current.then(writeCurrentDocument, writeCurrentDocument);
    saveQueue.current = task.then(() => undefined, () => undefined);
    return task;
  }, [writeCurrentDocument]);

  const persist = useCallback((): Promise<boolean> => {
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    return enqueueSave();
  }, [enqueueSave]);

  persistRef.current = persist;

  /** Flush all queued writes and retry if the document changed while saving. */
  const flushDoc = useCallback(async (): Promise<boolean> => {
    if (!viewRef.current || !docIdRef.current) return false;
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    for (;;) {
      const seq = editSeq.current;
      const saved = await enqueueSave();
      if (!saved) return false;
      if (seq === editSeq.current) return true;
    }
  }, [enqueueSave]);

  const markDirty = useCallback(() => {
    editSeq.current += 1;
    setUi((previous) => (previous.saveState === 'dirty' ? previous : { ...previous, saveState: 'dirty' }));
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => void persist(), 900);
  }, [persist]);

  const writeVersion = useCallback(async () => {
    const target = viewRef.current;
    const id = docIdRef.current;
    if (!target || !id) return;
    const counts = countWords(target.state.doc);
    await saveStoredVersion({
      id: makeId('ver'),
      docId: id,
      name: uiRef.current.docName.trim() || 'Untitled document',
      createdAt: Date.now(),
      words: counts.words,
      doc: docJson(target.state.doc),
      meta: uiRef.current.meta,
    });
  }, []);

  const loadRecents = useCallback(async () => {
    const recents = await listDocs();
    setUi((previous) => ({ ...previous, recents }));
  }, []);

  const loadVersions = useCallback(async () => {
    const id = docIdRef.current;
    if (!id) return;
    const versions = await listVersions(id);
    setUi((previous) => ({ ...previous, versions }));
  }, []);

  /* Boot ------------------------------------------------------------------ */

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const prefs = loadPrefs();
        let stored: StoredDoc | null = null;
        const last = lastDocId();
        if (last) stored = await loadDoc(last);
        if (!stored) {
          const recent = await listDocs();
          if (recent.length) stored = await loadDoc(recent[0].id);
        }
        if (cancelled) return;

        const warning = storageWarning();
        if (warning) notify(warning, 'info');
        if (stored) {
          try {
            sanitizeDocumentJSON(stored.doc);
            const parsedDoc = PMNode.fromJSON(schema, stored.doc as never);
            parsedDoc.check();
            const storedMeta = normalizeDocMeta(stored.meta);
            const doc = docWithCommentThreads(parsedDoc, storedMeta);
            const meta = metaWithDocumentThreads(doc, storedMeta);
            const shouldAutoName = isGenericDocumentName(stored.name);
            const naming = shouldAutoName ? analyzeDocumentName(doc) : null;
            const suggestedName = naming?.name ?? null;
            const bootName = suggestedName ?? stored.name;
            if (suggestedName) {
              const counts = countWords(doc);
              void saveDoc({ id: stored.id, name: bootName, updatedAt: Date.now(), words: counts.words, pages: stored.pages, doc: docJson(doc), meta });
            }
            docIdRef.current = stored.id;
            autoNameDocRef.current = shouldAutoName ? stored.id : null;
            autoNameKeyRef.current = naming?.revisionKey ?? null;
            setBootDoc({ id: stored.id, name: bootName, doc, meta });
            setUi((previous) => ({
              ...previous,
              docName: bootName,
              meta,
              language: meta.language ?? 'en',
              theme: prefs.theme ?? previous.theme,
              ruler: prefs.ruler ?? previous.ruler,
              ribbonMode: prefs.ribbonMode ?? previous.ribbonMode,
              spellcheck: prefs.spellcheck ?? previous.spellcheck,
              zoom: prefs.zoom ?? previous.zoom,
              savedAt: stored?.updatedAt ?? null,
              saveState: 'saved',
            }));
            setBooting(false);
            return;
          } catch {
            notify('The last document could not be read, so INKLEAF opened a fresh page instead.', 'error');
          }
        }

        const welcome = welcomeDocument();
        const id = makeId();
        await saveDoc({
          id,
          name: welcome.suggestedName,
          updatedAt: Date.now(),
          words: countWords(welcome.doc).words,
          pages: 1,
          doc: docJson(welcome.doc),
          meta: welcome.meta,
        });
        if (cancelled) return;
        docIdRef.current = id;
        setBootDoc({ id, name: welcome.suggestedName, doc: welcome.doc, meta: welcome.meta });
        setUi((previous) => ({
          ...previous,
          docName: welcome.suggestedName,
          meta: welcome.meta,
          language: welcome.meta.language,
          theme: prefs.theme ?? previous.theme,
          ruler: prefs.ruler ?? previous.ruler,
          ribbonMode: prefs.ribbonMode ?? previous.ribbonMode,
          spellcheck: prefs.spellcheck ?? previous.spellcheck,
          zoom: prefs.zoom ?? previous.zoom,
          savedAt: Date.now(),
          saveState: 'saved',
        }));
      } catch (error) {
        notify(errorMessage(error, 'INKLEAF could not start. Reload the page to try again.'), 'error');
      } finally {
        if (!cancelled) setBooting(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [notify]);

  useEffect(() => {
    if (!ui.inTable && activeTab === 'table') setActiveTab('home');
  }, [ui.inTable, activeTab]);

  useEffect(() => {
    if (ui.pane === 'find') return;
    const target = viewRef.current;
    if (target) clearFind(target);
  }, [ui.pane]);

  useEffect(() => {
    document.documentElement.dataset.theme = ui.theme;
    savePrefs({ theme: ui.theme, ribbonMode: ui.ribbonMode, ruler: ui.ruler, spellcheck: ui.spellcheck, pasteBehavior: ui.pasteBehavior, markdownTyping: ui.markdownTyping, autoFormatBold: ui.autoFormatBold, zoom: ui.zoom });
  }, [ui.theme, ui.ribbonMode, ui.ruler, ui.spellcheck, ui.pasteBehavior, ui.markdownTyping, ui.autoFormatBold, ui.zoom]);

  useEffect(() => {
    const onOnline = () => setUi((previous) => ({ ...previous, online: true }));
    const onOffline = () => setUi((previous) => ({ ...previous, online: false }));
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(
    () => () => {
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
      if (measureFrame.current) cancelAnimationFrame(measureFrame.current);
    },
    [],
  );

  useEffect(() => {
    const flush = () => {
      if (uiRef.current.saveState === 'dirty' || uiRef.current.saveState === 'saving') void persist();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [persist]);

  const onReady = useCallback(
    (target: EditorView) => {
      viewRef.current = target;
      setRevision((value) => value + 1);
      setRepeatedWordHighlight(target, uiRef.current.repeatedWords);
      refreshPagination(target);
      scheduleMeasure(target);
      void loadVersions();
      window.setTimeout(() => {
        if (viewRef.current === target && target.dom.isConnected) refreshPagination(target);
      }, 120);
    },
    [loadVersions, scheduleMeasure],
  );

  const onTransaction = useCallback(
    (target: EditorView, tr: import('prosemirror-state').Transaction) => {
      viewRef.current = target;
      setRevision((value) => value + 1);
      if (tr.docChanged) {
        markDirty();
        if (autoNameDocRef.current && autoNameDocRef.current === docIdRef.current) {
          const currentId = autoNameDocRef.current;
          const analysis = analyzeDocumentName(target.state.doc);
          const suggestion = analysis.name;
          if (suggestion && analysis.revisionKey && analysis.revisionKey !== autoNameKeyRef.current) {
            autoNameKeyRef.current = analysis.revisionKey;
            if (autoNameTimerRef.current) window.clearTimeout(autoNameTimerRef.current);
            autoNameTimerRef.current = window.setTimeout(() => {
              if (autoNameDocRef.current !== currentId || suggestion === uiRef.current.docName) return;
              setUi((previous) => ({ ...previous, docName: suggestion }));
            }, 450);
          }
        }
        const threads = commentThreadsInDoc(target.state.doc) ?? [];
        if (!sameThreads(uiRef.current.meta.comments, threads)) {
          setUi((previous) => ({ ...previous, meta: { ...previous.meta, comments: threads } }));
        }
      }
      if (tr.selectionSet && uiRef.current.painterActive && uiRef.current.painterMarks && !tr.docChanged) {
        const marks = uiRef.current.painterMarks;
        setUi((previous) => ({ ...previous, painterActive: false, painterMarks: null }));
        window.setTimeout(() => {
          if (applyTransaction(target, applyMarks(marks))) notify('Formatting applied.', 'success');
        }, 0);
      }
      scheduleMeasure(target);
    },
    [markDirty, notify, scheduleMeasure],
  );

  /* Document lifecycle ---------------------------------------------------- */

  const replaceDoc = useCallback((next: BootDoc) => {
    const doc = docWithCommentThreads(next.doc, next.meta);
    const shouldAutoName = isGenericDocumentName(next.name);
    const naming = shouldAutoName ? analyzeDocumentName(doc) : null;
    const suggested = naming?.name ?? null;
    const normalized = { ...next, name: suggested ?? next.name, doc, meta: metaWithDocumentThreads(doc, next.meta) };
    if (suggested) {
      const counts = countWords(doc);
      void saveDoc({ id: normalized.id, name: normalized.name, updatedAt: Date.now(), words: counts.words, pages: 1, doc: docJson(doc), meta: normalized.meta });
    }
    viewRef.current = null;
    docIdRef.current = normalized.id;
    autoNameDocRef.current = shouldAutoName ? normalized.id : null;
    autoNameKeyRef.current = naming?.revisionKey ?? null;
    setStartScreenOpen(false);
    setNameRequest(null);
    setBootDoc(normalized);
    setEditorKey((value) => value + 1);
    setActiveTab('home');
    setUi((previous) => ({
      ...previous,
      docName: normalized.name,
      meta: normalized.meta,
      language: normalized.meta.language,
      documentMode: 'editing',
      dialog: null,
      fileOpen: false,
      pageCount: 1,
      saveState: 'saved',
      savedAt: Date.now(),
      commentDraft: '',
      inTable: false,
      tocExists: false,
      versions: [],
    }));
  }, []);

  const newDocument = useCallback(
    async (templateId?: string, requestedName?: string | null, autoName = false) => {
      if (requestedName === undefined) {
        setStartScreenOpen(true);
        setNameRequest({ templateId: templateId ?? 'blank' });
        setUi((previous) => ({ ...previous, dialog: null, fileOpen: false }));
        return;
      }
      await persist();
      if (!(await flushDoc())) return;
      const template = templateId ? templateById(templateId) : templateById('blank');
      const built = template ? template.build() : { doc: emptyDoc(), meta: defaultMeta({ footer: 'INKLEAF' }), suggestedName: 'Untitled document' };
      const naming = autoName ? analyzeDocumentName(built.doc) : null;
      const autoSuggestion = naming?.name ?? null;
      const name = requestedName?.trim() || autoSuggestion || (autoName ? 'Untitled document' : (!templateId || templateId === 'blank' ? dateBasedDocumentName() : built.suggestedName));
      const id = makeId();
      const counts = countWords(built.doc);
      const createdAt = Date.now();
      try {
        await saveDoc({
          id,
          name,
          updatedAt: createdAt,
          words: counts.words,
          pages: 1,
          doc: docJson(built.doc),
          meta: built.meta,
        });
      } catch (error) {
        notify(errorMessage(error, 'The new document could not be saved, so the current document was kept open.'), 'error');
        return;
      }
      docIdRef.current = id;
      autoNameDocRef.current = autoName ? id : null;
      autoNameKeyRef.current = naming?.revisionKey ?? null;
      setStartScreenOpen(false);
      setNameRequest(null);
      viewRef.current = null;
      setBootDoc({ id, name, doc: built.doc, meta: built.meta });
      setEditorKey((value) => value + 1);
      setActiveTab('home');
      setUi((previous) => ({
        ...previous,
        docName: name,
        meta: built.meta,
        language: built.meta.language,
        documentMode: 'editing',
        dialog: null,
        fileOpen: false,
        pageCount: 1,
        wordCount: counts.words,
        charCount: counts.characters,
        paragraphCount: counts.paragraphs,
        saveState: 'saved',
        savedAt: createdAt,
        commentDraft: '',
        versions: [],
        pane: null,
      }));
      notify(`${template ? template.name : 'New document'} opened.`, 'success');
    },
    [flushDoc, notify, persist],
  );

  const openFile = useCallback(
    async (file: File) => {
      try {
        const result = await importFile(file);
        await persist();
        if (!(await flushDoc())) return;
        const id = makeId();
        const counts = countWords(result.doc);
        await saveDoc({
          id,
          name: result.name,
          updatedAt: Date.now(),
          words: counts.words,
          pages: 1,
          doc: docJson(result.doc),
          meta: result.meta,
        });
        replaceDoc({ id, name: result.name, doc: result.doc, meta: result.meta });
        const extra = result.warnings.length ? ` ${result.warnings.join(' ')}` : '';
        notify(`Opened ${file.name}.${extra}`, result.warnings.length ? 'info' : 'success');
      } catch (error) {
        notify(errorMessage(error, 'That file could not be opened.'), 'error');
      }
    },
    [flushDoc, notify, persist, replaceDoc],
  );

  const openPicker = useCallback(() => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.docx,.dotx,.txt,.md,.markdown,.html,.htm,.inkleaf,.json,text/plain,text/markdown,text/html,application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    input.onchange = () => {
      const file = input.files?.[0];
      if (file) void openFile(file);
    };
    input.click();
  }, [openFile]);

  const openRecent = useCallback(
    async (id: string) => {
      try {
        const stored = await loadDoc(id);
        if (!stored) {
          notify('That document is no longer in this browser.', 'error');
          await loadRecents();
          return;
        }
        sanitizeDocumentJSON(stored.doc);
        const parsedDoc = PMNode.fromJSON(schema, stored.doc as never);
        parsedDoc.check();
        const meta = normalizeDocMeta(stored.meta);
        const doc = docWithCommentThreads(parsedDoc, meta);
        await persist();
        if (!(await flushDoc())) return;
        replaceDoc({ id, name: stored.name, doc, meta: metaWithDocumentThreads(doc, meta) });
        notify(`Opened ${stored.name || 'the document'}.`, 'success');
      } catch (error) {
        notify(errorMessage(error, 'That document could not be opened.'), 'error');
      }
    },
    [flushDoc, loadRecents, notify, persist, replaceDoc],
  );

  const exportAs = useCallback(
    async (format: ExportFormat) => {
      const target = viewRef.current;
      if (!target) return;
      const meta = uiRef.current.meta;
      const name = uiRef.current.docName.trim() || 'Untitled document';
      try {
        if (format === 'docx') {
          const blob = await buildDocx({ doc: target.state.doc, meta, name });
          downloadBlob(blob, safeFilename(name, '.docx'));
          notify('Exported the Word document.', 'success');
          return;
        }
        if (format === 'html') {
          downloadText(standaloneHtml(name, target.state.doc), safeFilename(name, '.html'), 'text/html;charset=utf-8');
          notify('Exported a self-contained web page.', 'success');
          return;
        }
        if (format === 'markdown') {
          downloadText(toMarkdown(target.state.doc, meta), safeFilename(name, '.md'), 'text/markdown;charset=utf-8');
          notify('Exported Markdown.', 'success');
          return;
        }
        if (format === 'txt') {
          downloadText(toPlainText(target.state.doc, meta), safeFilename(name, '.txt'));
          notify('Exported plain text.', 'success');
          return;
        }
        if (format === 'inkleaf') {
          const payload = {
            format: 'inkleaf',
            version: 1,
            name,
            exportedAt: new Date().toISOString(),
            doc: docJson(target.state.doc),
            meta,
          };
          downloadText(JSON.stringify(payload, null, 2), safeFilename(name, '.inkleaf'), 'application/json;charset=utf-8');
          notify('Exported an INKLEAF file that reopens with everything intact.', 'success');
        }
      } catch (error) {
        notify(errorMessage(error, 'The export could not be completed.'), 'error');
      }
    },
    [notify],
  );

  const doPrint = useCallback(async () => {
    const target = viewRef.current;
    if (!target) return;
    const previousMode = uiRef.current.viewMode;
    let printStarted = false;
    try {
      if (previousMode !== 'print') {
        setUi((previous) => ({ ...previous, viewMode: 'print' }));
        await nextFrames(3);
      }
      // Always give the pagination plugin a render cycle after the last edit or
      // layout change before cloning the flow for print.
      refreshPagination(target);
      await nextFrames(2);
      await printMeasured({ view: target, meta: uiRef.current.meta, name: uiRef.current.docName || 'Document', paginated: true });
      printStarted = true;
    } catch (error) {
      notify(errorMessage(error, 'Printing could not start.'), 'error');
    } finally {
      if (previousMode !== 'print') {
        const restoreMode = () => setUi((previous) => previous.viewMode === 'print' ? { ...previous, viewMode: previousMode } : previous);
        if (printStarted) window.setTimeout(restoreMode, 400);
        else restoreMode();
      }
    }
  }, [notify]);

  /* Editor API ------------------------------------------------------------ */

  const focusEditor = useCallback(() => {
    viewRef.current?.focus();
  }, []);

  const setPane = useCallback((pane: PaneId | null) => {
    setUi((previous) => ({ ...previous, pane }));
    setTimeout(() => viewRef.current?.focus(), 0);
  }, []);

  const updateMargins = useCallback(
    (margins: import('../editor/geometry').Margins) => {
      if (!requireEditing()) return;
      setUi((previous) => ({
        ...previous,
        meta: { ...previous.meta, pageSetup: { ...previous.meta.pageSetup, margins } },
        saveState: 'dirty',
      }));
      markDirty();
      if (viewRef.current) {
        refreshPagination(viewRef.current);
        scheduleMeasure(viewRef.current);
      }
    },
    [markDirty, requireEditing, scheduleMeasure],
  );

  const updateMeta = useCallback(
    (patch: Partial<DocMeta>) => {
      if (!requireEditing()) return;
      setUi((previous) => {
        const meta = { ...previous.meta, ...patch };
        return { ...previous, meta, language: meta.language, saveState: 'dirty' };
      });
      markDirty();
      if (patch.pageSetup && viewRef.current) {
        refreshPagination(viewRef.current);
        scheduleMeasure(viewRef.current);
      }
    },
    [markDirty, requireEditing, scheduleMeasure],
  );

  const setLanguage = useCallback(
    (language: DocLanguage) => {
      if (!requireEditing()) return;
      updateMeta({ language });
      if (viewRef.current) refreshPagination(viewRef.current);
      const labels: Record<DocLanguage, string> = { en: 'English (US)', ur: 'Urdu', ar: 'Arabic' };
      notify(`Document language set to ${labels[language]}.`, 'success');
    },
    [notify, requireEditing, updateMeta],
  );

  const addComment = useCallback(
    (body: string) => {
      if (!requireCommenting()) return;
      const target = viewRef.current;
      if (!target) return;
      if (target.state.selection.empty) {
        notify('Select some text to comment on first.', 'error');
        return;
      }
      const id = nextCommentId(uiRef.current.meta);
      const thread: CommentThread = { id, author: 'You', createdAt: Date.now(), body, resolved: false, replies: [] };
      const { from, to } = target.state.selection;
      const comments = [...uiRef.current.meta.comments, thread];
      if (!applyCommentThreads(target, comments, { add: { id, from, to } })) {
        notify('The comment could not be attached to that selection.', 'error');
        return;
      }
      setUi((previous) => ({
        ...previous,
        dialog: null,
        pane: 'comments',
        meta: { ...previous.meta, comments },
      }));
      notify('Comment added.', 'success');
    },
    [notify, requireCommenting],
  );

  const selectComment = useCallback(
    (id: string) => {
      const target = viewRef.current;
      if (!target) return;
      let from = -1;
      let to = -1;
      target.state.doc.descendants((node, pos) => {
        if (!node.isText) return true;
        if (!node.marks.some((mark) => mark.type.name === 'comment' && mark.attrs.id === id)) return true;
        if (from === -1) from = pos;
        to = pos + node.nodeSize;
        return true;
      });
      setUi((previous) => ({ ...previous, pane: 'comments' }));
      if (from === -1) {
        notify('That comment’s text is no longer in the document.', 'neutral');
        return;
      }
      target.dispatch(target.state.tr.setSelection(TextSelection.create(target.state.doc, from, to)).scrollIntoView());
      setActiveComment(target, id);
      target.focus();
    },
    [notify],
  );

  const insertEndnote = useCallback(
    (text: string) => {
      if (!requireEditing()) return;
      const target = viewRef.current;
      if (!target) return;
      const meta = uiRef.current.meta;
      const nextNumber = meta.endnotes.reduce((max, note) => Math.max(max, note.id), 0) + 1;
      const tr = target.state.tr.replaceSelectionWith(schema.nodes.endnote_ref.create({ n: nextNumber }));
      target.dispatch(tr.scrollIntoView());
      setUi((previous) => ({
        ...previous,
        saveState: 'dirty',
        meta: { ...previous.meta, endnotes: [...previous.meta.endnotes, { id: nextNumber, text }] },
      }));
      markDirty();
      notify('Endnote inserted at the cursor.', 'success');
    },
    [markDirty, notify, requireEditing],
  );

  const updateEndnote = useCallback(
    (id: number, text: string) => {
      if (!requireEditing()) return;
      setUi((previous) => ({
        ...previous,
        saveState: 'dirty',
        meta: { ...previous.meta, endnotes: previous.meta.endnotes.map((note) => (note.id === id ? { ...note, text } : note)) },
      }));
      markDirty();
    },
    [markDirty, requireEditing],
  );

  const deleteEndnote = useCallback(
    (id: number) => {
      if (!requireEditing()) return;
      const target = viewRef.current;
      const meta = uiRef.current.meta;
      const previousNotes = [...meta.endnotes].sort((a, b) => a.id - b.id);
      const remaining = previousNotes.filter((note) => note.id !== id);
      const mapping = new Map<number, number>();
      remaining.forEach((note, index) => mapping.set(note.id, index + 1));
      if (target) {
        const positions: { from: number; to: number; node: PMNode }[] = [];
        target.state.doc.descendants((node, pos) => {
          if (node.type.name === 'endnote_ref') positions.push({ from: pos, to: pos + node.nodeSize, node });
          return true;
        });
        const tr = target.state.tr;
        for (let index = positions.length - 1; index >= 0; index -= 1) {
          const { from, to, node } = positions[index];
          const oldNumber = Number(node.attrs.n);
          if (oldNumber === id) {
            tr.delete(from, to);
          } else if (mapping.has(oldNumber)) {
            tr.setNodeMarkup(from, undefined, { n: mapping.get(oldNumber) });
          }
        }
        target.dispatch(tr);
      }
      setUi((previous) => ({
        ...previous,
        saveState: 'dirty',
        meta: { ...previous.meta, endnotes: remaining.map((note) => ({ ...note, id: mapping.get(note.id) ?? note.id })) },
      }));
      markDirty();
      notify('Endnote deleted, later notes renumbered.', 'success');
    },
    [markDirty, notify, requireEditing],
  );

  const insertSymbol = useCallback((symbol: string) => {
    if (!requireEditing()) return;
    const target = viewRef.current;
    if (!target) return;
    target.dispatch(target.state.tr.insertText(symbol));
    target.focus();
  }, [requireEditing]);

  const insertDateTime = useCallback(
    (text: string) => {
      if (!requireEditing()) return;
      insertSymbol(text);
      notify('Date inserted.', 'success');
    },
    [insertSymbol, notify, requireEditing],
  );

  const insertImage = useCallback((src: string, alt: string, width: number) => {
    if (!requireEditing()) return;
    if (!isSafeEmbeddedImageSource(src)) {
      notify('Only embedded PNG, JPEG, GIF, BMP or WebP images can be inserted.', 'error');
      return;
    }
    const target = viewRef.current;
    if (!target) return;
    const node = schema.nodes.image.create({ src, alt, width, align: 'center' });
    const pos = currentTopLevelInsertPos(target);
    const tr = target.state.tr.insert(pos, node);
    const after = pos + node.nodeSize;
    tr.insert(after, schema.nodes.paragraph.create());
    tr.setSelection(TextSelection.near(tr.doc.resolve(after + 1)));
    target.dispatch(tr.scrollIntoView());
    target.focus();
  }, [notify, requireEditing]);

  const applyLink = useCallback(
    (href: string, title: string) => {
      if (!requireEditing()) return;
      const target = viewRef.current;
      if (!target) return;
      if (applyTransaction(target, setLink(href, title))) {
        target.focus();
        notify('Link applied.', 'success');
      } else {
        notify('Select the words that should become the link.', 'error');
      }
    },
    [notify, requireEditing],
  );

  const goToPage = useCallback(
    async (page: number) => {
      const target = viewRef.current;
      if (!target) return;
      if (uiRef.current.viewMode !== 'print') {
        setUi((previous) => ({ ...previous, viewMode: 'print' }));
        await nextFrames(3);
        refreshPagination(target);
        await nextFrames(1);
      }
      const shape = getPagination(target);
      const stride = shape?.stride ?? geometry.height + 26;
      const scroller = document.querySelector<HTMLElement>('.canvas-scroll');
      if (!scroller) return;
      const top = (Math.max(1, page) - 1) * stride * uiRef.current.zoom;
      scroller.scrollTo({ top, behavior: 'smooth' });
    },
    [geometry.height],
  );

  const goToHeading = useCallback((bookmark: string) => {
    const target = viewRef.current;
    if (!target) return;
    let found = -1;
    target.state.doc.descendants((node, pos) => {
      if (node.type.name === 'heading' && node.attrs.id === bookmark) {
        found = pos;
        return false;
      }
      return true;
    });
    if (found === -1) {
      notify('That heading could not be found.', 'neutral');
      return;
    }
    const selection = TextSelection.near(target.state.doc.resolve(found + 1));
    target.dispatch(target.state.tr.setSelection(selection).scrollIntoView());
    target.focus();
  }, [notify]);

  const getHeadingPage = useCallback((bookmark: string | null): number | null => {
    const target = viewRef.current;
    if (!target || !bookmark) return null;
    const shape = getPagination(target);
    const stride = shape?.stride ?? geometry.height + 26;
    const element = target.dom.querySelector<HTMLElement>(`[id="${CSS.escape(bookmark)}"]`);
    if (!element) return null;
    return Math.max(1, Math.floor(element.offsetTop / stride) + 1);
  }, [geometry.height]);

  const resolveComment = useCallback(
    (id: string, resolved: boolean) => {
      if (!requireCommenting()) return;
      const comments = uiRef.current.meta.comments.map((comment) => (comment.id === id ? { ...comment, resolved } : comment));
      const target = viewRef.current;
      const changed = target ? applyCommentThreads(target, comments) : false;
      setUi((previous) => ({ ...previous, meta: { ...previous.meta, comments } }));
      if (!changed) markDirty();
    },
    [markDirty, requireCommenting],
  );

  const deleteComment = useCallback(
    (id: string) => {
      if (!requireCommenting()) return;
      const comments = uiRef.current.meta.comments.filter((comment) => comment.id !== id);
      const target = viewRef.current;
      const changed = target ? applyCommentThreads(target, comments, { removeIds: [id], close: true }) : false;
      setUi((previous) => ({ ...previous, meta: { ...previous.meta, comments } }));
      if (!changed) markDirty();
      notify('Comment deleted. Undo restores the thread.', 'success');
    },
    [markDirty, notify, requireCommenting],
  );

  const deleteResolvedComments = useCallback(() => {
    if (!requireCommenting()) return;
    const resolved = uiRef.current.meta.comments.filter((comment) => comment.resolved);
    if (!resolved.length) {
      notify('There are no resolved comments to delete.', 'neutral');
      return;
    }
    const ids = resolved.map((comment) => comment.id);
    const comments = uiRef.current.meta.comments.filter((comment) => !comment.resolved);
    const target = viewRef.current;
    const changed = target ? applyCommentThreads(target, comments, { removeIds: ids, close: true }) : false;
    setUi((previous) => ({ ...previous, meta: { ...previous.meta, comments } }));
    if (!changed) markDirty();
    notify(`Deleted ${resolved.length} resolved comment${resolved.length === 1 ? '' : 's'}. Undo once to restore them.`, 'success');
  }, [markDirty, notify, requireCommenting]);

  const replyComment = useCallback(
    (id: string, body: string) => {
      if (!requireCommenting()) return;
      const reply = { id: makeId('reply'), author: 'You', createdAt: Date.now(), body };
      const comments = uiRef.current.meta.comments.map((comment) =>
        comment.id === id ? { ...comment, replies: [...comment.replies, reply] } : comment,
      );
      const target = viewRef.current;
      const changed = target ? applyCommentThreads(target, comments) : false;
      setUi((previous) => ({ ...previous, meta: { ...previous.meta, comments } }));
      if (!changed) markDirty();
    },
    [markDirty, requireCommenting],
  );

  const readAloud = useCallback(() => {
    const target = viewRef.current;
    if (!target || typeof window.speechSynthesis === 'undefined') {
      notify('This browser has no speech synthesis.', 'error');
      return;
    }
    window.speechSynthesis.cancel();
    const text = target.state.doc.textBetween(0, target.state.doc.content.size, ' ', ' ');
    if (!text.trim()) {
      notify('There is nothing to read yet.', 'neutral');
      return;
    }
    const chunks: string[] = [];
    let buffer = '';
    for (const sentence of text.split(/(?<=[.!?؟۔])\s+/)) {
      if ((buffer + sentence).length > 220 && buffer) {
        chunks.push(buffer);
        buffer = sentence;
      } else {
        buffer = `${buffer} ${sentence}`.trim();
      }
    }
    if (buffer) chunks.push(buffer);
    setUi((previous) => ({ ...previous, reading: true }));
    chunks.forEach((chunk, index) => {
      const utterance = new SpeechSynthesisUtterance(chunk);
      utterance.lang = uiRef.current.meta.language === 'ur' ? 'ur-PK' : uiRef.current.meta.language === 'ar' ? 'ar-SA' : 'en-US';
      utterance.rate = 1;
      if (index === chunks.length - 1) {
        utterance.onend = () => setUi((previous) => ({ ...previous, reading: false }));
        utterance.onerror = () => setUi((previous) => ({ ...previous, reading: false }));
      }
      window.speechSynthesis.speak(utterance);
    });
    notify('Reading aloud. Press Stop to end.', 'info');
  }, [notify]);

  const stopReading = useCallback(() => {
    window.speechSynthesis?.cancel();
    setUi((previous) => ({ ...previous, reading: false }));
  }, []);

  const copySelectionAsMarkdown = useCallback(async (): Promise<boolean> => {
    const target = viewRef.current;
    if (!target) return false;
    const { from, to, empty } = target.state.selection;
    if (empty) {
      notify('Select some text to copy as Markdown.', 'neutral');
      return false;
    }
    const markdown = selectionToMarkdown(target.state.doc, from, to);
    if (!markdown) {
      notify('The selection has no Markdown text to copy.', 'neutral');
      return false;
    }
    try {
      await navigator.clipboard.writeText(markdown);
      notify('Copied the selection as Markdown.', 'success');
      return true;
    } catch {
      notify('The browser blocked clipboard access. Use the keyboard shortcut instead.', 'error');
      return false;
    }
  }, [notify]);

  const copySelection = useCallback(async (): Promise<boolean> => {
    const target = viewRef.current;
    if (!target) return false;
    const { from, to } = target.state.selection;
    const text = target.state.doc.textBetween(from, to, '\n', ' ');
    if (!text) {
      notify('Select some text to copy.', 'neutral');
      return false;
    }
    try {
      await navigator.clipboard.writeText(text);
      notify('Copied to the clipboard.', 'success');
      return true;
    } catch {
      notify('The browser blocked clipboard access. Use the keyboard shortcut instead.', 'error');
      return false;
    }
  }, [notify]);

  const cutSelection = useCallback(async (): Promise<boolean> => {
    if (!requireEditing()) return false;
    const target = viewRef.current;
    if (!target) return false;
    if (target.state.selection.empty) {
      notify('Select some text to cut.', 'neutral');
      return false;
    }
    const ok = await copySelection();
    if (!ok) return false;
    target.dispatch(target.state.tr.deleteSelection());
    target.focus();
    return true;
  }, [copySelection, notify, requireEditing]);

  const pasteClipboard = useCallback(async (): Promise<boolean> => {
    if (!requireEditing()) return false;
    const target = viewRef.current;
    if (!target) return false;
    try {
      let text = '';
      let html = '';
      if (navigator.clipboard.read) {
        const items = await navigator.clipboard.read();
        for (const item of items) {
          if (!text && item.types.includes('text/plain')) text = await (await item.getType('text/plain')).text();
          if (!html && item.types.includes('text/html')) html = await (await item.getType('text/html')).text();
        }
      } else {
        text = await navigator.clipboard.readText();
      }
      if (!text && !html) {
        notify('The clipboard is empty.', 'neutral');
        return false;
      }

      const { from, to, empty } = target.state.selection;
      const pastedUrl = !empty ? normalizeClipboardUrl(text) : null;
      if (pastedUrl) {
        const link = schema.marks.link.create({ href: pastedUrl, title: null });
        target.dispatch(target.state.tr.removeMark(from, to, schema.marks.link).addMark(from, to, link).scrollIntoView());
        notify('Selected text linked. The address was not opened.', 'success');
      } else if (uiRef.current.pasteBehavior === 'text-only' || !html) {
        target.pasteText(text);
        notify('Pasted as plain text.', 'success');
      } else if (uiRef.current.pasteBehavior === 'merge') {
        target.pasteHTML(stripSourceFormatting(html));
        notify('Pasted with destination formatting.', 'success');
      } else {
        target.pasteHTML(html);
        notify('Pasted with source formatting.', 'success');
      }
      target.focus();
      return true;
    } catch {
      notify('The browser blocked clipboard access. Use Ctrl+V instead.', 'error');
      return false;
    }
  }, [notify, requireEditing]);

  const pasteMarkdown = useCallback(async (): Promise<boolean> => {
    if (!requireEditing()) return false;
    const target = viewRef.current;
    if (!target) return false;
    try {
      const source = await navigator.clipboard.readText();
      if (!source.trim()) {
        notify('The clipboard has no Markdown text.', 'neutral');
        return false;
      }
      const imported = parseMarkdown(source);
      target.pasteHTML(docToHtml(imported.doc));
      target.focus();
      const notice = imported.warnings.length ? ` ${imported.warnings.join(' ')}` : '';
      notify(`Pasted Markdown.${notice}`, imported.warnings.length ? 'info' : 'success');
      return true;
    } catch {
      notify('The browser blocked clipboard access. Use Ctrl+V instead.', 'error');
      return false;
    }
  }, [notify, requireEditing]);

  const restoreVersion = useCallback(
    async (id: string) => {
      if (!requireEditing()) return;
      const target = viewRef.current;
      if (!target) return;
      const version = await loadVersion(id);
      if (!version) {
        notify('That version is no longer stored.', 'error');
        return;
      }
      await writeVersion();
      sanitizeDocumentJSON(version.doc);
      const parsed = PMNode.fromJSON(schema, version.doc as never);
      parsed.check();
      const versionMeta = normalizeDocMeta(version.meta);
      const restored = docWithCommentThreads(parsed, versionMeta);
      target.dispatch(target.state.tr.replaceWith(0, target.state.doc.content.size, restored.content));
      const restoredMeta = { ...versionMeta, comments: commentThreadsInDoc(restored) ?? versionMeta.comments };
      setUi((previous) => ({ ...previous, meta: restoredMeta, language: versionMeta.language, saveState: 'dirty', versions: [] }));
      markDirty();
      await loadVersions();
      notify('Earlier version restored. The version you were on was saved first.', 'success');
    },
    [loadVersions, markDirty, notify, requireEditing, writeVersion],
  );

  const deleteVersion = useCallback(
    async (id: string) => {
      if (!requireEditing()) return;
      await deleteStoredVersion(id);
      await loadVersions();
      notify('Version deleted.', 'success');
    },
    [loadVersions, notify, requireEditing],
  );

  const saveVersion = useCallback(async () => {
    try {
      if (!(await persist())) return;
      await writeVersion();
      await loadVersions();
      notify('Version saved. Restore it from the Version history pane.', 'success');
    } catch (error) {
      notify(errorMessage(error, 'The version could not be saved.'), 'error');
    }
  }, [loadVersions, notify, persist, writeVersion]);

  const saveCopy = useCallback(async () => {
    const target = viewRef.current;
    if (!target) return;
    try {
      const name = `${uiRef.current.docName.trim() || 'Untitled document'} copy`;
      const blob = await buildDocx({ doc: target.state.doc, meta: uiRef.current.meta, name });
      downloadBlob(blob, safeFilename(name, '.docx'));
      notify('A copy was downloaded as .docx.', 'success');
    } catch (error) {
      notify(errorMessage(error, 'The copy could not be created.'), 'error');
    }
  }, [notify]);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      notify('The browser refused full screen for this page.', 'error');
    }
  }, [notify]);

  const insertTableOfContents = useCallback(() => {
    if (!requireEditing()) return;
    const target = viewRef.current;
    if (!target) return;
    if (!headingsOf(target.state.doc).length) {
      notify('Add a Heading 1, 2 or 3 first; contents are built from headings.', 'neutral');
      return;
    }
    if (insertToc(target)) {
      markDirty();
      notify('Contents inserted. Use Update table of contents after editing headings.', 'success');
    }
  }, [markDirty, notify, requireEditing]);

  const updateTableOfContents = useCallback(() => {
    if (!requireEditing()) return;
    const target = viewRef.current;
    if (!target) return;
    if (replaceToc(target)) {
      markDirty();
      notify('Contents updated from the current headings.', 'success');
    } else {
      notify('There is no contents list in this document.', 'neutral');
    }
  }, [markDirty, notify, requireEditing]);

  const api: AppApi = {
    notify,
    getUi: () => uiRef.current,
    getMeta: () => uiRef.current.meta,
    getDocState: () => viewRef.current?.state ?? null,
    openDialog: (id: DialogId, payload?: Record<string, unknown>) =>
      setUi((previous) => ({ ...previous, dialog: { id, payload }, fileOpen: false })),
    closeDialog: () => {
      setUi((previous) => ({ ...previous, dialog: null, commentDraft: '' }));
      setTimeout(() => {
        if (!uiRef.current.dialog) viewRef.current?.focus();
      }, 0);
    },
    setFileOpen: (open: boolean) => setUi((previous) => ({ ...previous, fileOpen: open, dialog: open ? null : previous.dialog })),
    togglePane: (id: PaneId) => setUi((previous) => ({ ...previous, pane: previous.pane === id ? null : id })),
    setPane,
    setViewMode: (mode: ViewMode) => {
      setUi((previous) => ({ ...previous, viewMode: mode }));
      setTimeout(() => {
        if (viewRef.current) {
          refreshPagination(viewRef.current);
          scheduleMeasure(viewRef.current);
        }
      }, 30);
    },
    setDocumentMode: (mode: DocumentMode) => {
      setUi((previous) => ({ ...previous, documentMode: mode, dialog: null, commentDraft: '', painterActive: false, painterMarks: null }));
      window.setTimeout(() => viewRef.current?.focus(), 0);
      const message = mode === 'editing' ? 'Editing mode on.' : mode === 'reviewing' ? 'Reviewing mode: text is read-only; comments can still be added.' : 'Viewing mode on. This document is read-only.';
      notify(message, 'info');
    },
    setPasteBehavior: (behavior: PasteBehavior) => {
      setUi((previous) => ({ ...previous, pasteBehavior: behavior }));
      const labels: Record<PasteBehavior, string> = { 'keep-source': 'Keep source formatting', merge: 'Merge with destination formatting', 'text-only': 'Text only' };
      notify(`Default paste behavior: ${labels[behavior]}.`, 'success');
    },
    setMarkdownTyping: (enabled: boolean) => {
      setUi((previous) => ({ ...previous, markdownTyping: enabled, autoFormatBold: enabled ? false : previous.autoFormatBold }));
      notify(enabled ? 'Markdown typing shortcuts on. Single asterisk means italic.' : 'Markdown typing shortcuts off.', 'info');
    },
    setAutoFormatBold: (enabled: boolean) => {
      setUi((previous) => ({ ...previous, autoFormatBold: enabled, markdownTyping: enabled ? false : previous.markdownTyping }));
      notify(enabled ? 'Single-asterisk AutoFormat on. This turns Markdown typing shortcuts off.' : 'Single-asterisk AutoFormat off.', 'info');
    },
    setTheme: (theme: ThemeMode) => setUi((previous) => ({ ...previous, theme })),
    setZoom: (zoom: number | 'fit') => {
      let next = typeof zoom === 'number' ? zoom : 1;
      if (zoom === 'fit') {
        const scroller = document.querySelector<HTMLElement>('.canvas-scroll');
        const available = (scroller?.clientWidth ?? window.innerWidth) - 96;
        next = Math.min(2, Math.max(0.4, available / geometry.width));
      }
      const clamped = Math.min(3, Math.max(0.4, Number(next) || 1));
      setUi((previous) => ({ ...previous, zoom: Math.round(clamped * 100) / 100 }));
    },
    setRibbonMode: (mode: RibbonMode) => setUi((previous) => ({ ...previous, ribbonMode: mode })),
    toggleRuler: () => setUi((previous) => ({ ...previous, ruler: !previous.ruler })),
    toggleMarks: () => setUi((previous) => ({ ...previous, showMarks: !previous.showMarks })),
    toggleSpellcheck: () => {
      const next = !uiRef.current.spellcheck;
      setUi((previous) => ({ ...previous, spellcheck: next }));
      if (viewRef.current) viewRef.current.dom.spellcheck = next;
      notify(next ? 'Spelling hints on.' : 'Spelling hints off.', 'neutral');
    },
    toggleFocusMode: () => setUi((previous) => ({ ...previous, focusMode: !previous.focusMode })),
    setSplitScreen: (enabled) => {
      setUi((previous) => ({ ...previous, splitScreen: enabled }));
      savePrefs({ splitScreen: enabled });
    },
    setRepeatedWords: (enabled) => {
      setUi((previous) => ({ ...previous, repeatedWords: enabled }));
      savePrefs({ repeatedWords: enabled });
      if (viewRef.current) setRepeatedWordHighlight(viewRef.current, enabled);
    },
    focusEditor,
    save: async () => {
      const ok = await persist();
      if (ok) notify('Saved in this browser.', 'success');
    },
    saveVersion,
    saveCopy,
    newDocument: (templateId?: string, requestedName?: string | null, autoName?: boolean) => void newDocument(templateId, requestedName, autoName),
    openPicker,
    openFile,
    openRecent,
    exportAs: (format: ExportFormat) => (format === 'pdf' ? doPrint() : exportAs(format)),
    printDocument: doPrint,
    rename: (name: string) => {
      if (!requireEditing()) return;
      autoNameDocRef.current = null;
      autoNameKeyRef.current = null;
      if (autoNameTimerRef.current) window.clearTimeout(autoNameTimerRef.current);
      setUi((previous) => ({ ...previous, docName: name }));
      markDirty();
    },
    updateMeta,
    copySelection,
    copySelectionAsMarkdown,
    cutSelection,
    pasteClipboard,
    pasteMarkdown,
    startFormatPainter: (marks) => {
      if (!requireEditing()) return;
      if (!marks || !marks.length) {
        if (uiRef.current.painterActive) {
          setUi((previous) => ({ ...previous, painterActive: false, painterMarks: null }));
        } else {
          notify('Place the cursor in formatted text first; the painter copies its formatting.', 'neutral');
        }
        return;
      }
      setUi((previous) => ({ ...previous, painterActive: true, painterMarks: marks }));
      notify('Format painter ready. Select the text to restyle.', 'info');
    },
    setCommentDraft: (draft: string) => setUi((previous) => ({ ...previous, commentDraft: draft })),
    beginComment: () => {
      if (!requireCommenting()) return;
      const target = viewRef.current;
      if (!target || target.state.selection.empty) {
        notify('Select some text first. A comment needs words to hold on to.', 'neutral');
        return;
      }
      setUi((previous) => ({ ...previous, dialog: { id: 'new-comment' }, fileOpen: false }));
    },
    updateMargins,
    loadRecents,
    loadVersions,
    addComment,
    replyComment,
    resolveComment,
    deleteComment,
    deleteResolvedComments,
    selectComment,
    insertEndnote,
    updateEndnote,
    deleteEndnote,
    insertTableOfContents,
    updateTableOfContents,
    insertSymbol,
    insertDateTime,
    insertImage,
    setLink: applyLink,
    readAloud,
    stopReading,
    setLanguage,
    restoreVersion,
    deleteVersion,
    goToPage: (page: number) => void goToPage(page),
    goToHeading,
    requestPagination: () => {
      if (viewRef.current) {
        refreshPagination(viewRef.current);
        scheduleMeasure(viewRef.current);
      }
    },
    getHeadingPage,
    insertTable: (rows, cols, header) => {
      if (!requireEditing()) return;
      const target = viewRef.current;
      if (!target) return;
      if (applyTransaction(target, insertTableCommand(rows, cols, header))) {
        setUi((previous) => ({ ...previous, inTable: true }));
        notify('Table inserted.', 'success');
      }
    },
    deleteTable: () => {
      if (!requireEditing()) return;
      const target = viewRef.current;
      if (target) applyTransaction(target, deleteTable);
    },
    toggleFullscreen,
  };

  const run = useCallback(
    (id: string) => {
      const command = getCommand(id);
      const target = viewRef.current;
      if (!command) return;
      if (!commandAllowedInMode(command.id, uiRef.current.documentMode, uiRef.current.viewMode)) {
        notify('Switch to Editing mode to change document content.', 'neutral');
        return;
      }
      if (target && command.isEnabled && !command.isEnabled(target.state, uiRef.current)) {
        notify(command.hint ?? `${command.label} is not available here.`, 'neutral');
        return;
      }
      if (uiRef.current.dialog) api.closeDialog();
      if (uiRef.current.fileOpen) setUi((previous) => ({ ...previous, fileOpen: false }));
      if (!target) {
        notify('The document is still loading.', 'neutral');
        return;
      }
      try {
        const result = command.run({ view: target, ui: api });
        if (result instanceof Promise) {
          result.catch((error: unknown) => notify(errorMessage(error, `${command.label} failed.`), 'error'));
        }
      } catch (error) {
        notify(errorMessage(error, `${command.label} failed.`), 'error');
      }
    },
    [api, notify],
  );

  /* Global keyboard ------------------------------------------------------- */

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      const target = event.target instanceof HTMLElement ? event.target : null;
      const typing = !!target?.closest('input, textarea, select, [contenteditable="true"]');
      const mod = event.metaKey || event.ctrlKey;
      if (event.key === 'Escape') {
        if (uiRef.current.painterActive) {
          setUi((previous) => ({ ...previous, painterActive: false, painterMarks: null }));
          return;
        }
        if (uiRef.current.focusMode) {
          setUi((previous) => ({ ...previous, focusMode: false }));
          return;
        }
        if (uiRef.current.fileOpen) {
          setUi((previous) => ({ ...previous, fileOpen: false }));
          return;
        }
        if (uiRef.current.pane) setUi((previous) => ({ ...previous, pane: null }));
        return;
      }
      if (event.key === 'F1') {
        event.preventDefault();
        setUi((previous) => ({ ...previous, dialog: { id: 'shortcuts' } }));
        return;
      }
      if (!mod || event.altKey) return;
      if (!typing && event.shiftKey && event.code === 'Digit8') {
        event.preventDefault();
        setUi((previous) => ({ ...previous, showMarks: !previous.showMarks }));
        return;
      }
      if (event.key === '+' || event.key === '=') {
        event.preventDefault();
        api.setZoom(Math.min(2, Math.round((uiRef.current.zoom + 0.1) * 10) / 10));
        return;
      }
      if (event.key === '-' || event.key === '_') {
        event.preventDefault();
        api.setZoom(Math.max(0.5, Math.round((uiRef.current.zoom - 0.1) * 10) / 10));
        return;
      }
      const key = event.key.toLowerCase();
      if (typing && !['s', 'o', 'p', 'f', 'h', 'k', '/'].includes(key) && key !== 'n') return;
      if (key === 's') {
        event.preventDefault();
        if (event.shiftKey) void saveVersion();
        else void api.save();
      } else if (key === 'o') {
        event.preventDefault();
        void persist();
        openPicker();
      } else if (key === 'n') {
        event.preventDefault();
        void newDocument();
      } else if (key === 'p') {
        event.preventDefault();
        void doPrint();
      } else if (key === 'f') {
        event.preventDefault();
        setUi((previous) => ({ ...previous, pane: 'find' }));
      } else if (key === 'h') {
        event.preventDefault();
        setUi((previous) => ({ ...previous, pane: 'find' }));
      } else if (key === 'k') {
        event.preventDefault();
        setUi((previous) => ({ ...previous, dialog: { id: 'link' } }));
      } else if (key === '/') {
        event.preventDefault();
        setUi((previous) => ({ ...previous, dialog: { id: 'command-palette' } }));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [api, doPrint, newDocument, openPicker, persist, saveVersion]);

  /* Presentation ---------------------------------------------------------- */

  const shownTab: TabId = activeTab === 'table' && !ui.inTable ? 'home' : activeTab;
  const context: AppContextValue = { ui, view, revision, run, api };

  return (
    <AppProvider value={context}>
      {startScreenOpen && !booting && bootDoc && (
        <StartScreen
          naming={Boolean(nameRequest)}
          introCycle={introCycle}
          onSubmitName={(name) => void newDocument(nameRequest?.templateId ?? 'blank', name, name === null)}
          onCancelNaming={() => setNameRequest(null)}
        />
      )}
      {booting || !bootDoc ? (
        <div className="boot">
          <span className="boot__mark" dangerouslySetInnerHTML={{ __html: mark }} />
          <div className="boot__name">INKLEAF</div>
          <div className="boot__text">Opening your local document…</div>
        </div>
      ) : (
        <div className={`app${ui.focusMode ? ' is-focus' : ''}`} hidden={startScreenOpen}>
          <TitleBar />
          {ui.ribbonMode === 'classic' ? (
            <>
              <TabRow activeTab={shownTab} onSelect={setActiveTab} onFile={() => api.setFileOpen(true)} />
              <Ribbon activeTab={shownTab} />
            </>
          ) : (
            <SimpleBar onFile={() => api.setFileOpen(true)} />
          )}
          <div className={`workbench${ui.splitScreen ? ' split-screen' : ''}`}>
            {ui.pane === 'outline' ? <OutlinePane /> : null}
            <EditorCanvas
              key={`${bootDoc.id}-${editorKey}`}
              initialDoc={bootDoc.doc}
              uiState={ui}
              meta={ui.meta}
              geometry={geometry}
              pageCount={pageCount}
              streamHeight={streamHeight}
              isEmpty={isEmpty}
              pageColor={ui.meta.pageColor}
              getPaginationConfig={() => ({
                enabled: uiRef.current.viewMode === 'print',
                pageHeight: geometry.height,
                contentHeight: geometry.contentHeight,
                marginTop: geometry.marginTop,
                marginBottom: geometry.marginBottom,
                gap: 26,
              })}
              callbacks={{
                onTransaction,
                onLinkShortcut: () => setUi((previous) => ({ ...previous, dialog: { id: 'link' } })),
                onCommentClick: (id) => selectComment(id),
                onEndnoteClick: () => setUi((previous) => ({ ...previous, dialog: { id: 'endnotes' } })),
                onInternalLink: (id) => {
                  goToHeading(id);
                  setUi((previous) => ({ ...previous, viewMode: 'print' }));
                },
                onExternalLink: (href) => {
                  if (!isSafeHyperlink(href)) {
                    notify('This link type is blocked for safety.', 'neutral');
                    return;
                  }
                  if (/^(mailto:|tel:)/i.test(href)) window.location.href = href;
                  else window.open(href, '_blank', 'noopener,noreferrer');
                },
                onImageFiles: (files) => {
                  void (async () => {
                    for (const file of files) {
                      try {
                        const src = await readFileAsDataUrl(file);
                        insertImage(src, file.name, 100);
                      } catch (error) {
                        notify(errorMessage(error, 'That image could not be read.'), 'error');
                      }
                    }
                  })();
                },
                onChecklistToggle: (position) => {
                  const target = viewRef.current;
                  const item = target?.state.doc.nodeAt(position);
                  if (!target || uiRef.current.documentMode !== 'editing' || uiRef.current.viewMode === 'read' || item?.type.name !== 'list_item' || typeof item.attrs.checked !== 'boolean') return;
                  target.dispatch(target.state.tr.setNodeMarkup(position, undefined, { ...item.attrs, checked: !item.attrs.checked }).scrollIntoView());
                },
                canApplyTransaction: (before, after) => {
                  const current = uiRef.current;
                  if (current.viewMode === 'read' || current.documentMode === 'viewing') return false;
                  if (current.documentMode === 'editing') return true;
                  const commentOnly = sameDocumentOutsideComments(before, after);
                  if (!commentOnly) notify('Reviewing mode only allows comment changes; this edit was blocked.', 'neutral');
                  return commentOnly;
                },
                canHistoryChange: () => uiRef.current.documentMode !== 'viewing' && uiRef.current.viewMode !== 'read',
                getPasteBehavior: () => uiRef.current.pasteBehavior,
                getMarkdownTyping: () => uiRef.current.markdownTyping,
                getAutoFormatBold: () => uiRef.current.autoFormatBold,
              }}
              onReady={onReady}
              onMarginsChange={updateMargins}
            />
            {ui.splitScreen ? <SplitPreview /> : null}
            {ui.pane && ui.pane !== 'outline' ? <RightPane /> : null}
          </div>
          <StatusBar />
          <Backstage open={ui.fileOpen} onClose={closeFile} />
          {ui.focusMode ? (
            <button type="button" className="focus-exit" onClick={() => api.toggleFocusMode()} title="Leave focus mode (Esc)">
              <Icon name="arrows-fullscreen" size={13} /> Leave focus mode
            </button>
          ) : null}
        </div>
      )}
      <Dialogs />
      <ToastStack items={toasts} onDismiss={dismissToast} />
    </AppProvider>
  );
}
