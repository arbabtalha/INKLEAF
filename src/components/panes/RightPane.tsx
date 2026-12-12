import { useApp } from '../AppContext';
import { Icon } from '../ui/Icon';
import { CommentsPane } from './CommentsPane';
import { FindPane } from './FindPane';
import { StylesPane } from './StylesPane';
import { VersionsPane } from './VersionsPane';
import { AccessibilityPane } from './AccessibilityPane';

const TITLES = {
  comments: 'Comments',
  find: 'Find and replace',
  styles: 'Styles',
  history: 'Version history',
  accessibility: 'Accessibility',
} as const;

export function RightPane() {
  const { ui, run, api } = useApp();
  if (!ui.pane || ui.pane === 'outline') return null;
  const pane = ui.pane;
  const openComments = ui.meta.comments.filter((comment) => !comment.resolved).length;
  const resolvedComments = ui.meta.comments.filter((comment) => comment.resolved).length;
  const readOnly = ui.documentMode === 'viewing' || ui.viewMode === 'read';

  return (
    <aside className="side-pane" aria-label={TITLES[pane]}>
      <div className="pane__head">
        <span className="pane__title">{TITLES[pane]}</span>
        {pane === 'comments' ? <span className="pane__count">{openComments}</span> : null}
        <div className="pane__actions">
          {pane === 'comments' && resolvedComments > 0 ? (
            <button
              type="button"
              className="icon-btn icon-btn--sm"
              onClick={() => api.deleteResolvedComments()}
              title={readOnly ? 'Read-only mode' : `Delete ${resolvedComments} resolved comment${resolvedComments === 1 ? '' : 's'} (Undo restores them)`}
              aria-label="Delete resolved comments"
              disabled={readOnly}
            >
              <Icon name="trash" size={13} />
            </button>
          ) : null}
          {pane === 'comments' ? (
            <button type="button" className="icon-btn icon-btn--sm" onClick={() => run('review.newComment')} title={readOnly ? 'Read-only mode' : 'New comment'} aria-label="New comment" disabled={readOnly}>
              <Icon name="plus-lg" size={13} />
            </button>
          ) : null}
          {pane === 'history' ? (
            <button
              type="button"
              className="icon-btn icon-btn--sm"
              title="Save a version"
              aria-label="Save a version"
              onClick={async () => {
                await api.saveVersion();
                await api.loadVersions();
              }}
            >
              <Icon name="bookmark-star" size={13} />
            </button>
          ) : null}
          <button type="button" className="icon-btn icon-btn--sm icon-btn--close" onClick={() => api.setPane(null)} title="Close pane" aria-label="Close pane">
            <Icon name="x-lg" size={13} />
          </button>
        </div>
      </div>
      <div className="pane__body">
        {pane === 'comments' ? <CommentsPane /> : null}
        {pane === 'find' ? <FindPane /> : null}
        {pane === 'styles' ? <StylesPane /> : null}
        {pane === 'history' ? <VersionsPane /> : null}
        {pane === 'accessibility' ? <AccessibilityPane /> : null}
      </div>
    </aside>
  );
}
