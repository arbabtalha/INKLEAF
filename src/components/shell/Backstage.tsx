import { useEffect, useRef } from 'react';
import { useApp } from '../AppContext';
import { Icon } from '../ui/Icon';

interface Card {
  id: string;
  icon: string;
  title: string;
  description: string;
  action: () => void;
}

export function Backstage({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { ui, run } = useApp();
  const panel = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        closeRef.current();
        return;
      }
      if (event.key !== 'Tab' || !panel.current) return;
      const focusable = [...panel.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((element) => element.offsetParent !== null);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey, true);
    panel.current?.focus();
    return () => document.removeEventListener('keydown', onKey, true);
  }, [open]);

  if (!open) return null;

  const groups: { id: string; title: string; cards: Card[] }[] = [
    {
      id: 'new',
      title: 'New',
      cards: [
        { id: 'blank', icon: 'file-earmark-plus', title: 'Blank document', description: 'A clean page with the default text style.', action: () => run('file.new') },
        { id: 'template', icon: 'files', title: 'From a template', description: 'Letter, report, meeting notes or an Urdu letter.', action: () => run('file.templates') },
      ],
    },
    {
      id: 'open',
      title: 'Open',
      cards: [
        { id: 'open-file', icon: 'folder2-open', title: 'Open from this device', description: '.docx, .txt, .md, .html or .inkleaf', action: () => run('file.open') },
        { id: 'open-text', icon: 'files', title: 'Open several text files as one', description: 'Append multiple .txt files in a chosen order.', action: () => run('file.importText') },
        { id: 'recent', icon: 'clock-history', title: 'Recent documents', description: 'Documents saved in this browser.', action: () => run('file.recent') },
      ],
    },
    {
      id: 'save',
      title: 'Save',
      cards: [
        { id: 'save', icon: 'floppy', title: 'Save now', description: 'Autosave is on; this writes immediately.', action: () => run('file.save') },
        { id: 'copy', icon: 'floppy2', title: 'Save a copy', description: 'Download a .docx copy of this document.', action: () => run('file.saveCopy') },
      ],
    },
    {
      id: 'export',
      title: 'Export',
      cards: [
        { id: 'docx', icon: 'file-earmark-word', title: 'Word .docx', description: 'Headings, lists, tables, images and page size.', action: () => run('file.exportDocx') },
        { id: 'pdf', icon: 'file-earmark-pdf', title: 'PDF', description: 'Print dialog with measured page breaks.', action: () => run('file.exportPdf') },
        { id: 'html', icon: 'filetype-html', title: 'Web page', description: 'One self-contained HTML file.', action: () => run('file.exportHtml') },
        { id: 'md', icon: 'filetype-md', title: 'Markdown', description: 'Headings, lists, quotes and tables.', action: () => run('file.exportMarkdown') },
        { id: 'txt', icon: 'filetype-txt', title: 'Plain text', description: 'Text only, with notes appended.', action: () => run('file.exportTxt') },
        { id: 'inkleaf', icon: 'file-earmark-arrow-down', title: 'INKLEAF file', description: 'Native format with comments, styles and page setup.', action: () => run('file.exportInkleaf') },
      ],
    },
    {
      id: 'print',
      title: 'Print',
      cards: [
        { id: 'print', icon: 'printer', title: 'Print or save as PDF', description: 'Uses this document’s page size, margins and headers.', action: () => run('file.print') },
      ],
    },
    {
      id: 'share',
      title: 'Share',
      cards: [
        { id: 'share', icon: 'share', title: 'Share or copy document', description: 'Use Web Share, or copy the document text as a fallback.', action: () => run('file.share') },
      ],
    },
    {
      id: 'info',
      title: 'Info',
      cards: [
        { id: 'properties', icon: 'info-circle', title: 'Document properties', description: 'Size, margins, language and statistics.', action: () => run('file.properties') },
        { id: 'versions', icon: 'clock-history', title: 'Version history', description: 'Restore an earlier snapshot.', action: () => run('file.versions') },
        { id: 'rename', icon: 'pencil', title: 'Rename', description: 'Change the document name.', action: () => run('file.rename') },
      ],
    },
  ];

  const saved = ui.savedAt ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(ui.savedAt) : 'Not saved yet';

  return (
    <div className="backstage" role="dialog" aria-modal="true" aria-label="File" ref={panel} tabIndex={-1}>
      <div className="backstage__rail">
        <div className="backstage__rail-title">INKLEAF</div>
        <button type="button" className="backstage__nav" onClick={onClose}>
          <Icon name="arrow-left" size={14} /> Back to the document
        </button>
        {groups.map((group) => (
          <button
            key={group.id}
            type="button"
            className="backstage__nav"
            onClick={() => document.getElementById(`backstage-${group.id}`)?.scrollIntoView({ block: 'start', behavior: 'smooth' })}
          >
            {group.title}
          </button>
        ))}
        <div style={{ marginTop: 'auto', padding: '10px 10px 0', fontSize: 11, color: 'var(--ink-faint)', lineHeight: 1.5 }}>
          Photos, fonts and text stay on this device.
        </div>
      </div>
      <div className="backstage__content">
        <div className="backstage__head">
          <div>
            <h1 className="backstage__title">File</h1>
            <p className="backstage__sub">
              This copy of INKLEAF keeps every document in this browser. Open a file, export it in another format, or start
              something new.
            </p>
          </div>
          <button type="button" className="icon-btn icon-btn--close" onClick={onClose} aria-label="Close File">
            <Icon name="x-lg" />
          </button>
        </div>

        <div className="backstage-info" style={{ marginBottom: 26 }}>
          <div className="info-tile">
            <div className="info-tile__k">Document</div>
            <div className="info-tile__v">{ui.docName || 'Untitled'}</div>
          </div>
          <div className="info-tile">
            <div className="info-tile__k">Saved</div>
            <div className="info-tile__v">{saved}</div>
          </div>
          <div className="info-tile">
            <div className="info-tile__k">Length</div>
            <div className="info-tile__v">
              {ui.wordCount.toLocaleString()} words · {ui.pageCount} {ui.pageCount === 1 ? 'page' : 'pages'}
            </div>
          </div>
        </div>

        {groups.map((group) => (
          <section className="backstage-section" id={`backstage-${group.id}`} key={group.id}>
            <h2 className="backstage-section__title">{group.title}</h2>
            <div className="backstage-grid">
              {group.cards.map((card) => (
                <button type="button" className="backstage-card" key={`${group.id}-${card.id}`} onClick={card.action}>
                  <span className="backstage-card__icon">
                    <Icon name={card.icon} size={17} />
                  </span>
                  <span>
                    <span className="backstage-card__title">{card.title}</span>
                    <span className="backstage-card__desc">{card.description}</span>
                  </span>
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
