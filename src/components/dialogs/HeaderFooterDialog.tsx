import { useRef, useState } from 'react';
import { Dialog } from '../ui/Dialog';
import { useApp } from '../AppContext';

const TOKENS = ['{{page}}', '{{pages}}', '{{date}}', '{{name}}'];

export function HeaderFooterDialog() {
  const { ui, api } = useApp();
  const [header, setHeader] = useState(ui.meta.header);
  const [footer, setFooter] = useState(ui.meta.footer);
  const [pageNumbers, setPageNumbers] = useState(ui.meta.pageNumbers);
  const [differentFirstPage, setDifferentFirstPage] = useState(ui.meta.differentFirstPage);
  const active = useRef<'header' | 'footer'>('header');
  const headerRef = useRef<HTMLTextAreaElement>(null);
  const footerRef = useRef<HTMLTextAreaElement>(null);

  const insertToken = (token: string) => {
    const element = active.current === 'header' ? headerRef.current : footerRef.current;
    const value = active.current === 'header' ? header : footer;
    const start = element?.selectionStart ?? value.length;
    const end = element?.selectionEnd ?? value.length;
    const next = value.slice(0, start) + token + value.slice(end);
    if (active.current === 'header') setHeader(next);
    else setFooter(next);
    requestAnimationFrame(() => {
      element?.focus();
      element?.setSelectionRange(start + token.length, start + token.length);
    });
  };

  const apply = () => {
    api.updateMeta({ header, footer, pageNumbers, differentFirstPage });
    api.closeDialog();
  };

  return (
    <Dialog
      title="Header and footer"
      description="These run on every page except the first when the different-first-page option is on. They also print and export."
      onClose={api.closeDialog}
      width={620}
      footer={
        <>
          <button
            type="button"
            className="btn btn--ghost"
            style={{ marginRight: 'auto' }}
            onClick={() => {
              setHeader('');
              setFooter('');
            }}
          >
            Clear both
          </button>
          <button type="button" className="btn btn--ghost" onClick={api.closeDialog}>
            Cancel
          </button>
          <button type="button" className="btn btn--primary" onClick={apply}>
            Apply
          </button>
        </>
      }
    >
      <div className="form-row">
        <label className="label" htmlFor="hf-header">
          Header
        </label>
        <textarea
          id="hf-header"
          ref={headerRef}
          className="field"
          value={header}
          onFocus={() => (active.current = 'header')}
          onChange={(event) => setHeader(event.target.value)}
          placeholder="For example: Quarterly report · {{date}}"
          rows={2}
        />
      </div>
      <div className="form-row">
        <label className="label" htmlFor="hf-footer">
          Footer
        </label>
        <textarea
          id="hf-footer"
          ref={footerRef}
          className="field"
          value={footer}
          onFocus={() => (active.current = 'footer')}
          onChange={(event) => setFooter(event.target.value)}
          placeholder="For example: INKLEAF"
          rows={2}
        />
      </div>

      <div className="token-row" aria-label="Insert a field">
        {TOKENS.map((token) => (
          <button type="button" key={token} className="token-chip" onClick={() => insertToken(token)} title={`Insert ${token}`}>
            {token}
          </button>
        ))}
      </div>
      <p className="hint" style={{ marginTop: 6 }}>
        The field is inserted where the cursor last was. <code>{'{{page}}'}</code> and <code>{'{{pages}}'}</code> become real
        page numbers; <code>{'{{name}}'}</code> is the document name.
      </p>

      <div style={{ display: 'flex', gap: 18, marginTop: 14, flexWrap: 'wrap' }}>
        <label className="check">
          <input type="checkbox" checked={pageNumbers} onChange={(event) => setPageNumbers(event.target.checked)} />
          Show the page number in the footer
        </label>
        <label className="check">
          <input type="checkbox" checked={differentFirstPage} onChange={(event) => setDifferentFirstPage(event.target.checked)} />
          Different first page
        </label>
      </div>
    </Dialog>
  );
}
