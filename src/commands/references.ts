import type { CommandDef } from './types';
import { uiCommand } from './helpers';

const TAB = 'references' as const;

export const referenceCommands: CommandDef[] = [
  uiCommand(
    'references.toc',
    'Table of contents',
    { tab: TAB, group: 'Table of contents', icon: 'list-columns-reverse', tier: 'P1', hint: 'Build a linked contents list from the headings' },
    (ui) => ui.insertTableOfContents(),
  ),
  uiCommand(
    'references.updateToc',
    'Update table',
    {
      tab: TAB,
      group: 'Table of contents',
      icon: 'arrow-repeat',
      tier: 'P1',
      isEnabled: (_state, ui) => ui.tocExists,
    },
    (ui) => ui.updateTableOfContents(),
  ),
  uiCommand(
    'references.endnote',
    'Insert endnote',
    { tab: TAB, group: 'Notes', icon: 'asterisk', tier: 'P1' },
    (ui) => ui.openDialog('endnotes', { create: true }),
  ),
  uiCommand(
    'references.notesPane',
    'Show notes',
    { tab: TAB, group: 'Notes', icon: 'journal-text', tier: 'P1' },
    (ui) => ui.openDialog('endnotes'),
  ),
];
