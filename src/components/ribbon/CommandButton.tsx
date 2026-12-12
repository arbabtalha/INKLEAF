import { getCommand } from '../../commands';
import { commandAllowedInMode } from '../../commands/access';
import { useApp } from '../AppContext';
import { Icon } from '../ui/Icon';

export interface CommandButtonProps {
  id: string;
  large?: boolean;
  className?: string;
  showLabel?: boolean;
}

export function CommandButton({ id, large, className, showLabel }: CommandButtonProps) {
  const { ui, view, run } = useApp();
  const command = getCommand(id);
  if (!command) return null;

  const state = view?.state;
  const active = command.isActive && state ? command.isActive(state, ui) : false;
  const modeAllowed = commandAllowedInMode(command.id, ui.documentMode, ui.viewMode);
  const enabled = modeAllowed && (command.isEnabled && state ? command.isEnabled(state, ui) : true);
  const tooltip = [command.label, command.shortcut ? `(${command.shortcut})` : null, command.hint, !modeAllowed ? 'Switch to Editing mode to change document content.' : null].filter(Boolean).join(' ');

  return (
    <button
      type="button"
      className={`rbtn${large ? ' rbtn--large' : ''}${active ? ' is-active' : ''}${className ? ` ${className}` : ''}`}
      onClick={() => run(id)}
      disabled={!enabled}
      aria-pressed={command.kind === 'toggle' ? active : undefined}
      aria-label={command.label}
      title={tooltip}
    >
      {command.icon ? <Icon name={command.icon} size={large ? 20 : 16} /> : null}
      {large || showLabel ? <span className="rbtn__label">{command.label}</span> : null}
    </button>
  );
}
