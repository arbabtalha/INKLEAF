import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Node as PMNode } from 'prosemirror-model';
import { TextSelection } from 'prosemirror-state';
import type { EditorView } from 'prosemirror-view';
import { deleteTable } from 'prosemirror-tables';
import type { DialogId, ExportFormat, PaneId, RibbonMode, ThemeMode, Tone, UIState, ViewMode } from './types';
import type { AppApi } from './types';
import { AppProvider, type AppContextValue } from '../components/AppContext';
import { TitleBar } from '../components/shell/TitleBar';
import { SimpleBar, TabRow } from '../components/shell/TabRow';
import { Ribbon } from '../components/ribbon/Ribbon';
import { OutlinePane } from '../components/panes/OutlinePane';
import { RightPane } from '../components/panes/RightPane';
import { EditorCanvas } from '../components/canvas/EditorCanvas';
import { StatusBar } from '../components/shell/StatusBar';
import { Backstage } from '../components/shell/Backstage';
import { Dialogs } from '../components/dialogs/Dialogs';
import { ToastStack, type ToastItem } from '../components/ui/Toasts';
import { getCommand } from '../commands';
import type { TabId } from './types';
import { defaultMeta, nextCommentId, type DocLanguage, type DocMeta } from '../editor/docMeta';
import { geometryFor } from '../editor/geometry';
import { schema } from '../editor/schema';
import { templateById, welcomeDocument } from '../editor/templates';
import { countWords, applyTransaction, isInTable, setLink, toggleCommentMark, insertTable as insertTableCommand } from '../editor/transform';
import { getPagination, refreshPagination } from '../editor/plugins/pagination';
import { setActiveComment } from '../editor/plugins/activeComment';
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
import { downloadBlob, downloadText, safeFilename } from '../lib/download';
import { buildDocx } from '../io/exportDocx';
import { toMarkdown, toPlainText, emptyDoc } from '../io/exportText';
import { standaloneHtml } from '../editor/html';
import { importFile } from '../io/import';
import { printDocument as printMeasured } from '../io/print';
import { applyMarks, hasToc, headingsOf, insertToc, isEmptyDocument, replaceToc, currentTopLevelInsertPos } from './docUtils';
import { Icon } from '../components/ui/Icon';
import mark from '../assets/brand/mark.svg?raw';

interface BootDoc {
  id: string;
  name: string;
  doc: PMNode;
  meta: DocMeta;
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
    zoom: prefs.zoom ?? 1,
    ruler: prefs.ruler ?? true,
    ribbonMode: prefs.ribbonMode ?? 'classic',
    showMarks: false,
    spellcheck: prefs.spellcheck ?? true,
    focusMode: false,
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

export default function App() {
  const [ui, setUi] = useState<UIState>(() => initialUi(loadPrefs()));
  const [bootDoc, setBootDoc] = useState<BootDoc | null>(null);
  const [booting, setBooting] = useState(true);
  const [editorKey, setEditorKey] = useState(0);
  const [revision, setRevision] = useState(0);
  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const uiRef = useRef(ui);
  uiRef.current = ui;
  const viewRef = useRef<EditorView | null>(null);
  const docIdRef = useRef<string | null>(null);
  const saveTimer = useRef<number | null>(null);
  const measureFrame = useRef<number | null>(null);
  const toastSeq = useRef(0);
  const saving = useRef(false);
  const pendingSave = useRef(false);
  const editSeq = useRef(0);
  const persistRef = useRef<() => Promise<boolean>>(async () => false);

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

  const persist = useCallback(async (): Promise<boolean> => {
    const target = viewRef.current;
    const id = docIdRef.current;
    if (!target || !id) return false;
    if (saving.current) {
      pendingSave.current = true;
      return false;
    }
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saving.current = true;
    const seq = editSeq.current;
    setUi((previous) => (previous.saveState === 'saving' ? previous : { ...previous, saveState: 'saving' }));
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
    } finally {
      saving.current = false;
      if (pendingSave.current) {
        pendingSave.current = false;
        void persistRef.current();
      }
    }
  }, [notify]);

  persistRef.current = persist;

