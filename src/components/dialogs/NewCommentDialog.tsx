import { useState } from 'react';
import { Dialog } from '../ui/Dialog';
import { useApp } from '../AppContext';

export function NewCommentDialog() {
  const { view, api } = useApp();
  const [body, setBody] = useState('');
  const selection = view?.state.selection;
  const quote = view && selection && !selection.empty ? view.state.doc.textBetween(selection.from, selection.to, ' ') : '';

  const post = () => {
    if (!body.trim()) return;
    api.addComment(body.trim());
  };

  return (
    <Dialog
      title="New comment"
      description="The comment is attached to the selected text. It shows in the Comments pane and travels with the document."
      onClose={api.closeDialog}
      width={540}
      footer={
        <>
          <button type="button" className="btn btn--ghost" onClick={api.closeDialog}>
            Cancel
          </button>
          <button type="button" className="btn btn--primary" onClick={post} disabled={!quote || !body.trim()}>
            Post comment
          </button>
        </>
      }
    >
      {quote ? (
        <div className="comment-card__anchor" style={{ margin: '0 0 14px' }}>
          “{quote.slice(0, 260)}
          {quote.length > 260 ? '…' : ''}”
        </div>
      ) : (
        <p className="hint" style={{ color: 'var(--danger)' }}>
          Select some text first. A comment needs words to hold on to.
        </p>
      )}
      <div className="form-row">
        <label className="label" htmlFor="comment-body">
          Comment
        </label>
        <textarea
          id="comment-body"
          className="field"
          autoFocus
          value={body}
          onChange={(event) => setBody(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) post();
          }}
          placeholder="What should change, and why?"
          rows={4}
        />
      </div>
      <p className="hint">
        You comment as <strong>You</strong>. Replies and resolution stay with the thread in the Comments pane.
      </p>
    </Dialog>
  );
}
