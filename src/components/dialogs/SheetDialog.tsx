import { useRef, useState } from 'react';
import type { WorkBook } from '@e965/xlsx';
import { Dialog } from '../ui/Dialog';
import { useApp } from '../AppContext';
import { colLabel, normalizeGrid, parseSheetDelimited, sheetToCSV } from '../../editor/textTools';
import { insertTableData } from '../../editor/documentTools';
import { downloadText, safeFilename } from '../../lib/download';

const EMPTY_SHEET = () => Array.from({ length: 5 }, () => Array.from({ length: 4 }, () => ''));

function readDraft(): string[][] {
  try {
    const parsed = JSON.parse(localStorage.getItem('inkleaf_sheet') ?? 'null') as unknown;
    if (Array.isArray(parsed) && parsed.length && parsed.every((row) => Array.isArray(row))) return normalizeGrid(parsed as string[][]);
  } catch { /* use the empty sheet */ }
  return EMPTY_SHEET();
}

function saveDraft(data: string[][]): boolean {
  try { localStorage.setItem('inkleaf_sheet', JSON.stringify(data)); return true; } catch { return false; }
}

export function SheetDialog() {
  const { ui, view, api } = useApp();
  const [data, setData] = useState<string[][]>(readDraft);
  const [active, setActive] = useState({ row: 0, col: 0 });
  const [undo, setUndo] = useState<string[][][]>([]);
  const [redo, setRedo] = useState<string[][][]>([]);
  const [workbook, setWorkbook] = useState<WorkBook | null>(null);
  const [sheetName, setSheetName] = useState('');
  const editSnapshot = useRef<string[][] | null>(null);
  const close = () => api.closeDialog();
  const columns = data[0]?.length ?? 0;

  const commit = (next: string[][], message?: string) => {
    const normalized = normalizeGrid(next);
    editSnapshot.current = null;
    setUndo((current) => [...current.slice(-39), data]);
    setRedo([]);
    setData(normalized);
    saveDraft(normalized);
    if (message) api.notify(message, 'success');
  };
  const changeCell = (row: number, col: number, value: string) => {
    setData((current) => current.map((line, r) => r === row ? line.map((cell, c) => c === col ? value : cell) : line));
  };
  const endCellEdit = () => {
    const snapshot = editSnapshot.current;
    editSnapshot.current = null;
    if (snapshot && JSON.stringify(snapshot) !== JSON.stringify(data)) {
      setUndo((current) => [...current.slice(-39), snapshot]);
      setRedo([]);
      saveDraft(data);
    }
  };
  const focusCell = (row: number, col: number, allowNewRow = false) => {
    // When Tab/Enter appends a row, the next render contains the requested
    // row. Do not clamp it to the old last row before that render happens.
    const nextRow = allowNewRow ? Math.max(0, row) : Math.max(0, Math.min(data.length - 1, row));
    const nextCol = Math.max(0, Math.min(columns - 1, col));
    setActive({ row: nextRow, col: nextCol });
    window.requestAnimationFrame(() => document.querySelector<HTMLInputElement>(`[data-sheet-cell="${nextRow}-${nextCol}"]`)?.focus());
  };
  const keyDown = (event: React.KeyboardEvent<HTMLInputElement>, row: number, col: number) => {
    if (event.key === 'Tab') {
      event.preventDefault();
      let nextRow = row;
      let nextCol = col + (event.shiftKey ? -1 : 1);
      if (nextCol >= columns) { nextCol = 0; nextRow += 1; }
      if (nextCol < 0) { nextCol = columns - 1; nextRow -= 1; }
      const appending = nextRow >= data.length;
      if (appending) commit([...data, Array.from({ length: columns }, () => '')]);
      focusCell(nextRow, nextCol, appending);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const nextRow = row + (event.shiftKey ? -1 : 1);
      const appending = nextRow >= data.length;
      if (appending) commit([...data, Array.from({ length: columns }, () => '')]);
      focusCell(nextRow, col, appending);
    }
  };
  const paste = (event: React.ClipboardEvent<HTMLInputElement>, row: number, col: number) => {
    const text = event.clipboardData.getData('text');
    if (!text) return;
    event.preventDefault();
    if (!/[\t\n\r]/.test(text)) {
      commit(data.map((line, r) => r === row ? line.map((cell, c) => c === col ? text : cell) : line), 'Cell pasted.');
      return;
    }
    const delimiter = text.includes('\t') ? '\t' : ',';
    const grid = parseSheetDelimited(text, delimiter);
    if (!grid.length) return;
    const neededRows = row + grid.length;
    const neededCols = col + Math.max(...grid.map((line) => line.length));
    const next = data.map((line) => [...line]);
    while (next.length < neededRows) next.push(Array.from({ length: Math.max(columns, neededCols) }, () => ''));
    const width = Math.max(columns, neededCols);
    for (let r = 0; r < next.length; r += 1) while (next[r].length < width) next[r].push('');
    grid.forEach((line, r) => line.forEach((value, c) => { next[row + r][col + c] = value; }));
    commit(next, `Pasted ${grid.length} row${grid.length === 1 ? '' : 's'} into the sheet.`);
  };
  const loadCsv = async (file: File | undefined) => {
    if (!file) return;
    try {
      const grid = normalizeGrid(parseSheetDelimited(await file.text(), ','));
      if (!grid.length) { api.notify('That CSV appears empty.', 'neutral'); return; }
      commit(grid, `Imported ${grid.length} CSV row${grid.length === 1 ? '' : 's'}.`);
    } catch { api.notify('That CSV could not be read.', 'error'); }
  };
  const loadWorkbookSheet = (book: WorkBook, name: string) => {
    return import('@e965/xlsx').then((XLSX) => {
      const sheet = book.Sheets[name];
      if (!sheet) throw new Error('Sheet not found');
      const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: false, defval: '' });
      if (!rows.length) { api.notify('That sheet is empty.', 'neutral'); return; }
      commit(normalizeGrid(rows.map((row) => row.map((value) => value == null ? '' : String(value)))), `Imported “${name}”.`);
    }).catch(() => api.notify('That Excel sheet could not be read.', 'error'));
  };
  const loadExcel = async (file: File | undefined) => {
    if (!file) return;
    try {
      const XLSX = await import('@e965/xlsx');
      const book = XLSX.read(new Uint8Array(await file.arrayBuffer()), { type: 'array' });
      if (!book.SheetNames.length) { api.notify('That workbook has no sheets.', 'neutral'); return; }
      setWorkbook(book);
      setSheetName(book.SheetNames[0]);
      if (book.SheetNames.length === 1) await loadWorkbookSheet(book, book.SheetNames[0]);
      else api.notify('Choose a worksheet to import.', 'info');
    } catch { api.notify('That Excel file could not be read.', 'error'); }
  };
  const exportCsv = () => {
    if (!data.length) { api.notify('There is no sheet data to export.', 'neutral'); return; }
    downloadText(`\ufeff${sheetToCSV(data)}`, safeFilename(ui.docName, '.csv'), 'text/csv;charset=utf-8');
    api.notify('CSV downloaded with formula-like cells escaped.', 'success');
  };
  const exportExcel = async () => {
    if (!data.length) { api.notify('There is no sheet data to export.', 'neutral'); return; }
    try {
      const XLSX = await import('@e965/xlsx');
      const sheet = XLSX.utils.aoa_to_sheet(data);
      const book = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(book, sheet, 'Sheet1');
      const output = XLSX.write(book, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
      const { downloadBlob } = await import('../../lib/download');
      downloadBlob(new Blob([output], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), safeFilename(ui.docName, '.xlsx'));
      api.notify('Excel workbook downloaded.', 'success');
    } catch { api.notify('Excel export failed.', 'error'); }
  };
  const undoStep = () => {
    const previous = undo.at(-1);
    if (!previous) { api.notify('Nothing to undo in the sheet.', 'neutral'); return; }
    setRedo((current) => [...current, data]);
    setUndo((current) => current.slice(0, -1));
    setData(previous);
    saveDraft(previous);
  };
  const redoStep = () => {
    const next = redo.at(-1);
    if (!next) { api.notify('Nothing to redo in the sheet.', 'neutral'); return; }
    setUndo((current) => [...current, data]);
    setRedo((current) => current.slice(0, -1));
    setData(next);
    saveDraft(next);
  };

  return (
    <Dialog title="Sheet editor" description="Edit a grid locally, then insert it as a real table. Tab and Enter navigate; multi-cell paste is supported." onClose={close} fullScreen footer={<><button type="button" className="btn btn--ghost" onClick={close}>Cancel</button><button type="button" className="btn btn--primary" onClick={() => { if (view && insertTableData(view, api, data, true)) close(); }}>Insert as table</button></>}>
      <div className="button-row sheet-toolbar">
        <button type="button" className="btn btn--ghost" onClick={undoStep} disabled={!undo.length}>Undo</button>
        <button type="button" className="btn btn--ghost" onClick={redoStep} disabled={!redo.length}>Redo</button>
        <button type="button" className="btn btn--ghost" onClick={() => commit([...data, Array.from({ length: columns }, () => '')])}>Add row</button>
        <button type="button" className="btn btn--ghost" onClick={() => commit(data.map((row) => [...row, '']))}>Add column</button>
        <button type="button" className="btn btn--ghost" disabled={data.length <= 1} onClick={() => { if (data.length <= 1) return; const row = Math.min(active.row, data.length - 1); commit(data.filter((_row, index) => index !== row)); }}>Delete row</button>
        <button type="button" className="btn btn--ghost" disabled={columns <= 1} onClick={() => { if (columns <= 1) return; const col = Math.min(active.col, columns - 1); commit(data.map((row) => row.filter((_cell, index) => index !== col))); }}>Delete column</button>
      </div>
      <div className="form-grid sheet-import-row">
        <div className="form-row"><label className="label" htmlFor="sheet-csv">Import CSV</label><input id="sheet-csv" className="field" type="file" accept=".csv,text/csv" onChange={(event) => { void loadCsv(event.target.files?.[0]); event.target.value = ''; }} /></div>
        <div className="form-row"><label className="label" htmlFor="sheet-excel">Import Excel</label><input id="sheet-excel" className="field" type="file" accept=".xlsx,.xls" onChange={(event) => { void loadExcel(event.target.files?.[0]); event.target.value = ''; }} /></div>
        <div className="form-row"><label className="label" htmlFor="sheet-export-csv">Export CSV</label><button id="sheet-export-csv" type="button" className="btn btn--ghost" onClick={exportCsv}>Download CSV</button></div>
        <div className="form-row"><label className="label" htmlFor="sheet-export-excel">Export Excel</label><button id="sheet-export-excel" type="button" className="btn btn--ghost" onClick={() => void exportExcel()}>Download XLSX</button></div>
      </div>
      {workbook && workbook.SheetNames.length > 1 ? <div className="form-row"><label className="label" htmlFor="sheet-name">Worksheet</label><select id="sheet-name" className="field" value={sheetName} onChange={(event) => { setSheetName(event.target.value); void loadWorkbookSheet(workbook, event.target.value); }}>{workbook.SheetNames.map((name) => <option key={name} value={name}>{name}</option>)}</select></div> : null}
      <div className="sheet-grid-wrap"><table className="sheet-table"><thead><tr><th aria-label="Row numbers" />{Array.from({ length: columns }, (_unused, col) => <th key={col}>{colLabel(col)}</th>)}</tr></thead><tbody>{data.map((row, r) => <tr key={r}><th>{r + 1}</th>{row.map((value, c) => <td key={c}><input className="sheet-cell-input" data-sheet-cell={`${r}-${c}`} aria-label={`Row ${r + 1}, column ${colLabel(c)}`} value={value} onFocus={() => { setActive({ row: r, col: c }); editSnapshot.current = data.map((line) => [...line]); }} onChange={(event) => changeCell(r, c, event.target.value)} onBlur={endCellEdit} onKeyDown={(event) => keyDown(event, r, c)} onPaste={(event) => paste(event, r, c)} /></td>)}</tr>)}</tbody></table></div>
      <p className="hint">{data.length} rows × {columns} columns · active cell {active.row + 1}, {colLabel(active.col)} · draft saved locally when storage is available.</p>
    </Dialog>
  );
}
