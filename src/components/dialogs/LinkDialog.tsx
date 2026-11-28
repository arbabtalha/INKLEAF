import { useState } from 'react';
import { Dialog } from '../ui/Dialog';
import { useApp } from '../AppContext';
import { Icon } from '../ui/Icon';
import { markAttr } from '../../editor/transform';
import { schema } from '../../editor/schema';

export function LinkDialog() {
  const { api, view } = useApp();
  const existingHref = view ? String(markAttr(view.state, 'link', 'href') ?? '') : '';
  const existingTitle = view ? String(markAttr(view.state, 'link', 'title') ?? '') : '';
  const [href, setHref] = useState(existingHref);
  const [title, setTitle] = useState(existingTitle);
  const [error, setError] = useState('');

  const normalise = (value: string): string | null => {
    const trimmed = value.trim();
    if (!trimmed) return null;
    if (/^(https?:\/\/|mailto:|tel:|#|\/)/i.test(trimmed)) return trimmed;
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return `mailto:${trimmed}`;
    if (/^[\w.-]+\.[a-z]{2,}(\/.*)?$/i.test(trimmed)) return `https://${trimmed}`;
    return null;
  };

  const apply = () => {
    const url = normalise(href);
    if (!url) {
      setError('Enter a web address (example.com), an email address (mailto:) or a heading anchor (#).');
      return;
    }
    api.closeDialog();
    api.setLink(url, title.trim());
  };

  const remove = () => {
    if (!view) return;
    const { from, to, empty } = view.state.selection;
    if (empty) {
      view.dispatch(view.state.tr.removeStoredMark(schema.marks.link));
    } else {
      view.dispatch(view.state.tr.removeMark(from, to, schema.marks.link));
    }
    view.focus();
    api.closeDialog();
  };

  return (
    <Dialog
      title={existingHref ? 'Edit link' : 'Add a link'}
      description="Select text first to turn it into a link. With no selection, the link is stored for the next words you type."
      onClose={api.closeDialog}
      width={540}
      footer={
        <>
          {existingHref || view?.state.doc.rangeHasMark(view.state.selection.from, view.state.selection.to, schema.marks.link) ? (
            <button type="button" className="btn btn--danger" onClick={remove} style={{ marginRight: 'auto' }}>
              Remove link
            </button>
          ) : null}
          <button type="button" className="btn btn--ghost" onClick={api.closeDialog}>
            Cancel
          </button>
          <button type="button" className="btn btn--primary" onClick={apply}>
            {existingHref ? 'Update link' : 'Add link'}
          </button>
        </>
      }
    >
      <div className="form-row">
        <label className="label" htmlFor="link-href">
          Address
        </label>
        <div className="link-input">
          <Icon name="link-45deg" />
          <input
            id="link-href"
            className="field"
            autoFocus
            value={href}
            onChange={(event) => {
              setHref(event.target.value);
              setError('');
            }}
            onKeyDown={(event) => event.key === 'Enter' && apply()}
            placeholder="https://example.com or you@example.com"
            spellCheck={false}
          />
        </div>
        {error ? (
          <p className="hint" style={{ color: 'var(--danger)' }}>
            {error}
          </p>
        ) : null}
      </div>
      <div className="form-row">
        <label className="label" htmlFor="link-title">
          Tooltip — optional
        </label>
        <input
          id="link-title"
          className="field"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Shown when the pointer rests on the link"
        />
      </div>
      <p className="hint">Exported .docx files keep the address as a real Word hyperlink.</p>
    </Dialog>
  );
}
