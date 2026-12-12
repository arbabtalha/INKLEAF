import { useMemo, useState } from 'react';
import { useApp } from '../AppContext';
import { Icon } from '../ui/Icon';
import type { CommentThread } from '../../editor/docMeta';

function initials(author: string): string {
  return author
    .split(/\s+/)
    .map((part) => part[0] ?? '')
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

function when(timestamp: number): string {
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'short', timeStyle: 'short' }).format(timestamp);
}

export function CommentsPane() {
  const { ui, view, revision, api } = useApp();
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');

  const anchorText = useMemo(() => {
    const map = new Map<string, string>();
    const doc = view?.state.doc;
    if (!doc) return map;
    doc.descendants((node) => {
      if (!node.isText) return true;
      for (const mark of node.marks) {
        if (mark.type.name !== 'comment') continue;
        const id = String(mark.attrs.id ?? '');
        if (!id) continue;
        const previous = map.get(id) ?? '';
        map.set(id, (previous ? `${previous} ` : '') + (node.text ?? ''));
      }
      return true;
    });
    return map;
  }, [view, revision]);

  const threads = ui.meta.comments;
  const readOnly = ui.documentMode === 'viewing' || ui.viewMode === 'read';
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'resolved'>('all');
  const [authorFilter, setAuthorFilter] = useState('');
  const [mentionsOnly, setMentionsOnly] = useState(false);
  const authors = [...new Set(threads.map((thread) => thread.author))].sort((a, b) => a.localeCompare(b));
  const visibleThreads = threads.filter((thread) => {
    if (statusFilter === 'open' && thread.resolved) return false;
    if (statusFilter === 'resolved' && !thread.resolved) return false;
    if (authorFilter && thread.author !== authorFilter) return false;
    if (mentionsOnly && !/@[\p{L}\p{N}_.-]+/u.test([thread.body, ...thread.replies.map((reply) => reply.body)].join(' '))) return false;
    return true;
  });
  const unresolved = visibleThreads.filter((thread) => !thread.resolved);
  const resolved = visibleThreads.filter((thread) => thread.resolved);

  const submitReply = (thread: CommentThread) => {
    const body = replyText.trim();
    if (!body) return;
    api.replyComment(thread.id, body);
    setReplyText('');
    setReplyTo(null);
  };

  const card = (thread: CommentThread) => {
    const excerpt = anchorText.get(thread.id);
    return (
      <article
        key={thread.id}
        className={`comment-card${thread.resolved ? ' is-resolved' : ''}`}
        onClick={() => api.selectComment(thread.id)}
      >
        <div className="comment-card__head">
          <span className={`avatar${thread.resolved ? ' avatar--alt' : ''}`}>{initials(thread.author)}</span>
          <div>
            <div className="comment-card__author">{thread.author}</div>
            <div className="comment-card__time">{when(thread.createdAt)}</div>
          </div>
          <div className="comment-card__menu" onClick={(event) => event.stopPropagation()}>
            <button
              type="button"
              className="icon-btn icon-btn--sm"
              onClick={() => api.resolveComment(thread.id, !thread.resolved)}
              title={readOnly ? 'Read-only mode' : thread.resolved ? 'Reopen comment' : 'Mark comment as resolved'}
              aria-label={thread.resolved ? 'Reopen comment' : 'Resolve comment'}
              disabled={readOnly}
            >
              <Icon name={thread.resolved ? 'arrow-counterclockwise' : 'check2'} size={13} />
            </button>
            <button
              type="button"
              className="icon-btn icon-btn--sm"
              onClick={() => api.deleteComment(thread.id)}
              title={readOnly ? 'Read-only mode' : 'Delete comment'}
              aria-label="Delete comment"
              disabled={readOnly}
            >
              <Icon name="trash" size={13} />
            </button>
          </div>
        </div>
        <div className="comment-card__body">{thread.body}</div>
        {excerpt ? <div className="comment-card__anchor">“{excerpt.slice(0, 140)}{excerpt.length > 140 ? '…' : ''}”</div> : null}

        {thread.replies.map((reply) => (
          <div className="reply" key={reply.id}>
            <div className="reply__head">
              <span className="comment-card__author" style={{ fontSize: 11.5 }}>
                {reply.author}
              </span>
              <span className="comment-card__time">{when(reply.createdAt)}</span>
            </div>
            <div className="reply__body">{reply.body}</div>
          </div>
        ))}

        <div onClick={(event) => event.stopPropagation()}>
          {replyTo === thread.id ? (
            <div className="reply-form">
              <input
                className="field"
                autoFocus
                value={replyText}
                placeholder="Reply…"
                onChange={(event) => setReplyText(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') submitReply(thread);
                  if (event.key === 'Escape') {
                    setReplyTo(null);
                    setReplyText('');
                  }
                }}
                aria-label="Reply to comment"
                disabled={readOnly}
              />
              <button type="button" className="btn btn--sm btn--primary" onClick={() => submitReply(thread)} disabled={readOnly}>
                Reply
              </button>
            </div>
          ) : (
            <div className="reply-form">
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => {
                  setReplyTo(thread.id);
                  setReplyText('');
                }}
                disabled={readOnly}
              >
                <Icon name="arrow-return-right" size={12} /> Reply
              </button>
            </div>
          )}
        </div>
      </article>
    );
  };

  return (
    <div>
      {threads.length > 0 ? (
        <div className="comments-filters" aria-label="Filter comments">
          <div className="comments-filters__title"><Icon name="funnel" size={12} /> Filters</div>
          <label className="comments-filters__field">
            <span>Status</span>
            <select aria-label="Filter comments by resolved state" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as typeof statusFilter)}>
              <option value="all">All comments</option>
              <option value="open">Open</option>
              <option value="resolved">Resolved</option>
            </select>
          </label>
          <label className="comments-filters__field">
            <span>Author</span>
            <select aria-label="Filter comments by author" value={authorFilter} onChange={(event) => setAuthorFilter(event.target.value)}>
              <option value="">All authors</option>
              {authors.map((author) => <option key={author} value={author}>{author}</option>)}
            </select>
          </label>
          <label className="comments-filters__mention">
            <input type="checkbox" checked={mentionsOnly} onChange={(event) => setMentionsOnly(event.target.checked)} aria-label="Show comments with mentions" />
            Contains an @mention
          </label>
        </div>
      ) : null}
      {threads.length === 0 ? (
        <div className="pane-empty">
          <strong>No comments yet</strong>
          Select text and choose New comment to start a thread.
        </div>
      ) : visibleThreads.length === 0 ? (
        <div className="pane-empty">
          <strong>No matching comments</strong>
          Try changing the author, status or mention filters.
        </div>
      ) : (
        <>
          {unresolved.length ? (
            <>
              <div className="pane-section-label">{unresolved.length} open</div>
              {unresolved.map(card)}
            </>
          ) : null}
          {resolved.length ? (
            <>
              <div className="pane-section-label">{resolved.length} resolved</div>
              {resolved.map(card)}
            </>
          ) : null}
        </>
      )}
    </div>
  );
}
