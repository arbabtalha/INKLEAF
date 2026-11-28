import { useState } from 'react';
import { Dialog } from '../ui/Dialog';
import { useApp } from '../AppContext';

const MAX_ROWS = 8;
const MAX_COLS = 8;

export function InsertTableDialog() {
  const { api } = useApp();
  const [rows, setRows] = useState(3);
  const [cols, setCols] = useState(3);
  const [header, setHeader] = useState(true);

  const insert = () => {
    api.closeDialog();
    api.insertTable(rows, cols, header);
  };

  return (
    <Dialog
      title="Insert a table"
      description="Pick the size, then adjust borders and cell shading from the Table tab once the table exists."
      onClose={api.closeDialog}
      width={560}
      footer={
        <>
          <button type="button" className="btn btn--ghost" onClick={api.closeDialog}>
            Cancel
          </button>
          <button type="button" className="btn btn--primary" onClick={insert}>
            Insert table
          </button>
        </>
      }
    >
      <div className="table-picker">
        <div className="table-grid" role="grid" aria-label="Choose table size">
          {Array.from({ length: MAX_ROWS * MAX_COLS }, (_value, index) => {
            const row = Math.floor(index / MAX_COLS) + 1;
            const col = (index % MAX_COLS) + 1;
            const on = row <= rows && col <= cols;
            return (
              <button
                key={index}
                type="button"
                className={on ? 'is-on' : ''}
                aria-label={`${row} rows by ${col} columns`}
                onMouseEnter={() => {
                  setRows(row);
                  setCols(col);
                }}
                onClick={() => {
                  setRows(row);
                  setCols(col);
                }}
              />
            );
          })}
        </div>
        <div className="table-picker__side">
          <div className="table-picker__count">
            {rows} × {cols}
          </div>
          <div className="table-picker__label">
            {rows * cols} {rows * cols === 1 ? 'cell' : 'cells'}
          </div>
          <div className="form-row">
            <label className="label" htmlFor="table-rows">
              Rows
            </label>
            <input
              id="table-rows"
              className="field"
              type="number"
              min={1}
              max={MAX_ROWS}
              value={rows}
              onChange={(event) => setRows(Math.min(MAX_ROWS, Math.max(1, Number(event.target.value) || 1)))}
            />
          </div>
          <div className="form-row">
            <label className="label" htmlFor="table-cols">
              Columns
            </label>
            <input
              id="table-cols"
              className="field"
              type="number"
              min={1}
              max={MAX_COLS}
              value={cols}
              onChange={(event) => setCols(Math.min(MAX_COLS, Math.max(1, Number(event.target.value) || 1)))}
            />
          </div>
          <label className="check">
            <input type="checkbox" checked={header} onChange={(event) => setHeader(event.target.checked)} />
            Header row
          </label>
          <p className="hint" style={{ marginTop: 10 }}>
            Select the table later to add rows, columns, merges or a repeating header.
          </p>
        </div>
      </div>
    </Dialog>
  );
}
