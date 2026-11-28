import { useMemo } from 'react';
import { Dialog } from '../ui/Dialog';
import { useApp } from '../AppContext';
import { COMMANDS } from '../../commands';

const TAB_LABEL: Record<string, string> = {
  home: 'Home and editing',
  insert: 'Insert',
  layout: 'Layout',
  references: 'References',
  review: 'Review',
  view: 'View',
  table: 'Table',
  help: 'Help',
};

export function ShortcutsDialog() {
  const { api } = useApp();
  const groups = useMemo(() => {
    const withKeys = COMMANDS.filter((command) => command.shortcut);
    const map = new Map<string, typeof withKeys>();
    for (const command of withKeys) {
      const list = map.get(command.tab) ?? [];
      list.push(command);
      map.set(command.tab, list);
    }
    return [...map.entries()];
  }, []);

  return (
    <Dialog
      title="Keyboard shortcuts"
      description="Every shortcut below runs the same command as its ribbon button. Add Ctrl or Cmd — INKLEAF accepts either."
      onClose={api.closeDialog}
      width={700}
      footer={
        <button type="button" className="btn btn--primary" onClick={api.closeDialog}>
          Done
        </button>
      }
    >
      <div className="shortcut-grid">
        {groups.map(([tab, commands]) => (
          <div key={tab}>
            <div className="shortcut-section">{TAB_LABEL[tab] ?? tab}</div>
            {commands.map((command) => (
              <div className="shortcut-row" key={command.id}>
                <span>{command.label}</span>
                <kbd>{command.shortcut}</kbd>
              </div>
            ))}
          </div>
        ))}
      </div>
    </Dialog>
  );
}
