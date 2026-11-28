import { useRef, useState } from 'react';
import brandMark from '../../assets/brand/mark.svg?raw';
import { useApp } from '../AppContext';
import { Icon } from '../ui/Icon';
import { Menu, type MenuEntry } from '../ui/Menu';

function saveLabel(state: string, savedAt: number | null): string {
  switch (state) {
    case 'saving':
      return 'Saving…';
    case 'dirty':
      return 'Unsaved changes';
    case 'error':
      return 'Save failed';
    case 'saved':
      return savedAt ? `Saved ${new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' }).format(savedAt)}` : 'Saved';
    default:
      return 'Local document';
  }
}

const SAVE_ICON: Record<string, string> = {
  saving: 'arrow-repeat',
  dirty: 'record-circle',
  error: 'exclamation-circle',
  saved: 'check-circle',
  idle: 'info-circle',
};

export function TitleBar() {
  const { ui, api, run } = useApp();
  const [exportOpen, setExportOpen] = useState(false);
  const exportAnchor = useRef<HTMLButtonElement>(null);
  const unresolved = ui.meta.comments.filter((comment) => !comment.resolved).length;

  const exportItems: MenuEntry[] = [
    { id: 'docx', label: 'Word document (.docx)', icon: 'file-earmark-word', onSelect: () => run('file.exportDocx') },
    { id: 'pdf', label: 'PDF (print dialog)', icon: 'file-earmark-pdf', onSelect: () => run('file.exportPdf') },
    { id: 'html', label: 'Web page (.html)', icon: 'filetype-html', onSelect: () => run('file.exportHtml') },
    { id: 'md', label: 'Markdown (.md)', icon: 'filetype-md', onSelect: () => run('file.exportMarkdown') },
    { id: 'txt', label: 'Plain text (.txt)', icon: 'filetype-txt', onSelect: () => run('file.exportTxt') },
    { id: 'inkleaf', label: 'INKLEAF document (.inkleaf)', icon: 'file-earmark-arrow-down', onSelect: () => run('file.exportInkleaf') },
    { id: 'sep', separator: true },
    { id: 'copy', label: 'Save a copy (.docx)', icon: 'floppy2', onSelect: () => run('file.saveCopy') },
    { id: 'print', label: 'Print…', icon: 'printer', shortcut: 'Ctrl+P', onSelect: () => run('file.print') },
  ];

  return (
    <header className="titlebar">
      <div className="titlebar__brand">
        <button type="button" className="brand" onClick={() => run('help.about')} title="About INKLEAF" aria-label="About INKLEAF">
          <span className="brand__mark" dangerouslySetInnerHTML={{ __html: brandMark }} />
          <span className="brand__word">INKLEAF</span>
          <span className="brand__local">Local</span>
        </button>
      </div>
      <div className="titlebar__divider" />
      <input
        className="doc-title"
        value={ui.docName}
        onChange={(event) => api.rename(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.currentTarget.blur();
            api.focusEditor();
          }
        }}
        aria-label="Document name"
        spellCheck={false}
        size={Math.min(38, Math.max(14, ui.docName.length + 2))}
      />
      <span className="save-chip" data-state={ui.saveState} title="INKLEAF saves to this browser. There is no cloud account.">
        <Icon name={SAVE_ICON[ui.saveState] ?? 'info-circle'} size={13} />
        {saveLabel(ui.saveState, ui.savedAt)}
      </span>

      <div className="titlebar__spacer" />

      <div className="titlebar__actions">
        <button type="button" className="title-search" onClick={() => run('help.commands')} aria-label="Search commands">
          <Icon name="search" size={14} />
          <span>Search commands</span>
          <kbd>Ctrl /</kbd>
        </button>
        <button
          type="button"
          className={`icon-btn${ui.pane === 'comments' ? ' is-active' : ''}${unresolved ? ' badge-dot' : ''}`}
          data-count={unresolved || undefined}
          onClick={() => run('review.commentsPane')}
          title="Comments"
          aria-label={`Comments${unresolved ? `, ${unresolved} unresolved` : ''}`}
        >
          <Icon name="chat-left-text" size={17} />
        </button>
        <button
          type="button"
          className={`icon-btn${ui.pane === 'history' ? ' is-active' : ''}`}
          onClick={() => run('view.history')}
          title="Version history"
          aria-label="Version history"
        >
          <Icon name="clock-history" size={17} />
        </button>
        <button
          type="button"
          className="icon-btn"
          onClick={() => run('view.dark')}
          title={ui.theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          aria-label="Toggle theme"
          aria-pressed={ui.theme === 'dark'}
        >
          <Icon name={ui.theme === 'dark' ? 'sun' : 'moon'} size={17} />
        </button>
        <div className="split">
          <button type="button" className="split__main" onClick={() => run('file.exportDocx')} title="Export as .docx">
            <Icon name="box-arrow-up" size={14} />
            Export
          </button>
          <button
            ref={exportAnchor}
            type="button"
            className="split__toggle"
            onClick={() => setExportOpen((value) => !value)}
            aria-label="Export options"
            aria-haspopup="menu"
            aria-expanded={exportOpen}
          >
            <Icon name="chevron-down" size={9} />
          </button>
        </div>
        <Menu open={exportOpen} onClose={() => setExportOpen(false)} anchor={exportAnchor} items={exportItems} width={252} align="end" label="Export" />
      </div>
    </header>
  );
}
