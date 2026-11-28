import { useEffect } from 'react';
import { Dialog } from '../ui/Dialog';
import { useApp } from '../AppContext';
import { Icon } from '../ui/Icon';

export function RecentDialog() {
  const { ui, api } = useApp();
  useEffect(() => {
    void api.loadRecents();
    // The list is re-read every time the dialog opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Dialog
      title="Recent documents"
      description="Saved in this browser. Opening one replaces the page below; the document you are leaving is already autosaved."
      onClose={api.closeDialog}
      width={580}
      footer={
        <button type="button" className="btn btn--primary" onClick={api.closeDialog}>
          Close
        </button>
      }
    >
      {ui.recents.length === 0 ? (
        <div className="pane-empty">
          <strong>Nothing here yet</strong>
          Documents appear after INKLEAF has saved them once. Start writing, or open a file.
        </div>
      ) : (
        <div className="recent-list">
          {ui.recents.map((recent) => (
            <button type="button" key={recent.id} className="recent-row" onClick={() => void api.openRecent(recent.id)}>
              <Icon name="file-earmark-text" size={18} />
              <span className="recent-row__main">
                <span className="recent-row__name">{recent.name || 'Untitled'}</span>
                <span className="recent-row__meta">
                  {new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(recent.updatedAt)} ·{' '}
                  {recent.words.toLocaleString()} words · {recent.pages} {recent.pages === 1 ? 'page' : 'pages'}
                </span>
              </span>
              <Icon name="chevron-right" size={12} />
            </button>
          ))}
        </div>
      )}
    </Dialog>
  );
}
