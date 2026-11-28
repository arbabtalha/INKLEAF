import { useState } from 'react';
import { Dialog } from '../ui/Dialog';
import { useApp } from '../AppContext';

const SUGGESTIONS = ['DRAFT', 'CONFIDENTIAL', 'SAMPLE', 'DO NOT COPY'];

export function WatermarkDialog() {
  const { ui, api } = useApp();
  const [text, setText] = useState(ui.meta.watermark ?? '');

  const apply = () => {
    api.updateMeta({ watermark: text.trim() ? text.trim() : null });
    api.closeDialog();
    api.notify(text.trim() ? 'Watermark applied to every page.' : 'Watermark removed.', 'success');
  };

  return (
    <Dialog
      title="Watermark"
      description="A pale diagonal word behind the text on every page. It appears on screen, in print and in PDF, never in exported .docx files."
      onClose={api.closeDialog}
      width={540}
      footer={
        <>
          <button
            type="button"
            className="btn btn--ghost"
            style={{ marginRight: 'auto' }}
            onClick={() => {
              setText('');
              api.updateMeta({ watermark: null });
              api.closeDialog();
            }}
          >
            Remove watermark
          </button>
          <button type="button" className="btn btn--ghost" onClick={api.closeDialog}>
            Cancel
          </button>
          <button type="button" className="btn btn--primary" onClick={apply}>
            Apply
          </button>
        </>
      }
    >
      <div className="watermark-preview" aria-hidden="true">
        <span>{text || 'WATERMARK'}</span>
      </div>
      <div className="form-row">
        <label className="label" htmlFor="watermark-text">
          Word or short phrase
        </label>
        <input
          id="watermark-text"
          className="field"
          value={text}
          maxLength={40}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => event.key === 'Enter' && apply()}
          placeholder="DRAFT"
          autoFocus
        />
      </div>
      <div className="token-row">
        {SUGGESTIONS.map((suggestion) => (
          <button type="button" key={suggestion} className="token-chip" onClick={() => setText(suggestion)}>
            {suggestion}
          </button>
        ))}
      </div>
    </Dialog>
  );
}
