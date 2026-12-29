import { useState } from 'react';
import { Dialog } from '../ui/Dialog';
import { useApp } from '../AppContext';
import {
  ACADEMIC_THEMES,
  FONT_PAIRINGS,
  HEADING_PRESETS,
  PAGE_COLOR_PRESETS,
  STYLE_THEMES,
  THEME_PRESETS,
  type PageNumberStyle,
  type PagePattern,
} from '../../editor/settings';
import {
  applyAcademicTheme,
  applyBulletSetting,
  applyFontPairing,
  applyHeadingPreset,
  applyPageColor,
  applyStyleTheme,
  applyThemePreset,
  applyTableStyleSetting,
  insertSectionBand,
  setBgPattern,
  setPageBorderColor,
  setPageNumStyle,
} from '../../editor/designTools';
import { toggleDropCap } from '../../editor/documentTools';

const INFO: Record<string, { title: string; description: string }> = {
  themes: { title: 'Document themes', description: 'Apply style, academic or exam themes to this document, not to the app UI.' },
  headings: { title: 'Heading presets', description: 'Set heading colours and sizes for the current document.' },
  fonts: { title: 'Font pairings', description: 'Use only fonts bundled with INKLEAF; no font is downloaded at runtime.' },
  'page-color': { title: 'Page colour', description: 'Choose a paper colour for screen, print and PDF.' },
  bullets: { title: 'Bullet symbols', description: 'Apply a symbol to existing bulleted lists and save it in the document.' },
  'page-border': { title: 'Page border', description: 'Choose a border colour. The border appears on screen and in print.' },
  pattern: { title: 'Background pattern', description: 'Apply a subtle grid or lined pattern to the paper.' },
  'page-numbers': { title: 'Page number styles', description: 'Use Arabic, Roman, custom or hidden page numbers.' },
  band: { title: 'Section highlight band', description: 'Shade the selected blocks, or insert a highlighted note paragraph.' },
  'auto-fit': { title: 'Auto-fit to page', description: 'Conservatively reduce text only when a measured smaller size removes a page.' },
  'table-styles': { title: 'Table styles', description: 'Apply a native table style to every table and preserve it in DOCX and print.' },
};

