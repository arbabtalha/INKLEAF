import { useEffect } from 'react';
import { useApp } from '../AppContext';
import { Icon } from '../ui/Icon';

export function VersionsPane() {
  const { ui, api } = useApp();
  const writable = ui.documentMode === 'editing' && ui.viewMode !== 'read';
  useEffect(() => {
    void api.loadVersions();
    // Reload when the open document changes; api is intentionally not a dep.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ui.docName]);

  return (
    <div>
      <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
        <button
          type="button"
          className="btn btn--outline btn--sm"
          style={{ flex: 1 }}
          onClick={async () => {
            await api.saveVersion();
            await api.loadVersions();
          }}
          title="Snapshot the document as it is now"
        >
          <Icon name="bookmark-star" size={12} /> Save a version
        </button>
      </div>
      {ui.versions.length === 0 ? (
        <div className="pane-empty">
          <strong>No versions yet</strong>
          Versions are snapshots you keep on purpose. INKLEAF also keeps the last 30 autosaves for this document.
        </div>
      ) : (
        <div>
          {ui.versions.map((version) => (
            <div className="version-row" key={version.id}>
              <div className="version-row__main">
                <div className="version-row__time">
                  {new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(version.createdAt)}
                </div>
                <div className="version-row__meta">
                  {version.words.toLocaleString()} words · {version.name}
                </div>
              </div>
              <div className="version-row__actions">
                <button
                  type="button"
                  className="icon-btn icon-btn--sm"
                  title="Restore this version"
                  aria-label="Restore this version"
                  disabled={!writable}
                  onClick={() => void api.restoreVersion(version.id)}
                >
                  <Icon name="arrow-counterclockwise" size={13} />
                </button>
                <button
                  type="button"
                  className="icon-btn icon-btn--sm"
                  title="Delete this version"
                  aria-label="Delete this version"
                  disabled={!writable}
                  onClick={() => void api.deleteVersion(version.id)}
                >
                  <Icon name="trash" size={13} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
