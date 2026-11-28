import { useState } from 'react';
import { Dialog } from '../ui/Dialog';
import { useApp } from '../AppContext';
import { PAGE_SIZES, type Margins, type PageSizeId, type PageSetup } from '../../editor/geometry';

const SIZE_IDS = Object.keys(PAGE_SIZES) as PageSizeId[];

export function PageSetupDialog() {
  const { ui, api } = useApp();
  const [setup, setSetup] = useState<PageSetup>({
    ...ui.meta.pageSetup,
    margins: { ...ui.meta.pageSetup.margins },
  });

  const size = PAGE_SIZES[setup.size];
  const portrait = setup.orientation === 'portrait';
  const width = portrait ? size.width : size.height;
  const height = portrait ? size.height : size.width;
  const scale = Math.min(128 / width, 150 / height);
  const previewW = width * scale;
  const previewH = height * scale;
  const m = setup.margins;

  const setMargin = (key: keyof Margins, value: number) => {
    const safe = Number.isFinite(value) ? Math.min(4, Math.max(0.2, value)) : 1;
    setSetup((previous) => ({ ...previous, margins: { ...previous.margins, [key]: safe } }));
  };

  const apply = () => {
    api.updateMeta({ pageSetup: setup });
    api.closeDialog();
  };

  const presets: { id: string; label: string; margins: Margins }[] = [
    { id: 'normal', label: 'Normal', margins: { top: 1, bottom: 1, left: 1, right: 1 } },
    { id: 'narrow', label: 'Narrow', margins: { top: 0.5, bottom: 0.5, left: 0.5, right: 0.5 } },
    { id: 'wide', label: 'Wide', margins: { top: 1, bottom: 1, left: 2, right: 2 } },
  ];

  return (
    <Dialog
      title="Page setup"
      description="Paper, orientation and margins are used by the screen page, the printed page and PDF export — one set of measurements."
      onClose={api.closeDialog}
      width={620}
      footer={
        <>
          <button type="button" className="btn btn--ghost" style={{ marginRight: 'auto' }} onClick={() => setSetup({ ...setup, margins: { top: 1, bottom: 1, left: 1, right: 1 } })}>
            Normal margins
          </button>
          <button type="button" className="btn btn--ghost" onClick={api.closeDialog}>
            Cancel
          </button>
          <button type="button" className="btn btn--primary" onClick={apply}>
            Apply to this document
          </button>
        </>
      }
    >
      <div className="setup-layout">
        <div className="setup-preview">
          <div className="page-mini" style={{ width: previewW, height: previewH }}>
            <div
              className="page-mini__content"
              style={{
                left: m.left * 96 * scale,
                right: m.right * 96 * scale,
                top: m.top * 96 * scale,
                bottom: m.bottom * 96 * scale,
              }}
            />
          </div>
          <div className="page-mini__label">
            {Math.round((width / 96) * 10) / 10}″ × {Math.round((height / 96) * 10) / 10}″
          </div>
        </div>

        <div className="setup-fields">
          <div className="form-grid form-grid--2">
            <div>
              <label className="label" htmlFor="setup-size">
                Paper size
              </label>
              <select
                id="setup-size"
                className="field"
                value={setup.size}
                onChange={(event) => setSetup({ ...setup, size: event.target.value as PageSizeId })}
              >
                {SIZE_IDS.map((id) => (
                  <option key={id} value={id}>
                    {PAGE_SIZES[id].label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="setup-orientation">
                Orientation
              </label>
              <select
                id="setup-orientation"
                className="field"
                value={setup.orientation}
                onChange={(event) => setSetup({ ...setup, orientation: event.target.value as 'portrait' | 'landscape' })}
              >
                <option value="portrait">Portrait</option>
                <option value="landscape">Landscape</option>
              </select>
            </div>
          </div>

          <div className="label" style={{ marginTop: 14 }}>
            Margins in inches
          </div>
          <div className="margin-grid">
            {(['top', 'bottom', 'left', 'right'] as const).map((key) => (
              <div key={key}>
                <label className="label" htmlFor={`margin-${key}`}>
                  {key[0].toUpperCase() + key.slice(1)}
                </label>
                <input
                  id={`margin-${key}`}
                  className="field"
                  type="number"
                  min={0.2}
                  max={4}
                  step={0.1}
                  value={m[key]}
                  onChange={(event) => setMargin(key, Number(event.target.value))}
                />
              </div>
            ))}
          </div>

          <div className="token-row" style={{ marginTop: 10 }}>
            {presets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className="token-chip"
                onClick={() => setSetup({ ...setup, margins: { ...preset.margins } })}
                title={`Apply ${preset.label.toLowerCase()} margins`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </Dialog>
  );
}
