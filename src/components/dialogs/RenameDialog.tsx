import { useState } from 'react';
import { Dialog } from '../ui/Dialog';
import { useApp } from '../AppContext';

export function RenameDialog() {
  const { ui, api } = useApp();
  const [name, setName] = useState(ui.docName);

  const apply = () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    api.rename(trimmed);
    api.closeDialog();
  };

  return (
    <Dialog
      title="Rename this document"
      description="The name is used for exports, the recent list and the saved copy in this browser."
      onClose={api.closeDialog}
      width={500}
      footer={
        <>
          <button type="button" className="btn btn--ghost" onClick={api.closeDialog}>
            Cancel
          </button>
          <button type="button" className="btn btn--primary" onClick={apply} disabled={!name.trim()}>
            Rename
          </button>
        </>
      }
    >
      <div className="form-row">
        <label className="label" htmlFor="doc-name">
          Name
        </label>
        <input
          id="doc-name"
          className="field"
          autoFocus
          value={name}
          maxLength={120}
          onChange={(event) => setName(event.target.value)}
          onFocus={(event) => event.target.select()}
          onKeyDown={(event) => event.key === 'Enter' && apply()}
        />
      </div>
      <p className="hint">A name never changes the file itself; it is the label INKLEAF and your downloads use.</p>
    </Dialog>
  );
}
