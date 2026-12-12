import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { COMMANDS } from '../../commands';
import { commandAllowedInMode } from '../../commands/access';
import { useApp } from '../AppContext';
import { Icon } from '../ui/Icon';

const TAB_LABEL: Record<string, string> = {
  home: 'Home',
  insert: 'Insert',
  layout: 'Layout',
  references: 'References',
  review: 'Review',
  view: 'View',
  table: 'Table',
  help: 'Help',
};

const TIER_ORDER: Record<string, number> = { P0: 0, P1: 1, P2: 2 };

export function PaletteDialog() {
  const { ui, view, api, run } = useApp();
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);

  const results = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const matches = needle
      ? COMMANDS.filter((command) =>
          [command.label, command.id, command.group, TAB_LABEL[command.tab] ?? '']
            .join(' ')
            .toLowerCase()
            .includes(needle),
        )
      : [...COMMANDS].sort((a, b) => (TIER_ORDER[a.tier] ?? 3) - (TIER_ORDER[b.tier] ?? 3));
    return matches.slice(0, 60);
  }, [query]);

  useEffect(() => {
    input.current?.focus();
  }, []);

  useEffect(() => {
    setIndex(0);
  }, [query]);

  useEffect(() => {
    list.current?.querySelector<HTMLElement>(`[data-index="${index}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [index]);

  const state = view?.state;
  const activate = (commandIndex: number) => {
    const command = results[commandIndex];
    if (!command) return;
    if (!commandAllowedInMode(command.id, ui.documentMode, ui.viewMode)) {
      api.notify('Switch to Editing mode to change document content.', 'neutral');
      return;
    }
    if (command.isEnabled && state && !command.isEnabled(state, ui)) {
      api.notify(`${command.label} is not available here.`, 'neutral');
      return;
    }
    api.closeDialog();
    run(command.id);
  };

  const close = () => api.closeDialog();

  return createPortal(
    <div className="dialog-backdrop" onMouseDown={(event) => event.target === event.currentTarget && close()}>
      <div className="dialog" style={{ width: 620 }} role="dialog" aria-modal="true" aria-label="Command search">
        <div className="palette">
          <div className="palette__search">
            <Icon name="search" size={17} />
            <input
              ref={input}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search every command by name"
              aria-label="Search commands"
              onKeyDown={(event) => {
                if (event.key === 'ArrowDown') {
                  event.preventDefault();
                  setIndex((value) => Math.min(results.length - 1, value + 1));
                }
                if (event.key === 'ArrowUp') {
                  event.preventDefault();
                  setIndex((value) => Math.max(0, value - 1));
                }
                if (event.key === 'Enter') {
                  event.preventDefault();
                  activate(index);
                }
                if (event.key === 'Escape') {
                  event.preventDefault();
                  close();
                }
              }}
            />
            <kbd>{results.length}</kbd>
          </div>
          <div className="palette__list" ref={list} role="listbox" aria-label="Commands">
            {results.length === 0 ? (
              <div className="palette__empty">No command matches “{query}”.</div>
            ) : (
              results.map((command, itemIndex) => {
                const enabled = commandAllowedInMode(command.id, ui.documentMode, ui.viewMode) && (!command.isEnabled || !state || command.isEnabled(state, ui));
                return (
                  <button
                    type="button"
                    key={command.id}
                    data-index={itemIndex}
                    role="option"
                    aria-selected={itemIndex === index}
                    className={`palette__item${itemIndex === index ? ' is-active' : ''}`}
                    onMouseEnter={() => setIndex(itemIndex)}
                    onClick={() => activate(itemIndex)}
                    disabled={!enabled}
                    title={enabled ? command.label : `${command.label} — not available in this context`}
                  >
                    {command.icon ? <Icon name={command.icon} size={14} /> : <span style={{ width: 14 }} />}
                    <span className="palette__label">{command.label}</span>
                    <span className="palette__meta">
                      {TAB_LABEL[command.tab] ?? command.tab}
                      {command.shortcut ? ` · ${command.shortcut}` : ''}
                    </span>
                  </button>
                );
              })
            )}
          </div>
          <div className="palette__foot">
            <span>↑ ↓ to move</span>
            <span>Enter to run</span>
            <span>Esc to close</span>
            <span style={{ marginLeft: 'auto' }}>{COMMANDS.length} commands</span>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
