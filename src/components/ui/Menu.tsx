import { useEffect, useRef, type RefObject } from 'react';
import { Icon } from './Icon';
import { Popover } from './Popover';

export interface MenuItem {
  id: string;
  label: string;
  icon?: string;
  shortcut?: string;
  checked?: boolean;
  disabled?: boolean;
  danger?: boolean;
  onSelect: () => void;
}

export interface MenuSeparator {
  id: string;
  separator: true;
}

export type MenuEntry = MenuItem | MenuSeparator;

export interface MenuProps {
  open: boolean;
  onClose: () => void;
  anchor: RefObject<HTMLElement | null>;
  items: MenuEntry[];
  align?: 'start' | 'end';
  width?: number;
  label?: string;
}

export function Menu({ open, onClose, anchor, items, align = 'start', width = 240, label = 'Menu' }: MenuProps) {
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const buttons = [...(listRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)') ?? [])];
    buttons[0]?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => {
      if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const current = document.activeElement as HTMLElement | null;
      const index = buttons.indexOf(current as HTMLButtonElement);
      let next = index;
      if (event.key === 'ArrowDown') next = (index + 1) % buttons.length;
      if (event.key === 'ArrowUp') next = (index - 1 + buttons.length) % buttons.length;
      if (event.key === 'Home') next = 0;
      if (event.key === 'End') next = buttons.length - 1;
      buttons[next]?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <Popover open={open} onClose={onClose} anchor={anchor} align={align} width={width} label={label} className="menu">
      <div ref={listRef} role="menu" aria-label={label}>
        {items.map((item) =>
          'separator' in item ? (
            <div key={item.id} className="menu__sep" role="separator" />
          ) : (
            <button
              key={item.id}
              type="button"
              role="menuitem"
              className={`menu__item${item.checked ? ' is-checked' : ''}${item.danger ? ' is-danger' : ''}`}
              disabled={item.disabled}
              onClick={() => {
                onClose();
                item.onSelect();
              }}
            >
              <span className="menu__icon">{item.checked ? <Icon name="check-lg" size={13} /> : item.icon ? <Icon name={item.icon} size={13} /> : null}</span>
              <span className="menu__label">{item.label}</span>
              {item.shortcut ? <kbd>{item.shortcut}</kbd> : null}
            </button>
          ),
        )}
      </div>
    </Popover>
  );
}
