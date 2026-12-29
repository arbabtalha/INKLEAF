import { useEffect, useMemo, useRef, useState } from 'react';
import { Dialog } from '../ui/Dialog';
import { useApp } from '../AppContext';
import {
  autoCoverData,
  csvToTable,
  insertAutoCover,
  insertBorderBox,
  insertCover,
  insertDividerByName,
  insertEquationBlock,
  insertFillBlankText,
  insertMcqTable,
  insertQuestion,
  insertQuoteFromSelection,
  questionBankText,
  typedListToTable,
  type CoverData,
  type QuestionBankItem,
} from '../../editor/blockTools';
import { generateFillBlanks, parsePastedMCQs } from '../../editor/textTools';
import { DIVIDER_CHARS } from '../../editor/settings';
import { drawSignature } from '../../editor/signature';
import { insertBlockNodes } from '../../editor/documentTools';
import { schema } from '../../editor/schema';

const INFO: Record<string, { title: string; description: string }> = {
  'text-table': { title: 'Text to table', description: 'Create a real table with a header row and editable cells.' },
  csv: { title: 'CSV import as table', description: 'Choose a CSV file or paste data. Quoted commas and newlines are supported.' },
  cover: { title: 'Cover page', description: 'Four native cover styles are inserted as paragraphs between page breaks.' },
  callout: { title: 'Callout and border box', description: 'Insert an editable callout block with a variant.' },
  pullquote: { title: 'Pull quote', description: 'Use the current selection as a centred pull-quote paragraph.' },
  divider: { title: 'Divider', description: 'Insert a native horizontal-rule block with the chosen character style.' },
  equation: { title: 'Equation block', description: 'Insert a numbered equation node; existing equations can be renumbered.' },
  signature: { title: 'Signature', description: 'Draw a signature on a local canvas and insert it as a PNG image.' },
  blanks: { title: 'Fill in the blanks', description: 'Generate blanks automatically or replace [bracketed] words.' },
  mcq: { title: 'Two-column MCQ', description: 'Parse questions and insert a real borderless two-column table.' },
  qbank: { title: 'Question bank', description: 'Save questions in this browser, then insert them into the document.' },
  bookmark: { title: 'Bookmark', description: 'Insert a real anchor that can be linked with #bookmark-id.' },
};

function readBank(): QuestionBankItem[] {
  try {
    const value = JSON.parse(localStorage.getItem('inkleaf_question_bank') ?? '[]') as unknown;
    if (!Array.isArray(value)) return [];
    return value.flatMap((item): QuestionBankItem[] => {
      if (typeof item !== 'object' || item === null) return [];
      const candidate = item as Record<string, unknown>;
      if (typeof candidate.text !== 'string' || !candidate.text.trim()) return [];
      const type = candidate.type === 'mcq' || candidate.type === 'long' ? candidate.type : 'short';
      return [{ id: Number(candidate.id) || Date.now(), type, text: candidate.text.slice(0, 10000) }];
    });
  } catch { return []; }
}

function saveBank(items: QuestionBankItem[]): boolean {
  try { localStorage.setItem('inkleaf_question_bank', JSON.stringify(items)); return true; } catch { return false; }
}

