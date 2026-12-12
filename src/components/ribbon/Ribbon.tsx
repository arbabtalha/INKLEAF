import { TABLE_TAB, TABS, type RibbonTab } from '../../commands/ribbon';
import type { TabId } from '../../app/types';
import { CommandButton } from './CommandButton';
import { RibbonControl } from './RibbonControls';

function Group({ tab }: { tab: RibbonTab }) {
  return (
    <>
      {tab.groups.map((group) => (
        <section className="ribbon-group" key={group.id} aria-label={group.label}>
          <div className="ribbon-group__rows">
            {group.rows.map((row, rowIndex) => (
              <div className="ribbon-row" key={`${group.id}-${rowIndex}`}>
                {row.map((item, itemIndex) =>
                  item.kind === 'command' ? (
                    <CommandButton key={`${item.id}-${itemIndex}`} id={item.id} large={item.size === 'large'} />
                  ) : (
                    <RibbonControl key={`${item.id}-${itemIndex}`} id={item.id} />
                  ),
                )}
              </div>
            ))}
          </div>
          <div className="ribbon-group__label">{group.label}</div>
        </section>
      ))}
    </>
  );
}

export function Ribbon({ activeTab }: { activeTab: TabId }) {
  const tab = activeTab === 'table' ? TABLE_TAB : (TABS.find((candidate) => candidate.id === activeTab) ?? TABS[0]);
  return (
    <div className="ribbon" key={tab.id} role="tabpanel" aria-label={`${tab.label} commands`}>
      <div className="ribbon__inner">
        <Group tab={tab} />
      </div>
    </div>
  );
}
