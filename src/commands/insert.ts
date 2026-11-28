import type { Command } from 'prosemirror-state';
import { TextSelection } from 'prosemirror-state';
import { schema } from '../editor/schema';
import { insertHorizontalRule, insertPageBreak } from '../editor/transform';
import { pm, uiCommand } from './helpers';
import type { CommandDef } from './types';

const TAB = 'insert' as const;

const blankPage: Command = (state, dispatch) => {
  if (!dispatch) return true;
  // A break before and after one empty paragraph leaves a truly blank sheet,
  // with the cursor on it, without disturbing the blocks that follow.
  const tr = state.tr.replaceSelectionWith(schema.nodes.page_break.create());
  const at = tr.selection.from;
  tr.insert(at, schema.nodes.paragraph.create());
  tr.insert(at + 1, schema.nodes.page_break.create());
  tr.insert(at + 2, schema.nodes.paragraph.create());
  tr.setSelection(TextSelection.create(tr.doc, at + 2));
  dispatch(tr.scrollIntoView());
  return true;
};

export const insertCommands: CommandDef[] = [
  {
    id: 'insert.pageBreak',
    label: 'Page break',
    tab: TAB,
    group: 'Pages',
    icon: 'file-break',
    shortcut: 'Ctrl+Enter',
    tier: 'P0',
    run: pm(() => insertPageBreak()),
  },
  {
    id: 'insert.blankPage',
    label: 'Blank page',
    tab: TAB,
    group: 'Pages',
    icon: 'file-earmark',
    tier: 'P1',
    run: pm(() => blankPage),
  },
  {
    id: 'insert.horizontalRule',
    label: 'Horizontal line',
    tab: TAB,
    group: 'Text',
    icon: 'dash-lg',
    tier: 'P1',
    run: pm(() => insertHorizontalRule()),
  },
  uiCommand('insert.table', 'Table', { tab: TAB, group: 'Tables', icon: 'table', tier: 'P0' }, (ui) => ui.openDialog('insert-table')),
  uiCommand('insert.image', 'Picture', { tab: TAB, group: 'Illustrations', icon: 'image', tier: 'P0' }, (ui) => ui.openDialog('insert-image')),
  uiCommand('insert.link', 'Link', { tab: TAB, group: 'Links', icon: 'link-45deg', shortcut: 'Ctrl+K', tier: 'P0' }, (ui) => ui.openDialog('link')),
  uiCommand('insert.comment', 'Comment', { tab: TAB, group: 'Comments', icon: 'chat-left-text', tier: 'P0' }, (ui) => ui.openDialog('new-comment')),
  uiCommand(
    'insert.dateTime',
    'Date and time',
    { tab: TAB, group: 'Text', icon: 'calendar-event', tier: 'P1' },
    (ui) => ui.openDialog('date-time'),
  ),
  uiCommand('insert.symbols', 'Symbol', { tab: TAB, group: 'Text', icon: 'symmetry-vertical', tier: 'P0' }, (ui) => ui.openDialog('symbols')),
  uiCommand(
    'insert.endnote',
    'Endnote',
    { tab: TAB, group: 'Text', icon: 'asterisk', tier: 'P1', hint: 'Add a numbered note at the end of the document' },
    (ui) => ui.openDialog('endnotes', { create: true }),
  ),
  uiCommand('layout.headerFooter', 'Header and footer', { tab: 'layout', group: 'Header & Footer', icon: 'layout-text-window', tier: 'P0' }, (ui) =>
    ui.openDialog('header-footer'),
  ),
  uiCommand(
    'insert.pageNumbers',
    'Page numbers',
    {
      tab: TAB,
      group: 'Header & Footer',
      icon: '123',
      tier: 'P0',
      kind: 'toggle',
      isActive: (_state, ui) => ui.meta.pageNumbers,
    },
    (ui) => ui.updateMeta({ pageNumbers: !ui.getMeta().pageNumbers }),
  ),
  uiCommand(
    'layout.differentFirstPage',
    'Different first page',
    {
      tab: 'layout',
      group: 'Header & Footer',
      icon: 'file-earmark-text',
      tier: 'P1',
      kind: 'toggle',
      isActive: (_state, ui) => ui.meta.differentFirstPage,
    },
    (ui) => ui.updateMeta({ differentFirstPage: !ui.getMeta().differentFirstPage }),
  ),
];