export function BlockDialog() {
  const { ui, view, api, revision } = useApp();
  const tool = String(ui.dialog?.payload?.tool ?? 'text-table');
  const info = INFO[tool] ?? INFO['text-table'];
  const [rows, setRows] = useState(3);
  const [cols, setCols] = useState(3);
  const [raw, setRaw] = useState('');
  const [cover, setCover] = useState<CoverData>({ title: '', subtitle: '', author: '', institution: '', year: new Date().getFullYear().toString(), style: 'classic' });
  const [variant, setVariant] = useState('info');
  const [divider, setDivider] = useState('simple');
  const [equation, setEquation] = useState('');
  const [signatureName, setSignatureName] = useState('');
  const [signatureStyle, setSignatureStyle] = useState('cursive');
  const [signatureInk, setSignatureInk] = useState('#14201f');
  const [signatureData, setSignatureData] = useState('');
  const [blankMode, setBlankMode] = useState<'auto' | 'marked'>('auto');
  const [blankResult, setBlankResult] = useState('');
  const [bank, setBank] = useState<QuestionBankItem[]>(readBank);
  const [bankText, setBankText] = useState('');
  const [bankType, setBankType] = useState<QuestionBankItem['type']>('short');
  const [bookmark, setBookmark] = useState('');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const autoCover = useMemo(() => view ? autoCoverData(view) : null, [view, revision]);

  useEffect(() => {
    if (tool !== 'signature' || !signatureName.trim() || !canvasRef.current) { setSignatureData(''); return; }
    let cancelled = false;
    void document.fonts?.ready.then(() => {
      if (cancelled || !canvasRef.current) return;
      try { setSignatureData(drawSignature(canvasRef.current, signatureName.trim(), signatureStyle, signatureInk)); }
      catch { setSignatureData(''); }
    });
    return () => { cancelled = true; };
  }, [tool, signatureName, signatureStyle, signatureInk]);

  const close = () => api.closeDialog();
  const noView = () => { api.notify('The document is still loading.', 'neutral'); return false; };
  const mcqs = useMemo(() => parsePastedMCQs(raw), [raw]);
  const fileLoaded = (file: File | undefined, excel = false) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setRaw(String(reader.result ?? ''));
    reader.onerror = () => api.notify('That file could not be read.', 'error');
    if (excel) reader.readAsArrayBuffer(file); else reader.readAsText(file, 'UTF-8');
  };
  const insertBookmark = () => {
    if (!view) return noView();
    const label = bookmark.trim();
    if (!label) { api.notify('Enter a bookmark label.', 'neutral'); return; }
    const base = label.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '') || 'bookmark';
    const ids = new Set<string>();
    view.state.doc.descendants((node) => {
      if (node.type.name === 'bookmark' && node.attrs.id) ids.add(String(node.attrs.id));
      if (node.type.name === 'heading' && node.attrs.bookmark) ids.add(String(node.attrs.bookmark));
    });
    let id = base;
    let suffix = 2;
    while (ids.has(id)) id = `${base}-${suffix++}`;
    const anchor = schema.nodes.bookmark.create({ id, label });
    view.dispatch(view.state.tr.replaceSelectionWith(anchor).scrollIntoView());
    api.notify(`Bookmark inserted as #${id}. Use Link with that anchor.`, 'success');
    close();
  };

  let body: React.ReactNode;
  let footer: React.ReactNode = <button type="button" className="btn btn--ghost" onClick={close}>Close</button>;

  if (tool === 'text-table') {
    body = <div className="form-grid"><div className="form-row"><label className="label" htmlFor="block-rows">Rows</label><input id="block-rows" className="field" type="number" min={1} max={30} value={rows} onChange={(event) => setRows(Number(event.target.value))} /></div><div className="form-row"><label className="label" htmlFor="block-cols">Columns</label><input id="block-cols" className="field" type="number" min={1} max={10} value={cols} onChange={(event) => setCols(Number(event.target.value))} /></div></div>;
    footer = <><button type="button" className="btn btn--ghost" onClick={close}>Cancel</button><button type="button" className="btn btn--primary" onClick={() => { if (view && typedListToTable(view, api, rows, cols)) close(); }} >Insert table</button></>;
  } else if (tool === 'csv') {
    body = <><div className="form-row"><label className="label" htmlFor="csv-file">CSV file</label><input id="csv-file" className="field" type="file" accept=".csv,text/csv" onChange={(event) => fileLoaded(event.target.files?.[0])} /></div><div className="form-row"><label className="label" htmlFor="csv-data">Or paste CSV</label><textarea id="csv-data" className="field field--textarea" rows={9} value={raw} onChange={(event) => setRaw(event.target.value)} placeholder={'Name,Role\nAda,Editor'} /></div></>;
    footer = <><button type="button" className="btn btn--ghost" onClick={close}>Cancel</button><button type="button" className="btn btn--primary" onClick={() => { if (view && csvToTable(view, api, raw)) close(); }}>Import as table</button></>;
  } else if (tool === 'cover') {
    const update = (patch: Partial<CoverData>) => setCover((current) => ({ ...current, ...patch }));
    body = <><div className="form-grid"><div className="form-row"><label className="label" htmlFor="cover-title">Title</label><input id="cover-title" className="field" value={cover.title} onChange={(event) => update({ title: event.target.value })} /></div><div className="form-row"><label className="label" htmlFor="cover-subtitle">Subtitle</label><input id="cover-subtitle" className="field" value={cover.subtitle} onChange={(event) => update({ subtitle: event.target.value })} /></div><div className="form-row"><label className="label" htmlFor="cover-author">Author</label><input id="cover-author" className="field" value={cover.author} onChange={(event) => update({ author: event.target.value })} /></div><div className="form-row"><label className="label" htmlFor="cover-institution">Institution</label><input id="cover-institution" className="field" value={cover.institution} onChange={(event) => update({ institution: event.target.value })} /></div><div className="form-row"><label className="label" htmlFor="cover-year">Year</label><input id="cover-year" className="field" value={cover.year} onChange={(event) => update({ year: event.target.value })} /></div><div className="form-row"><label className="label" htmlFor="cover-style">Style</label><select id="cover-style" className="field" value={cover.style} onChange={(event) => update({ style: event.target.value as CoverData['style'] })}><option value="classic">Classic</option><option value="modern">Modern</option><option value="minimal">Minimal</option><option value="urdu">Urdu</option></select></div></div><div className={`cover-preview cover-preview--${cover.style}`}><strong>{cover.title || 'Document Title'}</strong><span>{cover.subtitle}</span><small>{cover.institution} · {cover.author} · {cover.year}</small></div>{autoCover ? <button type="button" className="btn btn--ghost" onClick={() => { if (view && insertAutoCover(view, api)) close(); }}>Insert cover generated from “{autoCover.title}”</button> : <p className="hint">Add a top-level Heading 1 to enable auto cover.</p>}</>;
    footer = <><button type="button" className="btn btn--ghost" onClick={close}>Cancel</button><button type="button" className="btn btn--primary" onClick={() => { if (view && insertCover(view, api, cover)) close(); }}>Insert cover</button></>;
  } else if (tool === 'callout') {
    body = <><div className="form-row"><label className="label" htmlFor="callout-variant">Variant</label><select id="callout-variant" className="field" value={variant} onChange={(event) => setVariant(event.target.value)}>{['info', 'warning', 'tip', 'note', 'important', 'urdu'].map((item) => <option key={item} value={item}>{item}</option>)}</select></div><div className="form-row"><label className="label" htmlFor="callout-text">Text</label><textarea id="callout-text" className="field field--textarea" rows={5} value={raw} onChange={(event) => setRaw(event.target.value)} /></div></>;
    footer = <><button type="button" className="btn btn--ghost" onClick={close}>Cancel</button><button type="button" className="btn btn--primary" onClick={() => { if (view && insertBorderBox(view, api, raw, variant)) close(); }}>Insert callout</button></>;
  } else if (tool === 'pullquote') {
    body = <p className="hint">Select text in the document, then use Insert pull quote. The selection becomes a native centred paragraph variant.</p>;
    footer = <><button type="button" className="btn btn--ghost" onClick={close}>Cancel</button><button type="button" className="btn btn--primary" onClick={() => { if (view && insertQuoteFromSelection(view, api)) close(); }}>Insert pull quote</button></>;
  } else if (tool === 'divider') {
    body = <><div className="form-row"><label className="label" htmlFor="divider-style">Style</label><select id="divider-style" className="field" value={divider} onChange={(event) => setDivider(event.target.value)}>{Object.keys(DIVIDER_CHARS).map((style) => <option key={style} value={style}>{style}</option>)}</select></div><div className="divider-preview">{DIVIDER_CHARS[divider]}</div></>;
    footer = <><button type="button" className="btn btn--ghost" onClick={close}>Cancel</button><button type="button" className="btn btn--primary" onClick={() => { if (view && insertDividerByName(view, api, divider, DIVIDER_CHARS[divider])) close(); }}>Insert divider</button></>;
  } else if (tool === 'equation') {
    body = <div className="form-row"><label className="label" htmlFor="equation-text">Equation</label><textarea id="equation-text" className="field field--textarea" rows={4} value={equation} onChange={(event) => setEquation(event.target.value)} placeholder="E = mc²" /></div>;
    footer = <><button type="button" className="btn btn--ghost" onClick={close}>Cancel</button><button type="button" className="btn btn--primary" onClick={() => { if (view && insertEquationBlock(view, api, equation)) close(); }}>Insert equation</button></>;
  } else if (tool === 'signature') {
    body = <><div className="form-grid"><div className="form-row"><label className="label" htmlFor="signature-name">Name</label><input id="signature-name" className="field" value={signatureName} onChange={(event) => setSignatureName(event.target.value)} /></div><div className="form-row"><label className="label" htmlFor="signature-style">Style</label><select id="signature-style" className="field" value={signatureStyle} onChange={(event) => setSignatureStyle(event.target.value)}>{['cursive', 'bold', 'underline', 'slanted', 'block', 'minimal'].map((style) => <option key={style} value={style}>{style}</option>)}</select></div><div className="form-row"><label className="label" htmlFor="signature-ink">Ink colour</label><input id="signature-ink" className="field" type="color" value={signatureInk} onChange={(event) => setSignatureInk(event.target.value)} /></div></div><canvas ref={canvasRef} className="signature-canvas" aria-label="Signature preview" />{signatureData ? <p className="hint">Preview generated locally. Insert to add the PNG to the document.</p> : <p className="hint">Enter a name to generate a preview.</p>}</>;
    footer = <><button type="button" className="btn btn--ghost" onClick={close}>Cancel</button><button type="button" className="btn btn--primary" disabled={!signatureData} onClick={() => { if (!view) return noView(); insertBlockNodes(view, [schema.nodes.image.create({ src: signatureData, alt: `Signature ${signatureName}`, width: 60 }), schema.nodes.paragraph.create()]); api.notify('Signature PNG inserted.', 'success'); close(); }}>Insert signature</button></>;
  } else if (tool === 'blanks') {
    body = <><div className="form-row"><label className="label" htmlFor="blanks-input">Paragraph</label><textarea id="blanks-input" className="field field--textarea" rows={5} value={raw} onChange={(event) => setRaw(event.target.value)} /></div><div className="form-row"><label className="label" htmlFor="blanks-mode">Mode</label><select id="blanks-mode" className="field" value={blankMode} onChange={(event) => setBlankMode(event.target.value as typeof blankMode)}><option value="auto">Auto — longer words</option><option value="marked">Marked — [brackets]</option></select></div><button type="button" className="btn btn--ghost" onClick={() => setBlankResult(generateFillBlanks(raw.trim(), blankMode))}>Preview blanks</button>{blankResult ? <pre className="tool-preview">{blankResult}</pre> : null}</>;
    footer = <><button type="button" className="btn btn--ghost" onClick={close}>Cancel</button><button type="button" className="btn btn--primary" onClick={() => { if (view && insertFillBlankText(view, api, raw, blankMode)) close(); }}>Insert blanks</button></>;
  } else if (tool === 'mcq') {
    body = <><div className="form-row"><label className="label" htmlFor="mcq-input">Questions</label><textarea id="mcq-input" className="field field--textarea" rows={9} value={raw} onChange={(event) => setRaw(event.target.value)} placeholder={'Q1. What is 2 + 2?\n(A) 3 (B) 4 (C) 5 (D) 6'} /></div><p className="hint">{mcqs.length ? `${mcqs.length} question${mcqs.length === 1 ? '' : 's'} detected.` : 'No questions detected yet.'}</p></>;
    footer = <><button type="button" className="btn btn--ghost" onClick={close}>Cancel</button><button type="button" className="btn btn--primary" disabled={!mcqs.length} onClick={() => { if (view && insertMcqTable(view, api, raw)) close(); }}>Insert two-column table</button></>;
  } else if (tool === 'qbank') {
    const save = () => {
      if (!bankText.trim()) { api.notify('Type a question first.', 'neutral'); return; }
      const next = [{ id: Date.now(), type: bankType, text: bankText.trim() }, ...bank].slice(0, 100);
      setBank(next); setBankText('');
      api.notify(saveBank(next) ? 'Question saved to the question bank.' : 'Question kept for this session; browser storage is unavailable.', saveBank(next) ? 'success' : 'info');
    };
    body = <><div className="form-row"><label className="label" htmlFor="qbank-type">Type</label><select id="qbank-type" className="field" value={bankType} onChange={(event) => setBankType(event.target.value as QuestionBankItem['type'])}><option value="short">Short answer</option><option value="long">Long answer</option><option value="mcq">Multiple choice</option></select></div><div className="form-row"><label className="label" htmlFor="qbank-text">Question</label><textarea id="qbank-text" className="field field--textarea" rows={4} value={bankText} onChange={(event) => setBankText(event.target.value)} /></div><button type="button" className="btn btn--ghost" onClick={save}>Save question</button><div className="qbank-list">{bank.length ? bank.map((item) => <div className="qbank-list__row" key={item.id}><div><strong>{item.type}</strong><p>{item.text}</p><pre>{questionBankText(item)}</pre></div><span className="button-row"><button type="button" className="btn btn--ghost" onClick={() => { if (view && insertQuestion(view, api, item)) close(); }}>Insert</button><button type="button" className="icon-btn" aria-label="Delete saved question" onClick={() => { const next = bank.filter((entry) => entry.id !== item.id); setBank(next); saveBank(next); }}>×</button></span></div>) : <p className="hint">No saved questions yet.</p>}</div></>;
  } else if (tool === 'bookmark') {
    body = <div className="form-row"><label className="label" htmlFor="bookmark-label">Bookmark label</label><input id="bookmark-label" className="field" value={bookmark} onChange={(event) => setBookmark(event.target.value)} placeholder="Section anchor" /><p className="hint">This creates an HTML anchor, not a printed [BOOKMARK] marker.</p></div>;
    footer = <><button type="button" className="btn btn--ghost" onClick={close}>Cancel</button><button type="button" className="btn btn--primary" onClick={insertBookmark}>Insert bookmark</button></>;
  } else {
    body = <p className="hint">This block tool is not available.</p>;
  }

  return <Dialog title={info.title} description={info.description} onClose={close} width={720} footer={footer}>{body}</Dialog>;
}
