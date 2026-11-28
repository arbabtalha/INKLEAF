import { useApp } from '../AppContext';

export function EmptyState() {
  const { run, api } = useApp();
  return (
    <div className="doc-empty">
      <div className="doc-empty__inner">
        <p className="doc-empty__title">A blank page.</p>
        <p className="doc-empty__text">
          Start typing, open a file from this device, or pick a template. Everything stays in this browser.
        </p>
        <div className="doc-empty__actions">
          <button type="button" className="btn btn--primary btn--sm" onClick={() => api.focusEditor()}>
            Start writing
          </button>
          <button type="button" className="btn btn--outline btn--sm" onClick={() => run('file.templates')}>
            Templates
          </button>
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => run('file.open')}>
            Open a file
          </button>
        </div>
        <p className="doc-empty__hint">
          <kbd>Ctrl</kbd> <kbd>/</kbd> lists every command
        </p>
      </div>
    </div>
  );
}