export function DesignDialog() {
  const { ui, view, api, revision } = useApp();
  const tool = String(ui.dialog?.payload?.tool ?? 'themes');
  const info = INFO[tool] ?? INFO.themes;
  const [color, setColor] = useState(ui.meta.pageBorderColor);
  const [bandColor, setBandColor] = useState('#fff1cc');
  const [pageNumberStyle, setPageNumberStyle] = useState<PageNumberStyle>(ui.meta.pageNumberStyle);
  const [customNumber, setCustomNumber] = useState(ui.meta.pageNumberCustom);
  const close = () => api.closeDialog();
  const run = (action: () => boolean) => { if (action()) close(); };
  const metaNote = <p className="hint">Document settings are saved with the .inkleaf file and applied to print/PDF. Screen-only effects never enter the document text.</p>;

  let body: React.ReactNode;
  let footer: React.ReactNode = <button type="button" className="btn btn--ghost" onClick={close}>Close</button>;
  if (tool === 'themes') {
    body = <><div className="design-section"><h3>Style themes</h3><div className="choice-grid">{Object.keys(STYLE_THEMES).map((name) => <button type="button" className="btn btn--ghost" key={name} onClick={() => run(() => applyStyleTheme(view!, api, name))}>{name}</button>)}</div></div><div className="design-section"><h3>Academic themes</h3><div className="choice-grid">{['default', ...Object.keys(ACADEMIC_THEMES)].map((name) => <button type="button" className="btn btn--ghost" key={name} onClick={() => run(() => applyAcademicTheme(view!, api, name))}>{name}</button>)}</div></div><div className="design-section"><h3>Quick presets</h3><div className="choice-grid">{Object.keys(THEME_PRESETS).map((name) => <button type="button" className="btn btn--ghost" key={name} onClick={() => run(() => applyThemePreset(view!, api, name))}>{name}</button>)}</div></div>{metaNote}</>;
  } else if (tool === 'headings') {
    body = <><div className="choice-grid">{Object.keys(HEADING_PRESETS).map((name) => <button type="button" className="btn btn--ghost" key={name} onClick={() => run(() => applyHeadingPreset(view!, api, name))}>{name}</button>)}</div><p className="hint">Current H1/H2/H3: {ui.meta.h1Size}pt / {ui.meta.h2Size}pt / {ui.meta.h3Size}pt. Colours: {ui.meta.h1Color}, {ui.meta.h2Color}, {ui.meta.h3Color}.</p>{metaNote}</>;
  } else if (tool === 'fonts') {
    body = <><div className="choice-grid">{Object.entries(FONT_PAIRINGS).map(([name, pair]) => <button type="button" className="btn btn--ghost" key={name} onClick={() => run(() => applyFontPairing(view!, api, name))}><strong>{name}</strong><small>{pair.description}</small></button>)}</div>{metaNote}</>;
  } else if (tool === 'page-color') {
    body = <div className="choice-grid">{Object.entries(PAGE_COLOR_PRESETS).map(([name, value]) => <button type="button" className="btn btn--ghost page-color-choice" key={name} onClick={() => run(() => applyPageColor(view!, api, name))}><span className="page-color-swatch" style={{ background: value }} />{name}</button>)}<button type="button" className="btn btn--ghost" onClick={() => { api.updateMeta({ pageColor: null }); close(); }}>Clear page colour</button></div>;
  } else if (tool === 'bullets') {
    body = <><div className="choice-grid">{['•', '✦', '◆', '●', '➤', '—'].map((symbol) => <button type="button" className="btn btn--ghost bullet-choice" key={symbol} onClick={() => run(() => applyBulletSetting(view!, api, symbol))}>{symbol}</button>)}<button type="button" className="btn btn--ghost" onClick={() => run(() => applyBulletSetting(view!, api, ''))}>Default</button></div><button type="button" className="btn btn--ghost" onClick={() => run(() => toggleDropCap(view!, api))}>Toggle drop cap on paragraphs</button></>;
  } else if (tool === 'page-border') {
    body = <><div className="form-row"><label className="label" htmlFor="page-border-color">Border colour</label><input id="page-border-color" className="field" type="color" value={color} onChange={(event) => setColor(event.target.value)} /></div><p className="hint">Current border: {ui.meta.pageBorder ? 'on' : 'off'} · {ui.meta.pageBorderColor}</p></>;
    footer = <><button type="button" className="btn btn--ghost" onClick={close}>Cancel</button><button type="button" className="btn btn--primary" onClick={() => run(() => setPageBorderColor(view!, api, color))}>Apply border</button></>;
  } else if (tool === 'pattern') {
    body = <div className="choice-grid">{(['none', 'grid', 'lines'] as PagePattern[]).map((pattern) => <button type="button" className="btn btn--ghost" key={pattern} onClick={() => run(() => setBgPattern(view!, api, pattern))}>{pattern}</button>)}</div>;
  } else if (tool === 'page-numbers') {
    body = <><div className="form-row"><label className="label" htmlFor="page-number-style">Style</label><select id="page-number-style" className="field" value={pageNumberStyle} onChange={(event) => setPageNumberStyle(event.target.value as PageNumberStyle)}><option value="arabic">Arabic — 1, 2, 3</option><option value="roman">Roman — i, ii, iii</option><option value="custom">Custom prefix</option><option value="none">Hidden</option></select></div>{pageNumberStyle === 'custom' ? <div className="form-row"><label className="label" htmlFor="page-number-custom">Prefix</label><input id="page-number-custom" className="field" value={customNumber} onChange={(event) => setCustomNumber(event.target.value)} placeholder="Page " /></div> : null}</>;
    footer = <><button type="button" className="btn btn--ghost" onClick={close}>Cancel</button><button type="button" className="btn btn--primary" onClick={() => run(() => setPageNumStyle(view!, api, pageNumberStyle, customNumber))}>Apply page numbers</button></>;
  } else if (tool === 'band') {
    body = <><div className="form-row"><label className="label" htmlFor="band-color">Band colour</label><input id="band-color" className="field" type="color" value={bandColor} onChange={(event) => setBandColor(event.target.value)} /></div><p className="hint">Select paragraphs first to shade them. With no selection, a note paragraph is inserted.</p></>;
    footer = <><button type="button" className="btn btn--ghost" onClick={close}>Cancel</button><button type="button" className="btn btn--primary" onClick={() => run(() => insertSectionBand(view!, api, bandColor))}>Apply band</button></>;
  } else if (tool === 'table-styles') {
    body = <div className="choice-grid">{(['default', 'colorful', 'striped', 'minimal', 'thick', 'mcq'] as const).map((style) => <button type="button" className="btn btn--ghost" key={style} onClick={() => run(() => applyTableStyleSetting(view!, api, style))}>{style}</button>)}</div>;
  } else if (tool === 'auto-fit') {
    body = <><p className="hint">Current body size: {ui.meta.bodyFontSize}pt. Pagination must be measured before this command can make a change.</p><button type="button" className="btn btn--primary" onClick={() => { if (!view) { api.notify('The document is still loading.', 'neutral'); return; } import('../../editor/designTools').then(({ autoFitToPage }) => autoFitToPage(view, api)).then((changed) => { if (changed) close(); }).catch(() => api.notify('Auto-fit could not measure this document.', 'error')); }}>Measure and auto-fit</button>{metaNote}</>;
  } else {
    body = <p className="hint">This design tool is not available.</p>;
  }
  // Keep the revision in the render path so meta changes refresh the dialog's
  // displayed values without making any document transaction.
  void revision;
  return <Dialog title={info.title} description={info.description} onClose={close} width={680} footer={footer}>{body}</Dialog>;
}
