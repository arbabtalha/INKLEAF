import type { CommandDef } from './types';
import { uiCommand } from './helpers';

const TAB = 'home' as const;

export const fileCommands: CommandDef[] = [
  uiCommand('file.new', 'New document', { tab: TAB, group: 'File', icon: 'file-earmark-plus', shortcut: 'Ctrl+N', tier: 'P0' }, (ui) =>
    ui.newDocument(),
  ),
  uiCommand('file.templates', 'New from template', { tab: TAB, group: 'File', icon: 'files', tier: 'P1', hint: 'Browse 100 templates by topic, keyword, category, or first letter' }, (ui) =>
    ui.openDialog('templates'),
  ),
  uiCommand('file.open', 'Open', { tab: TAB, group: 'File', icon: 'folder2-open', shortcut: 'Ctrl+O', tier: 'P0' }, (ui) => ui.openPicker()),
  uiCommand('file.recent', 'Recent documents', { tab: TAB, group: 'File', icon: 'clock-history', tier: 'P0' }, (ui) =>
    ui.openDialog('recent'),
  ),
  uiCommand('file.save', 'Save', { tab: TAB, group: 'File', icon: 'floppy', shortcut: 'Ctrl+S', tier: 'P0' }, (ui) => ui.save()),
  uiCommand('file.saveCopy', 'Save a copy', { tab: TAB, group: 'File', icon: 'floppy2', tier: 'P0' }, (ui) => ui.saveCopy()),
  uiCommand('file.rename', 'Rename', { tab: TAB, group: 'File', icon: 'pencil', tier: 'P0' }, (ui) => ui.openDialog('rename')),
  uiCommand('file.properties', 'Document properties', { tab: TAB, group: 'Info', icon: 'info-circle', tier: 'P1' }, (ui) =>
    ui.openDialog('properties'),
  ),
  uiCommand('file.versions', 'Version history', { tab: TAB, group: 'Info', icon: 'clock-history', tier: 'P1' }, (ui) =>
    ui.setPane('history'),
  ),
  uiCommand('file.exportDocx', 'Export .docx', { tab: TAB, group: 'Export', icon: 'file-earmark-word', tier: 'P0' }, (ui) =>
    ui.exportAs('docx'),
  ),
  uiCommand('file.exportPdf', 'Export PDF', { tab: TAB, group: 'Export', icon: 'file-earmark-pdf', tier: 'P0' }, (ui) =>
    ui.exportAs('pdf'),
  ),
  uiCommand('file.exportHtml', 'Export HTML', { tab: TAB, group: 'Export', icon: 'filetype-html', tier: 'P2' }, (ui) =>
    ui.exportAs('html'),
  ),
  uiCommand('file.exportInkleaf', 'Export .inkleaf file', { tab: TAB, group: 'Export', icon: 'file-earmark-arrow-down', tier: 'P1', hint: 'Native format: reopens with styles, comments and page setup intact' }, (ui) =>
    ui.exportAs('inkleaf'),
  ),
  uiCommand('file.exportTxt', 'Export plain text', { tab: TAB, group: 'Export', icon: 'filetype-txt', tier: 'P2' }, (ui) =>
    ui.exportAs('txt'),
  ),
  uiCommand('file.exportMarkdown', 'Export Markdown', { tab: TAB, group: 'Export', icon: 'filetype-md', tier: 'P2' }, (ui) =>
    ui.exportAs('markdown'),
  ),
  uiCommand('file.print', 'Print', { tab: TAB, group: 'Print', icon: 'printer', shortcut: 'Ctrl+P', tier: 'P0' }, (ui) =>
    ui.printDocument(),
  ),
];
