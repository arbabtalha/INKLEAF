import { Dialog } from '../ui/Dialog';
import { useApp } from '../AppContext';
import { documentStats } from '../../editor/textTools';

export function WordCountDialog() {
  const { ui, api, view, revision } = useApp();
  const text = view ? view.state.doc.textBetween(0, view.state.doc.content.size, '\n', ' ') : '';
  const stats = view ? documentStats(text, ui.wordCount, ui.paragraphCount, ui.pageCount) : null;
  const noSpaces = text.replace(/\s/g, '').length;
  void revision;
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
          <div className="stat__value">{noSpaces.toLocaleString()}</div>
          <div className="stat__label">Characters, no spaces</div>
        </div>
        <div className="stat">
          <div className="stat__value">{(stats?.sentences ?? 0).toLocaleString()}</div>
          <div className="stat__label">Sentences</div>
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
          <div className="stat__value">{stats?.readingMinutes ?? 0}</div>
          <div className="stat__label">Minute read, at 200 words a minute</div>
        </div>
        <div className="stat">
          <div className="stat__value">{stats?.estimatedPages.toLocaleString() ?? 0}</div>
          <div className="stat__label">Estimated pages at 400 words</div>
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
