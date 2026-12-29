import { useState } from 'react';
import { Dialog } from '../ui/Dialog';
import { useApp } from '../AppContext';
import { applyWatermarkSettings } from '../../editor/designTools';

const SUGGESTIONS = ['DRAFT', 'CONFIDENTIAL', 'SAMPLE', 'DO NOT COPY'];

export function WatermarkDialog() {
  const { ui, api, view } = useApp();
  const [text, setText] = useState(ui.meta.watermark ?? '');
  const [color, setColor] = useState(ui.meta.watermarkColor);
  const [opacity, setOpacity] = useState(ui.meta.watermarkOpacity);
  const [angle, setAngle] = useState(ui.meta.watermarkAngle);

  const apply = () => {
    if (!text.trim()) {
      api.updateMeta({ watermark: null });
      api.closeDialog();
      api.notify('Watermark removed.', 'success');
      return;
    }
    if (view && applyWatermarkSettings(view, api, text, color, opacity, angle)) api.closeDialog();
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
        <span style={{ color, opacity: opacity / 100, transform: `rotate(${angle}deg)` }}>{text || 'WATERMARK'}</span>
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
      <div className="form-grid">
        <div className="form-row"><label className="label" htmlFor="watermark-color">Ink colour</label><input id="watermark-color" className="field" type="color" value={color} onChange={(event) => setColor(event.target.value)} /></div>
        <div className="form-row"><label className="label" htmlFor="watermark-opacity">Opacity — {opacity}%</label><input id="watermark-opacity" className="field" type="range" min={1} max={100} value={opacity} onChange={(event) => setOpacity(Number(event.target.value))} /></div>
        <div className="form-row"><label className="label" htmlFor="watermark-angle">Angle — {angle}°</label><input id="watermark-angle" className="field" type="range" min={-180} max={180} value={angle} onChange={(event) => setAngle(Number(event.target.value))} /></div>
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
