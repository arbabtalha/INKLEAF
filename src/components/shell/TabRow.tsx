import { Fragment } from 'react';
import { SIMPLE_RIBBON, TABS } from '../../commands/ribbon';
import type { TabId } from '../../app/types';
import { useApp } from '../AppContext';
import { Icon } from '../ui/Icon';
import { CommandButton } from '../ribbon/CommandButton';
import { RibbonControl } from '../ribbon/RibbonControls';

export function TabRow({ activeTab, onSelect, onFile }: { activeTab: TabId; onSelect: (tab: TabId) => void; onFile: () => void }) {
  const { ui, run } = useApp();
  return (
    <div className="tabrow">
      <button type="button" className="file-tab" onClick={onFile} aria-expanded={ui.fileOpen} aria-haspopup="dialog">
        File
      </button>
      <nav className="tabs" role="tablist" aria-label="Ribbon tabs">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            className="tab"
            aria-selected={activeTab === tab.id && !ui.fileOpen}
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
            aria-selected={activeTab === 'table'}
            onClick={() => onSelect('table')}
            title="Table tools appear while the cursor is in a table"
          >
            Table
          </button>
        ) : null}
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
