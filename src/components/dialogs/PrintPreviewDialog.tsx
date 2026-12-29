import { useEffect, useRef, useState } from 'react';
import { Dialog } from '../ui/Dialog';
import { useApp } from '../AppContext';
import { measuredPrintPages } from '../../editor/viewTools';
import { getPagination } from '../../editor/plugins/pagination';

export function PrintPreviewDialog() {
  const { ui, view, api } = useApp();
  const apiRef = useRef(api);
  apiRef.current = api;
  const [ready, setReady] = useState(false);
  // Pagination is plugin state rather than a React value. Read it on every
  // render so the 250 ms measurement refresh actually updates this dialog.
  const pages = view ? measuredPrintPages(view) : null;
  const pagination = view ? getPagination(view) : null;

  useEffect(() => {
    apiRef.current.requestPagination();
    const timer = window.setTimeout(() => setReady(true), 250);
    return () => window.clearTimeout(timer);
    // The API object is recreated by the shell on every render. This effect
    // must run once per dialog, not once per measurement transaction.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const close = () => api.closeDialog();
  return (
    <Dialog title="Print preview simulator" description="Measured pages from the current document layout. This preview does not change the document." onClose={close} width={720} footer={<><button type="button" className="btn btn--ghost" onClick={() => { api.requestPagination(); setReady(false); window.setTimeout(() => setReady(true), 250); }}>Refresh measurements</button><button type="button" className="btn btn--primary" onClick={() => { void api.printDocument(); close(); }}>Print / save PDF</button></>}>
      {!view || (!pages && !ready) ? <p className="hint">Measuring the document…</p> : !pages ? <p className="hint">Pagination is not ready yet. Use Refresh measurements after the editor has laid out.</p> : <>
        <div className="stat-grid"><div><strong>{pages.length}</strong><span>Measured pages</span></div><div><strong>{ui.meta.pageSetup.size.toUpperCase()}</strong><span>{ui.meta.pageSetup.orientation}</span></div><div><strong>{pagination?.contentHeight ?? 0}px</strong><span>Content height</span></div></div>
        <div className="print-sim-list">{pages.map((page) => <section className="print-sim-page" key={page.number}><span className="print-sim-page__number">{page.number}</span><div><strong>{page.headings.length ? page.headings.slice(0, 2).join(' · ') : 'Body text'}</strong><p>{page.snippets[0] || 'No text block measured on this page.'}</p>{page.headings.length > 2 ? <small>+{page.headings.length - 2} more headings</small> : null}</div></section>)}</div>
        <p className="hint">The simulator uses the pagination plugin’s measured page count and offsets. Print uses those same pages.</p>
      </>}
    </Dialog>
  );
}
