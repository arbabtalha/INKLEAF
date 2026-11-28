import { Dialog } from '../ui/Dialog';
import { useApp } from '../AppContext';

export function WordCountDialog() {
  const { ui, api } = useApp();
  const minutes = Math.max(1, Math.round(ui.wordCount / 200));
  return (
    <Dialog
      title="Word count"
      description="Counted from the document as it is now. Urdu and Arabic words are counted by whitespace, as Word does."
      onClose={api.closeDialog}
      width={520}
      footer={
        <button type="button" className="btn btn--primary" onClick={api.closeDialog}>
          Done
        </button>
      }
    >
      <div className="stat-grid">
        <div className="stat">
          <div className="stat__value">{ui.wordCount.toLocaleString()}</div>
          <div className="stat__label">Words</div>
        </div>
        <div className="stat">
          <div className="stat__value">{ui.charCount.toLocaleString()}</div>
          <div className="stat__label">Characters, with spaces</div>
        </div>
        <div className="stat">
          <div className="stat__value">{ui.paragraphCount.toLocaleString()}</div>
          <div className="stat__label">Paragraphs</div>
        </div>
        <div className="stat">
          <div className="stat__value">{ui.pageCount.toLocaleString()}</div>
          <div className="stat__label">Measured pages</div>
        </div>
        <div className="stat">
          <div className="stat__value">{minutes}</div>
          <div className="stat__label">Minute read, at 200 words a minute</div>
        </div>
        <div className="stat">
          <div className="stat__value">{ui.meta.comments.length + ui.meta.endnotes.length}</div>
          <div className="stat__label">Comments and endnotes</div>
        </div>
      </div>
      <p className="hint" style={{ marginTop: 12 }}>
        The status bar shows the same count without opening this dialog.
      </p>
    </Dialog>
  );
}
