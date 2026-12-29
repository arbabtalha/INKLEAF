import { useRef, useState } from 'react';
import type { EditorView } from 'prosemirror-view';
import { useApp } from '../AppContext';
import { Icon } from '../ui/Icon';
import { Menu, type MenuItem } from '../ui/Menu';
import { getPagination } from '../../editor/plugins/pagination';
import { LANGUAGE_LABELS, type DocLanguage } from '../../editor/docMeta';
import type { ViewMode } from '../../app/types';

function currentPage(view: EditorView | null): number {
  if (!view) return 1;
  const pagination = getPagination(view);
  if (!pagination || !pagination.stride) return 1;
  try {
    const { node } = view.domAtPos(view.state.selection.head);
    let element: HTMLElement | null = node.nodeType === 1 ? (node as HTMLElement) : node.parentElement;
    while (element && element.parentElement && element.parentElement !== view.dom) {
      element = element.parentElement;
    }
    if (!element || element === view.dom) return 1;
    const page = Math.floor(element.offsetTop / pagination.stride) + 1;
    return Math.min(pagination.pages, Math.max(1, page));
  } catch {
    return 1;
  }
}

export function StatusBar() {
  const { ui, view, api, run } = useApp();
  const [langOpen, setLangOpen] = useState(false);
  const [viewOpen, setViewOpen] = useState(false);
  const langAnchor = useRef<HTMLButtonElement>(null);
  const viewAnchor = useRef<HTMLButtonElement>(null);

  const page = currentPage(view);
  const wordTarget = ui.meta.wordTarget;
  const targetPercent = wordTarget ? Math.min(100, Math.round((ui.wordCount / Math.max(1, wordTarget)) * 100)) : 0;
  const languages = Object.entries(LANGUAGE_LABELS) as [DocLanguage, string][];
  const languageItems: MenuItem[] = languages.map(([id, label]) => ({
    id,
    label,
    checked: ui.meta.language === id,
    onSelect: () => run(`review.language.${id}`),
  }));
  const views: { id: ViewMode; label: string }[] = [
    { id: 'print', label: 'Print layout' },
    { id: 'web', label: 'Web layout' },
    { id: 'read', label: 'Read mode' },
  ];
  const viewItems: MenuItem[] = views.map((mode) => ({
    id: mode.id,
    label: mode.label,
    checked: ui.viewMode === mode.id,
    onSelect: () => api.setViewMode(mode.id),
  }));

  return (
    <footer className="statusbar">
      <div className="statusbar__left">
        <span className="status-item" title="Page the cursor is on, out of the measured page count">
          <Icon name="file-earmark-text" size={12} />
          Page {page} of {ui.pageCount}
        </span>
        <span className="status-sep" />
        <button type="button" className="status-item" onClick={() => run('review.wordCount')} title="Word count">
          {ui.wordCount.toLocaleString()} words
        </button>
        <span className="status-item">{ui.charCount.toLocaleString()} characters</span>
        {wordTarget ? <button type="button" className="status-item status-item--target" onClick={() => run('review.wordTarget')} title="Edit word target"><span>{ui.wordCount.toLocaleString()} / {wordTarget.toLocaleString()} words · {targetPercent}%</span><span className="status-target-track"><span style={{ width: `${targetPercent}%` }} /></span></button> : null}
        <span className="status-sep" />
        <button
          ref={langAnchor}
          type="button"
          className="status-item"
          onClick={() => setLangOpen((value) => !value)}
          aria-haspopup="menu"
          aria-expanded={langOpen}
          title="Document language"
        >
          <Icon name="translate" size={12} />
          {LANGUAGE_LABELS[ui.meta.language]}
          <Icon name="chevron-down" size={8} />
        </button>
        <Menu open={langOpen} onClose={() => setLangOpen(false)} anchor={langAnchor} items={languageItems} width={190} label="Document language" />
        <span className="status-sep" />
        <span className={`status-item status-item--document-mode status-item--${ui.documentMode}`} title={ui.documentMode === 'reviewing' ? 'Reviewing mode: text is read-only; comments can still be added.' : ui.documentMode === 'viewing' ? 'This document is read-only.' : 'This document is editable.'}>
          <Icon name={ui.documentMode === 'editing' ? 'pencil' : ui.documentMode === 'reviewing' ? 'chat-dots' : 'eye'} size={12} />
          {ui.documentMode === 'editing' ? 'Editing' : ui.documentMode === 'reviewing' ? 'Reviewing' : 'Viewing'}
        </span>
      </div>

      <div className="statusbar__right">
        {!ui.online ? (
          <span className="status-item" title="Your document is still saved in this browser">
            <Icon name="cloud-slash" size={12} /> Offline · saved locally
          </span>
        ) : null}
        <button
          type="button"
          className={`status-item${ui.spellcheck ? '' : ' is-off'}`}
          onClick={() => run('review.spellcheck')}
          title={ui.spellcheck ? 'Spelling hints are on' : 'Spelling hints are off'}
          aria-pressed={ui.spellcheck}
        >
          <Icon name="spellcheck" size={12} />
          {ui.spellcheck ? 'Spelling on' : 'Spelling off'}
        </button>
        <span className="status-sep" />
        <button
          ref={viewAnchor}
          type="button"
          className="status-item"
          onClick={() => setViewOpen((value) => !value)}
          aria-haspopup="menu"
          aria-expanded={viewOpen}
          title="View mode"
        >
          <Icon name={ui.viewMode === 'read' ? 'book' : ui.viewMode === 'web' ? 'globe' : 'file-earmark-text'} size={12} />
          {ui.viewMode === 'read' ? 'Read mode' : ui.viewMode === 'web' ? 'Web layout' : 'Print layout'}
          <Icon name="chevron-down" size={8} />
        </button>
        <Menu open={viewOpen} onClose={() => setViewOpen(false)} anchor={viewAnchor} items={viewItems} width={180} label="View mode" align="end" />
        <span className="status-sep" />
        <div className="zoom">
          <button type="button" className="icon-btn icon-btn--sm" onClick={() => run('view.zoomOut')} aria-label="Zoom out" title="Zoom out">
            <Icon name="dash-lg" size={13} />
          </button>
          <input
            className="zoom__range"
            type="range"
            min={40}
            max={300}
            step={5}
            value={Math.round(ui.zoom * 100)}
            onChange={(event) => api.setZoom(Number(event.target.value) / 100)}
            aria-label="Zoom"
          />
          <button type="button" className="icon-btn icon-btn--sm" onClick={() => run('view.zoomIn')} aria-label="Zoom in" title="Zoom in">
            <Icon name="plus-lg" size={13} />
          </button>
          <button type="button" className="status-item status-item--zoom" onClick={() => run('view.zoom100')} title="Reset to 100%">
            {Math.round(ui.zoom * 100)}%
          </button>
        </div>
      </div>
    </footer>
  );
}
