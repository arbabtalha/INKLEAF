import type { EditorState } from 'prosemirror-state';
import type { Command } from 'prosemirror-state';
import {
  addColumnAfter,
  addColumnBefore,
  addRowAfter,
  addRowBefore,
  deleteColumn,
  deleteRow,
  deleteTable,
  mergeCells,
  splitCell,
  toggleHeaderRow,
} from 'prosemirror-tables';
import type { CommandDef } from './types';
import { pm, uiCommand } from './helpers';
import { isInTable } from '../editor/transform';

const TAB = 'table' as const;

function can(state: EditorState, command: Command): boolean {
  try {
    return command(state, undefined);
  } catch {
    return false;
  }
}

const inTableEnabled = (state: EditorState) => isInTable(state);

export const tableCommands: CommandDef[] = [
  {
    id: 'table.rowAbove',
    label: 'Insert row above',
    tab: TAB,
    group: 'Rows & columns',
    icon: 'arrow-up',
    tier: 'P0',
    isEnabled: inTableEnabled,
    run: pm(() => addRowBefore),
  },
  {
    id: 'table.rowBelow',
    label: 'Insert row below',
    tab: TAB,
    group: 'Rows & columns',
    icon: 'arrow-down',
    tier: 'P0',
    isEnabled: inTableEnabled,
    run: pm(() => addRowAfter),
  },
  {
    id: 'table.columnLeft',
    label: 'Insert column left',
    tab: TAB,
    group: 'Rows & columns',
    icon: 'arrow-left',
    tier: 'P0',
    isEnabled: inTableEnabled,
    run: pm(() => addColumnBefore),
  },
  {
    id: 'table.columnRight',
    label: 'Insert column right',
    tab: TAB,
    group: 'Rows & columns',
    icon: 'arrow-right',
    tier: 'P0',
    isEnabled: inTableEnabled,
    run: pm(() => addColumnAfter),
  },
  {
    id: 'table.deleteRow',
    label: 'Delete row',
    tab: TAB,
    group: 'Rows & columns',
    icon: 'trash3',
    tier: 'P0',
    isEnabled: inTableEnabled,
    run: pm(() => deleteRow),
  },
  {
    id: 'table.deleteColumn',
    label: 'Delete column',
    tab: TAB,
    group: 'Rows & columns',
    icon: 'trash3',
    tier: 'P0',
    isEnabled: inTableEnabled,
    run: pm(() => deleteColumn),
  },
  {
    id: 'table.merge',
    label: 'Merge cells',
    tab: TAB,
    group: 'Merge',
    icon: 'bounding-box',
    tier: 'P1',
    isEnabled: (state) => inTableEnabled(state) && can(state, mergeCells),
    run: pm(() => mergeCells),
  },
  {
    id: 'table.split',
    label: 'Split cell',
    tab: TAB,
    group: 'Merge',
    icon: 'grid-3x3',
    tier: 'P1',
    isEnabled: (state) => inTableEnabled(state) && can(state, splitCell),
    run: pm(() => splitCell),
  },
  {
    id: 'table.headerRow',
    label: 'Header row',
    tab: TAB,
    group: 'Merge',
    icon: 'card-heading',
    tier: 'P1',
    isEnabled: inTableEnabled,
    run: pm(() => toggleHeaderRow),
  },
  {
    id: 'table.delete',
    label: 'Delete table',
    tab: TAB,
    group: 'Table',
    icon: 'table',
    tier: 'P0',
    isEnabled: inTableEnabled,
    run: pm(() => deleteTable),
  },
  uiCommand('table.sheet', 'Sheet editor', { tab: TAB, group: 'Table', icon: 'grid-3x3', tier: 'P1' }, (ui) => ui.openDialog('sheet')),
  uiCommand('table.style', 'Table styles', { tab: TAB, group: 'Table', icon: 'paint-bucket', tier: 'P1' }, (ui) => ui.openDialog('edupdf-design', { tool: 'table-styles' })),
  uiCommand(
    'table.insert',
    'Insert table',
    { tab: TAB, group: 'Table', icon: 'table', tier: 'P0' },
    (ui) => ui.openDialog('insert-table'),
  ),
];
