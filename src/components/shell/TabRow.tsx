import { Fragment, useLayoutEffect, useRef, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { SIMPLE_RIBBON, TABS } from '../../commands/ribbon';
import type { TabId } from '../../app/types';
import { useApp } from '../AppContext';
import { Icon } from '../ui/Icon';
import { CommandButton } from '../ribbon/CommandButton';
import { RibbonControl } from '../ribbon/RibbonControls';

export function TabRow({ activeTab, onSelect, onFile }: { activeTab: TabId; onSelect: (tab: TabId) => void; onFile: () => void }) {
  const { ui, run } = useApp();
  const tabsRef = useRef<HTMLElement>(null);
  const indicatorRef = useRef<HTMLSpanElement>(null);

  const moveTabFocus = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    const key = event.key;
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(key)) return;
    const buttons = [...(tabsRef.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]') ?? [])];
    if (!buttons.length) return;
    const current = buttons.indexOf(event.currentTarget);
    const nextIndex = key === 'Home'
      ? 0
      : key === 'End'
        ? buttons.length - 1
        : (current + (key === 'ArrowRight' ? 1 : -1) + buttons.length) % buttons.length;
    event.preventDefault();
    const next = buttons[nextIndex];
    next.focus();
    const nextId = next.dataset.tabId;
    if (nextId && nextId !== activeTab) onSelect(nextId as TabId);
  };

  useLayoutEffect(() => {
    const syncIndicator = () => {
      const nav = tabsRef.current;
      const indicator = indicatorRef.current;
      const selected = nav?.querySelector<HTMLButtonElement>('[role="tab"][aria-selected="true"]');
      if (!nav || !indicator || !selected) {
        if (indicator) indicator.style.opacity = '0';
        return;
      }
      const navRect = nav.getBoundingClientRect();
      const tabRect = selected.getBoundingClientRect();
      indicator.style.width = `${tabRect.width}px`;
      indicator.style.transform = `translateX(${tabRect.left - navRect.left + nav.scrollLeft}px)`;
      indicator.style.opacity = '1';
    };
    syncIndicator();
    window.addEventListener('resize', syncIndicator);
    tabsRef.current?.addEventListener('scroll', syncIndicator, { passive: true });
    const observer = typeof ResizeObserver === 'undefined' || !tabsRef.current ? null : new ResizeObserver(syncIndicator);
    if (tabsRef.current) {
      observer?.observe(tabsRef.current);
      const selected = tabsRef.current.querySelector<HTMLButtonElement>('[role="tab"][aria-selected="true"]');
      if (selected) observer?.observe(selected);
    }
    return () => {
      window.removeEventListener('resize', syncIndicator);
      tabsRef.current?.removeEventListener('scroll', syncIndicator);
      observer?.disconnect();
    };
  }, [activeTab, ui.fileOpen, ui.inTable]);

  return (
    <div className="tabrow">
      <button type="button" className="file-tab" onClick={onFile} aria-expanded={ui.fileOpen} aria-haspopup="dialog">
        File
      </button>
      <nav className="tabs" role="tablist" aria-label="Ribbon tabs" ref={tabsRef}>
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            className="tab"
            data-tab-id={tab.id}
            tabIndex={activeTab === tab.id ? 0 : -1}
            aria-selected={activeTab === tab.id && !ui.fileOpen}
            onKeyDown={moveTabFocus}
            onClick={() => onSelect(tab.id)}
          >
            {tab.label}
          </button>
        ))}
        {ui.inTable ? (
          <button
            type="button"
            role="tab"
            className="tab tab--contextual"
            data-tab-id="table"
            tabIndex={activeTab === 'table' ? 0 : -1}
            aria-selected={activeTab === 'table'}
            onKeyDown={moveTabFocus}
            onClick={() => onSelect('table')}
            title="Table tools appear while the cursor is in a table"
          >
            Table
          </button>
        ) : null}
        <span className="tabs__indicator" ref={indicatorRef} aria-hidden="true" />
      </nav>
      <div className="tabrow__end">
        <div className="segmented" role="group" aria-label="Ribbon density">
          <button type="button" aria-pressed={ui.ribbonMode === 'classic'} onClick={() => run('view.ribbonClassic')}>
            Classic
          </button>
          <button type="button" aria-pressed={ui.ribbonMode === 'simple'} onClick={() => run('view.ribbonSimple')}>
            Simple
          </button>
        </div>
        <button type="button" className="icon-btn icon-btn--sm" onClick={() => run('help.commands')} title="Search commands (Ctrl+/)" aria-label="Search commands">
          <Icon name="search" size={14} />
        </button>
      </div>
    </div>
  );
}

export function SimpleBar({ onFile }: { onFile: () => void }) {
  const { run } = useApp();
  const separatorAfter = new Set(['edit.redo', 'format.underline', 'para.numbering', 'insert.comment']);
  return (
    <>
      <div className="tabrow">
        <button type="button" className="file-tab" onClick={onFile} aria-haspopup="dialog">
          File
        </button>
        <span className="tabrow__simple-label">Simple ribbon</span>
        <div className="tabrow__end">
          <button type="button" className="btn btn--sm btn--outline" onClick={() => run('view.ribbonClassic')}>
            <Icon name="layout-text-window" size={13} /> Show every command
          </button>
        </div>
      </div>
      <div className="ribbon ribbon--simple">
        <div className="ribbon__inner">
          <CommandButton id="edit.undo" />
          <CommandButton id="edit.redo" />
          <span className="ribbon-simple-sep" />
          <RibbonControl id="font-family" />
          <RibbonControl id="font-size" />
          <span className="ribbon-simple-sep" />
          {SIMPLE_RIBBON.filter((id) => id !== 'edit.undo' && id !== 'edit.redo').map((id) => (
            <Fragment key={id}>
              <CommandButton id={id} />
              {separatorAfter.has(id) ? <span className="ribbon-simple-sep" /> : null}
            </Fragment>
          ))}
        </div>
      </div>
    </>
  );
}
