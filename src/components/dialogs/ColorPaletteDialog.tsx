import { useMemo, useState } from 'react';
import { Dialog } from '../ui/Dialog';
import { useApp } from '../AppContext';
import { generateColorPalette } from '../../editor/textTools';
import { applyPaletteColor } from '../../editor/viewTools';

export function ColorPaletteDialog() {
  const { ui, api } = useApp();
  const [base, setBase] = useState(ui.meta.h1Color || '#0b6b63');
  const [level, setLevel] = useState<1 | 2 | 3>(1);
  const palette = useMemo(() => generateColorPalette(base), [base]);
  return (
    <Dialog title="Document colour palette" description="Generate five local HSL colours. Applying a swatch changes only the chosen heading level in this document." onClose={api.closeDialog} width={680} footer={<button type="button" className="btn btn--ghost" onClick={api.closeDialog}>Close</button>}>
      <div className="form-grid">
        <div className="form-row"><label className="label" htmlFor="palette-base">Base colour</label><input id="palette-base" className="field" type="color" value={base} onChange={(event) => setBase(event.target.value)} /></div>
        <div className="form-row"><label className="label" htmlFor="palette-heading">Apply to</label><select id="palette-heading" className="field" value={level} onChange={(event) => setLevel(Number(event.target.value) as 1 | 2 | 3)}><option value={1}>Heading 1</option><option value={2}>Heading 2</option><option value={3}>Heading 3</option></select></div>
      </div>
      <div className="palette-row">{palette.map((color, index) => <button type="button" className="palette-swatch" key={`${color.label}-${color.hex}`} style={{ background: color.hex }} onClick={() => applyPaletteColor(api, palette, index, level)}><small>{color.label}</small><span>{color.hex}</span><span>Apply to H{level}</span></button>)}</div>
      <p className="hint">Each swatch applies its own colour. The app UI accent is not changed; the setting is saved with the document.</p>
    </Dialog>
  );
}
