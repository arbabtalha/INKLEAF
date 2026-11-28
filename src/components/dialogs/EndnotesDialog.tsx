import { useState } from 'react';
import { Dialog } from '../ui/Dialog';
import { useApp } from '../AppContext';
import { Icon } from '../ui/Icon';

export function EndnotesDialog({ payload }: { payload?: Record<string, unknown> }) {
  const { ui, api } = useApp();
  const [draft, setDraft] = useState('');
  const [creating, setCreating] = useState(Boolean(payload?.create));
  const notes = [...ui.meta.endnotes].sort((a, b) => a.id - b.id);

  const add = () => {
    if (!draft.trim()) return;
    api.insertEndnote(draft.trim());
    setDraft('');
    setCreating(false);
  };

  return (
    <Dialog
      title="Endnotes"
      description="Numbered notes at the end of the document. A small superscript in the text links to the note."
      onClose={api.closeDialog}
      width={620}
      footer={
        <>
          <button type="button" className="btn btn--ghost" style={{ marginRight: 'auto' }} onClick={() => setCreating(true)}>
            <Icon name="plus-lg" size={12} /> Add a note at the cursor
          </button>
          <button type="button" className="btn btn--primary" onClick={api.closeDialog}>
            Done
          </button>
        </>
      }
    >
      {creating ? (
        <div className="comment-compose">
          <label className="label" htmlFor="endnote-draft">
            New note
          </label>
          <textarea
            id="endnote-draft"
            className="field"
            autoFocus
            rows={3}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) add();
              if (event.key === 'Escape') setCreating(false);
            }}
            placeholder="The note text"
          />
          <div className="comment-compose__actions">
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => setCreating(false)}>
              Cancel
            </button>
            <button type="button" className="btn btn--primary btn--sm" onClick={add} disabled={!draft.trim()}>
              Insert note
            </button>
          </div>
        </div>
      ) : null}

      {notes.length === 0 ? (
        <div className="pane-empty">
          <strong>No endnotes</strong>
          Add one to place a numbered note at the cursor, or use Review → Endnote while writing.
        </div>
      ) : (
        <div>
          {notes.map((note) => (
            <div className="note-row" key={note.id}>
              <div className="note-row__num">{note.id}</div>
              <textarea
                className="field"
                value={note.text}
                aria-label={`Endnote ${note.id}`}
                onChange={(event) => api.updateEndnote(note.id, event.target.value)}
                rows={2}
              />
              <button
                type="button"
                className="icon-btn icon-btn--sm"
                onClick={() => api.deleteEndnote(note.id)}
                title="Delete this note and its reference"
                aria-label={`Delete endnote ${note.id}`}
              >
                <Icon name="trash" size={13} />
              </button>
            </div>
          ))}
        </div>
      )}
    </Dialog>
  );
}
