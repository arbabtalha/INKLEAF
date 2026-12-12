import { useRef, useState } from 'react';
import { Icon } from './Icon';
import { Popover } from './Popover';

const SWATCHES = [
  '#14201F',
  '#4E5D5B',
  '#7C8D8A',
  '#0B6B63',
  '#2F5D9E',
  '#8B3A62',
  '#B3261E',
  '#A8631B',
  '#1E6B47',
  '#6B4FA0',
  '#F2B632',
  '#FFF1CC',
  '#DCEFEC',
  '#E0E9F6',
  '#F3E3EC',
  '#FFFFFF',
];

const HIGHLIGHTS = ['#FFF1CC', '#DCEFEC', '#E0E9F6', '#F3E3EC', '#FFE3D6', '#E7F5D9', '#FDE2E1', '#EDE7F6'];

export interface ColorControlProps {
  label: string;
  icon: string;
  value: string | null;
  onChange: (color: string | null) => void;
  type?: 'text' | 'highlight' | 'shading' | 'page';
  allowNone?: boolean;
  noneLabel?: string;
  shortcut?: string;
  disabled?: boolean;
}

export function ColorControl({ label, icon, value, onChange, type = 'text', allowNone = true, noneLabel = 'Automatic', shortcut, disabled = false }: ColorControlProps) {
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLButtonElement>(null);
  const colors = type === 'highlight' ? HIGHLIGHTS : SWATCHES;
  const shown = value ?? (type === 'highlight' ? '#FFF1CC' : null);

  const choose = (color: string | null) => {
    if (disabled) return;
    onChange(color);
    setOpen(false);
  };

  return (
    <>
      <button
        ref={anchor}
        type="button"
        className="rbtn rbtn--color"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={label}
        disabled={disabled}
        title={shortcut ? `${label} (${shortcut})` : label}
      >
        <span className="rbtn__color-icon">
          <Icon name={icon} size={16} />
          <span className="rbtn__color-bar" style={shown ? { background: shown } : undefined} />
        </span>
        <Icon name="chevron-down" size={8} className="rbtn__caret" />
      </button>
      <Popover open={open} onClose={() => setOpen(false)} anchor={anchor} width={248} label={label}>
        <div className="color-pop">
          <div className="color-pop__head">{label}</div>
          <div className="color-pop__grid" role="group" aria-label={`${label} swatches`}>
            {colors.map((color) => (
              <button
                key={color}
                type="button"
                className={`color-swatch${value?.toLowerCase() === color.toLowerCase() ? ' is-selected' : ''}`}
                style={{ background: color }}
                onClick={() => choose(color)}
                disabled={disabled}
                aria-label={`Apply ${color}`}
                title={color}
              />
            ))}
          </div>
          <div className="color-pop__custom">
            <label className="color-pop__custom-label">
              <span>Custom</span>
              <input
                type="color"
                value={shown ?? '#14201F'}
                onChange={(event) => { if (!disabled) onChange(event.target.value); }}
                disabled={disabled}
                aria-label={`${label}: custom colour`}
              />
            </label>
            {allowNone ? (
              <button type="button" className="btn btn--sm" onClick={() => choose(null)}>
                {noneLabel}
              </button>
            ) : null}
          </div>
        </div>
      </Popover>
    </>
  );
}