  /** Snapshot the current page immediately before switching documents. */
  const flushDoc = useCallback(async () => {
    const target = viewRef.current;
    const id = docIdRef.current;
    if (!target || !id) return;
    const counts = countWords(target.state.doc);
    try {
      await saveDoc({
        id,
        name: uiRef.current.docName.trim() || 'Untitled document',
        updatedAt: Date.now(),
        words: counts.words,
        pages: getPagination(target)?.pages ?? uiRef.current.pageCount,
        doc: docJson(target.state.doc),
        meta: uiRef.current.meta,
      });
    } catch (error) {
      notify(errorMessage(error, 'The current document could not be saved before switching.'), 'error');
    }
  }, [notify]);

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
            const doc = PMNode.fromJSON(schema, stored.doc as never);
            doc.check();
            docIdRef.current = stored.id;
            setBootDoc({ id: stored.id, name: stored.name, doc, meta: stored.meta });
            setUi((previous) => ({
              ...previous,
              docName: stored?.name ?? previous.docName,
              meta: stored?.meta ?? previous.meta,
              language: stored?.meta.language ?? 'en',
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
    savePrefs({ theme: ui.theme, ribbonMode: ui.ribbonMode, ruler: ui.ruler, spellcheck: ui.spellcheck, zoom: ui.zoom });
  }, [ui.theme, ui.ribbonMode, ui.ruler, ui.spellcheck, ui.zoom]);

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
      refreshPagination(target);
      scheduleMeasure(target);
      void loadVersions();
      window.setTimeout(() => {
        if (viewRef.current === target) refreshPagination(target);
      }, 120);
    },
    [loadVersions, scheduleMeasure],
  );

  const onTransaction = useCallback(
    (target: EditorView, tr: import('prosemirror-state').Transaction) => {
      viewRef.current = target;
      setRevision((value) => value + 1);
      if (tr.docChanged) markDirty();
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
    viewRef.current = null;
    docIdRef.current = next.id;
    setBootDoc(next);
    setEditorKey((value) => value + 1);
    setActiveTab('home');
    setUi((previous) => ({
      ...previous,
      docName: next.name,
      meta: next.meta,
      language: next.meta.language,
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
    async (templateId?: string) => {
      await persist();
      await flushDoc();
      const template = templateId ? templateById(templateId) : templateById('blank');
      const built = template ? template.build() : { doc: emptyDoc(), meta: defaultMeta({ footer: 'INKLEAF' }), suggestedName: 'Untitled document' };
      const id = makeId();
      const counts = countWords(built.doc);
      const createdAt = Date.now();
      await saveDoc({
        id,
        name: built.suggestedName,
        updatedAt: createdAt,
        words: counts.words,
        pages: 1,
        doc: docJson(built.doc),
        meta: built.meta,
      });
      docIdRef.current = id;
      viewRef.current = null;
      setBootDoc({ id, name: built.suggestedName, doc: built.doc, meta: built.meta });
      setEditorKey((value) => value + 1);
      setActiveTab('home');
      setUi((previous) => ({
        ...previous,
        docName: built.suggestedName,
        meta: built.meta,
        language: built.meta.language,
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
        await flushDoc();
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
        const doc = PMNode.fromJSON(schema, stored.doc as never);
        doc.check();
        await persist();
        await flushDoc();
        replaceDoc({ id, name: stored.name, doc, meta: stored.meta });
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
    try {
      if (previousMode !== 'print') {
        setUi((previous) => ({ ...previous, viewMode: 'print' }));
        await nextFrames(3);
        refreshPagination(target);
        await nextFrames(2);
      }
      await printMeasured({ view: target, meta: uiRef.current.meta, name: uiRef.current.docName || 'Document', paginated: true });
      if (previousMode !== 'print') {
        window.setTimeout(() => setUi((previous) => ({ ...previous, viewMode: previousMode })), 400);
      }
    } catch (error) {
      notify(errorMessage(error, 'Printing could not start.'), 'error');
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
    [markDirty, scheduleMeasure],
  );

  const updateMeta = useCallback(
    (patch: Partial<DocMeta>) => {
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
    [markDirty, scheduleMeasure],
  );

  const setLanguage = useCallback(
    (language: DocLanguage) => {
      updateMeta({ language });
      if (viewRef.current) refreshPagination(viewRef.current);
      const labels: Record<DocLanguage, string> = { en: 'English (US)', ur: 'Urdu', ar: 'Arabic' };
      notify(`Document language set to ${labels[language]}.`, 'success');
    },
    [notify, updateMeta],
  );

  const addComment = useCallback(
    (body: string) => {
      const target = viewRef.current;
      if (!target) return;
      if (target.state.selection.empty) {
        notify('Select some text to comment on first.', 'error');
        return;
      }
      const id = nextCommentId(uiRef.current.meta);
      if (!applyTransaction(target, toggleCommentMark(id))) {
        notify('The comment could not be attached to that selection.', 'error');
        return;
      }
      setUi((previous) => ({
        ...previous,
        dialog: null,
        pane: 'comments',
        saveState: 'dirty',
        meta: {
          ...previous.meta,
          comments: [
            ...previous.meta.comments,
            { id, author: 'You', createdAt: Date.now(), body, resolved: false, replies: [] },
          ],
        },
      }));
      markDirty();
      notify('Comment added.', 'success');
    },
    [markDirty, notify],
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

  const removeCommentMarks = useCallback((id: string) => {
    const target = viewRef.current;
    if (!target) return;
    const ranges: { from: number; to: number }[] = [];
    target.state.doc.descendants((node, pos) => {
      if (!node.isText) return true;
      if (!node.marks.some((mark) => mark.type.name === 'comment' && mark.attrs.id === id)) return true;
      ranges.push({ from: pos, to: pos + node.nodeSize });
      return true;
    });
    if (!ranges.length) return;
    const tr = target.state.tr;
    for (let index = ranges.length - 1; index >= 0; index -= 1) {
      tr.removeMark(ranges[index].from, ranges[index].to, schema.marks.comment);
    }
    target.dispatch(tr);
  }, []);

  const insertEndnote = useCallback(
    (text: string) => {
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
    [markDirty, notify],
  );

  const updateEndnote = useCallback(
    (id: number, text: string) => {
      setUi((previous) => ({
        ...previous,
        saveState: 'dirty',
        meta: { ...previous.meta, endnotes: previous.meta.endnotes.map((note) => (note.id === id ? { ...note, text } : note)) },
      }));
      markDirty();
    },
    [markDirty],
  );

  const deleteEndnote = useCallback(
    (id: number) => {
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
    [markDirty, notify],
  );

  const insertSymbol = useCallback((symbol: string) => {
    const target = viewRef.current;
    if (!target) return;
    target.dispatch(target.state.tr.insertText(symbol));
    target.focus();
  }, []);

  const insertDateTime = useCallback(
    (text: string) => {
      insertSymbol(text);
      notify('Date inserted.', 'success');
    },
    [insertSymbol, notify],
  );

  const insertImage = useCallback((src: string, alt: string, width: number) => {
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
  }, []);

  const applyLink = useCallback(
    (href: string, title: string) => {
      const target = viewRef.current;
      if (!target) return;
      if (applyTransaction(target, setLink(href, title))) {
        target.focus();
        notify('Link applied.', 'success');
      } else {
        notify('Select the words that should become the link.', 'error');
      }
    },
    [notify],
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
      setUi((previous) => ({
        ...previous,
        saveState: 'dirty',
        meta: {
          ...previous.meta,
          comments: previous.meta.comments.map((comment) => (comment.id === id ? { ...comment, resolved } : comment)),
        },
      }));
      markDirty();
    },
    [markDirty],
  );

  const deleteComment = useCallback(
    (id: string) => {
      removeCommentMarks(id);
      setUi((previous) => ({
        ...previous,
        saveState: 'dirty',
        meta: { ...previous.meta, comments: previous.meta.comments.filter((comment) => comment.id !== id) },
      }));
      markDirty();
      notify('Comment deleted.', 'success');
    },
    [markDirty, notify, removeCommentMarks],
  );

  const replyComment = useCallback(
    (id: string, body: string) => {
      setUi((previous) => ({
        ...previous,
        saveState: 'dirty',
        meta: {
          ...previous.meta,
          comments: previous.meta.comments.map((comment) =>
            comment.id === id
              ? {
                  ...comment,
                  replies: [...comment.replies, { id: makeId('reply'), author: 'You', createdAt: Date.now(), body }],
                }
              : comment,
          ),
        },
      }));
      markDirty();
    },
    [markDirty],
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
  }, [copySelection, notify]);

  const pasteClipboard = useCallback(async (): Promise<boolean> => {
    const target = viewRef.current;
    if (!target) return false;
    try {
      const text = await navigator.clipboard.readText();
      if (!text) {
        notify('The clipboard is empty.', 'neutral');
        return false;
      }
      target.dispatch(target.state.tr.insertText(text));
      target.focus();
      notify('Pasted from the clipboard.', 'success');
      return true;
    } catch {
      notify('The browser blocked clipboard access. Use Ctrl+V instead.', 'error');
      return false;
    }
  }, [notify]);

  const restoreVersion = useCallback(
    async (id: string) => {
      const target = viewRef.current;
      if (!target) return;
      const version = await loadVersion(id);
      if (!version) {
        notify('That version is no longer stored.', 'error');
        return;
      }
      await writeVersion();
      const restored = PMNode.fromJSON(schema, version.doc as never);
      restored.check();
      target.dispatch(target.state.tr.replaceWith(0, target.state.doc.content.size, restored.content));
      setUi((previous) => ({ ...previous, meta: version.meta, language: version.meta.language, saveState: 'dirty', versions: [] }));
      markDirty();
      await loadVersions();
      notify('Earlier version restored. The version you were on was saved first.', 'success');
    },
    [loadVersions, markDirty, notify, writeVersion],
  );

  const deleteVersion = useCallback(
    async (id: string) => {
      await deleteStoredVersion(id);
      await loadVersions();
      notify('Version deleted.', 'success');
    },
    [loadVersions, notify],
  );

  const saveVersion = useCallback(async () => {
    await persist();
    await writeVersion();
    await loadVersions();
    notify('Version saved. Restore it from the Version history pane.', 'success');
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
  }, [markDirty, notify]);

  const updateTableOfContents = useCallback(() => {
    const target = viewRef.current;
    if (!target) return;
    if (replaceToc(target)) {
      markDirty();
      notify('Contents updated from the current headings.', 'success');
    } else {
      notify('There is no contents list in this document.', 'neutral');
    }
  }, [markDirty, notify]);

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
    focusEditor,
    save: async () => {
      const ok = await persist();
      if (ok) notify('Saved in this browser.', 'success');
    },
    saveVersion,
    saveCopy,
    newDocument: (templateId?: string) => void newDocument(templateId),
    openPicker,
    openFile,
    openRecent,
    exportAs: (format: ExportFormat) => (format === 'pdf' ? doPrint() : exportAs(format)),
    printDocument: doPrint,
    rename: (name: string) => {
      setUi((previous) => ({ ...previous, docName: name }));
      markDirty();
    },
    updateMeta,
    copySelection,
    cutSelection,
    pasteClipboard,
    startFormatPainter: (marks) => {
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
      const target = viewRef.current;
      if (!target) return;
      if (applyTransaction(target, insertTableCommand(rows, cols, header))) {
        setUi((previous) => ({ ...previous, inTable: true }));
        notify('Table inserted.', 'success');
      }
    },
    deleteTable: () => {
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
      {booting || !bootDoc ? (
        <div className="boot">
          <span className="boot__mark" dangerouslySetInnerHTML={{ __html: mark }} />
          <div className="boot__name">INKLEAF</div>
          <div className="boot__text">Opening your local document…</div>
        </div>
      ) : (
        <div className={`app${ui.focusMode ? ' is-focus' : ''}`}>
          <TitleBar />
          {ui.ribbonMode === 'classic' ? (
            <>
              <TabRow activeTab={shownTab} onSelect={setActiveTab} onFile={() => api.setFileOpen(true)} />
              <Ribbon activeTab={shownTab} />
            </>
          ) : (
            <SimpleBar onFile={() => api.setFileOpen(true)} />
          )}
          <div className="workbench">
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
                  if (/^(mailto:|tel:)/i.test(href)) window.location.href = href;
                  else window.open(href, '_blank', 'noopener,noreferrer');
                },
                onImageFiles: (files) => {
                  void (async () => {
                    for (const file of files) {
                      const { readFileAsDataUrl } = await import('../lib/download');
                      const src = await readFileAsDataUrl(file);
                      insertImage(src, file.name, 100);
                    }
                  })();
                },
              }}
              onReady={onReady}
              onMarginsChange={updateMargins}
            />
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
