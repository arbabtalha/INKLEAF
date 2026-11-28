import type { CommandDef } from './types';
import { uiCommand } from './helpers';

const TAB = 'help' as const;

export const helpCommands: CommandDef[] = [
  uiCommand('help.commands', 'Search commands', { tab: TAB, group: 'Help', icon: 'search', shortcut: 'Ctrl+/', tier: 'P1' }, (ui) =>
    ui.openDialog('command-palette'),
  ),
  uiCommand('help.shortcuts', 'Keyboard shortcuts', { tab: TAB, group: 'Help', icon: 'question-circle', tier: 'P1' }, (ui) =>
    ui.openDialog('shortcuts'),
  ),
  uiCommand('help.about', 'About INKLEAF', { tab: TAB, group: 'Help', icon: 'info-circle', tier: 'P0' }, (ui) =>
    ui.openDialog('about'),
  ),
];
