import { useState } from 'react';
import { Dialog } from '../ui/Dialog';
import { useApp } from '../AppContext';

export function DateTimeDialog() {
  const { api } = useApp();
  const now = new Date();
  const options: { id: string; label: string; text: string }[] = [
    { id: 'long', label: 'Long date', text: now.toLocaleDateString(undefined, { dateStyle: 'long' }) },
    { id: 'medium', label: 'Medium date', text: now.toLocaleDateString(undefined, { dateStyle: 'medium' }) },
    { id: 'numeric', label: 'Numeric date', text: now.toLocaleDateString() },
    { id: 'iso', label: 'ISO date', text: now.toISOString().slice(0, 10) },
    { id: 'time', label: 'Time', text: now.toLocaleTimeString(undefined, { timeStyle: 'short' }) },
    { id: 'both', label: 'Date and time', text: now.toLocaleString(undefined, { dateStyle: 'long', timeStyle: 'short' }) },
  ];
  const [selected, setSelected] = useState('long');

  return (
    <Dialog
      title="Date and time"
      description="Inserted as ordinary text. It does not update later, so it records the moment you wrote it."
      onClose={api.closeDialog}
      width={520}
      footer={
        <>
          <button type="button" className="btn btn--ghost" onClick={api.closeDialog}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => {
              const chosen = options.find((option) => option.id === selected) ?? options[0];
              api.closeDialog();
              api.insertDateTime(chosen.text);
            }}
          >
            Insert
          </button>
        </>
      }
    >
      <div className="format-list">
        {options.map((option) => (
          <button
            type="button"
            key={option.id}
            className={`format-option${selected === option.id ? ' is-selected' : ''}`}
            onClick={() => setSelected(option.id)}
            onDoubleClick={() => {
              api.closeDialog();
              api.insertDateTime(option.text);
            }}
            aria-pressed={selected === option.id}
          >
            <span>{option.label}</span>
            <span className="format-option__sample">{option.text}</span>
          </button>
        ))}
      </div>
    </Dialog>
  );
}
