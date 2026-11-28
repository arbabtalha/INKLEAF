import { Dialog } from '../ui/Dialog';
import { useApp } from '../AppContext';
import { PAGE_SIZES } from '../../editor/geometry';
import { LANGUAGE_LABELS } from '../../editor/docMeta';

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="shortcut-row">
      <span style={{ color: 'var(--ink-muted)' }}>{label}</span>
      <span style={{ textAlign: 'right', fontWeight: 500 }}>{value}</span>
    </div>
  );
}

export function PropertiesDialog() {
  const { ui, api } = useApp();
  const setup = ui.meta.pageSetup;
  const size = PAGE_SIZES[setup.size];
  const portrait = setup.orientation === 'portrait';
  const width = portrait ? size.width : size.height;
  const height = portrait ? size.height : size.width;

  return (
    <Dialog
      title="Document properties"
      description="What this document is and how it will print."
      onClose={api.closeDialog}
      width={560}
      footer={
        <>
          <button type="button" className="btn btn--outline" style={{ marginRight: 'auto' }} onClick={() => api.openDialog('page-setup')}>
            Page setup…
          </button>
          <button type="button" className="btn btn--primary" onClick={api.closeDialog}>
            Done
          </button>
        </>
      }
    >
      <div className="shortcut-grid" style={{ gridTemplateColumns: '1fr' }}>
        <Row label="Name" value={ui.docName || 'Untitled'} />
        <Row label="Created" value={new Intl.DateTimeFormat(undefined, { dateStyle: 'long', timeStyle: 'short' }).format(ui.meta.createdAt)} />
        <Row label="Last saved" value={ui.savedAt ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(ui.savedAt) : 'Not saved yet'} />
        <Row label="Paper" value={`${size.label} · ${setup.orientation}`} />
        <Row label="Page size" value={`${Math.round((width / 96) * 10) / 10} by ${Math.round((height / 96) * 10) / 10} inches`} />
        <Row
          label="Margins"
          value={`${setup.margins.top}″ top · ${setup.margins.bottom}″ bottom · ${setup.margins.left}″ left · ${setup.margins.right}″ right`}
        />
        <Row label="Language" value={LANGUAGE_LABELS[ui.meta.language]} />
        <Row label="Words" value={ui.wordCount.toLocaleString()} />
        <Row label="Characters" value={ui.charCount.toLocaleString()} />
        <Row label="Paragraphs" value={ui.paragraphCount.toLocaleString()} />
        <Row label="Pages" value={String(ui.pageCount)} />
        <Row label="Comments" value={`${ui.meta.comments.filter((comment) => !comment.resolved).length} open of ${ui.meta.comments.length}`} />
        <Row label="Endnotes" value={String(ui.meta.endnotes.length)} />
        <Row label="Watermark" value={ui.meta.watermark ?? 'None'} />
      </div>
    </Dialog>
  );
}
