import type { CommandDef } from './types';
import { uiCommand } from './helpers';
import { installAsApp } from '../lib/pwa';

const TAB = 'view' as const;

const zoom = (direction: 1 | -1) => (ui: import('../app/types').AppApi) => {
  const current = Math.round(ui.getUi().zoom * 10) / 10;
  ui.setZoom(Math.min(3, Math.max(0.4, Math.round((current + direction * 0.1) * 10) / 10)));
};

export const viewCommands: CommandDef[] = [
  uiCommand('view.splitScreen', 'Split screen', { tab: TAB, group: 'Views', icon: 'layout-split', tier: 'P1', kind: 'toggle', isActive: (_s, ui) => ui.splitScreen }, (ui) => ui.setSplitScreen(!ui.getUi().splitScreen)),
  uiCommand('view.repeatedWords', 'Highlight repeated words', { tab: TAB, group: 'Show', icon: 'search-heart', tier: 'P2', kind: 'toggle', isActive: (_s, ui) => ui.repeatedWords }, (ui) => ui.setRepeatedWords(!ui.getUi().repeatedWords)),
  uiCommand('view.printPreview', 'Print preview simulator', { tab: TAB, group: 'Views', icon: 'eye', tier: 'P1' }, (ui) => ui.openDialog('print-preview')),
  uiCommand('view.palette', 'Document colour palette', { tab: TAB, group: 'Appearance', icon: 'palette', tier: 'P2' }, (ui) => ui.openDialog('palette')),
  { id: 'view.installApp', label: 'Install as app', tab: TAB, group: 'Appearance', icon: 'download', tier: 'P2', run: async ({ ui }) => { const result = await installAsApp(); ui.notify(result.message, result.ok ? 'success' : result.message.includes('registered') ? 'info' : 'error'); } },
  uiCommand(
    'view.printLayout',
    'Print layout',
    { tab: TAB, group: 'Views', icon: 'file-earmark-text', tier: 'P0', kind: 'toggle', isActive: (_s, ui) => ui.viewMode === 'print' },
    (ui) => ui.setViewMode('print'),
  ),
  uiCommand(
    'view.webLayout',
    'Web layout',
    { tab: TAB, group: 'Views', icon: 'globe', tier: 'P2', kind: 'toggle', isActive: (_s, ui) => ui.viewMode === 'web' },
    (ui) => ui.setViewMode('web'),
  ),
  uiCommand(
    'view.readMode',
    'Read mode',
    { tab: TAB, group: 'Views', icon: 'book', tier: 'P1', kind: 'toggle', isActive: (_s, ui) => ui.viewMode === 'read' },
    (ui) => ui.setViewMode('read'),
  ),
  uiCommand(
    'view.focusMode',
    'Focus mode',
    { tab: TAB, group: 'Views', icon: 'bullseye', tier: 'P1', kind: 'toggle', isActive: (_s, ui) => ui.focusMode },
    (ui) => ui.toggleFocusMode(),
  ),
  uiCommand(
    'view.outlinePane',
    'Navigation pane',
    { tab: TAB, group: 'Show', icon: 'layout-sidebar', tier: 'P0', kind: 'toggle', isActive: (_s, ui) => ui.pane === 'outline' },
    (ui) => ui.togglePane('outline'),
  ),
  uiCommand(
    'view.rulerToggle',
    'Ruler',
    { tab: TAB, group: 'Show', icon: 'rulers', tier: 'P1', kind: 'toggle', isActive: (_s, ui) => ui.ruler },
    (ui) => ui.toggleRuler(),
  ),
  uiCommand(
    'view.stylesPane',
    'Styles pane',
    { tab: TAB, group: 'Show', icon: 'layout-text-sidebar', tier: 'P1', kind: 'toggle', isActive: (_s, ui) => ui.pane === 'styles' },
    (ui) => ui.togglePane('styles'),
  ),
  uiCommand(
    'view.accessibilityPane',
    'Accessibility review',
    { tab: TAB, group: 'Show', icon: 'universal-access', tier: 'P1', kind: 'toggle', isActive: (_s, ui) => ui.pane === 'accessibility' },
    (ui) => ui.togglePane('accessibility'),
  ),
  uiCommand('view.zoomIn', 'Zoom in', { tab: TAB, group: 'Zoom', icon: 'zoom-in', shortcut: 'Ctrl++', tier: 'P0' }, zoom(1)),
  uiCommand('view.zoomOut', 'Zoom out', { tab: TAB, group: 'Zoom', icon: 'zoom-out', shortcut: 'Ctrl+−', tier: 'P0' }, zoom(-1)),
  uiCommand('view.zoom100', 'Zoom 100%', { tab: TAB, group: 'Zoom', icon: 'fullscreen', tier: 'P0' }, (ui) => ui.setZoom(1)),
  uiCommand('view.fitWidth', 'Page width', { tab: TAB, group: 'Zoom', icon: 'arrows-collapse', tier: 'P1' }, (ui) => ui.setZoom('fit')),
  uiCommand(
    'view.dark',
    'Dark theme',
    { tab: TAB, group: 'Appearance', icon: 'moon', tier: 'P0', kind: 'toggle', isActive: (_s, ui) => ui.theme === 'dark' },
    (ui) => ui.setTheme(ui.getUi().theme === 'dark' ? 'light' : 'dark'),
  ),
  uiCommand(
    'view.ribbonClassic',
    'Classic ribbon',
    { tab: TAB, group: 'Appearance', icon: 'layout-text-window', tier: 'P1', kind: 'toggle', paletteOnly: true, isActive: (_s, ui) => ui.ribbonMode === 'classic' },
    (ui) => ui.setRibbonMode('classic'),
  ),
  uiCommand(
    'view.ribbonSimple',
    'Simple ribbon',
    { tab: TAB, group: 'Appearance', icon: 'layout-text-window-reverse', tier: 'P1', kind: 'toggle', paletteOnly: true, isActive: (_s, ui) => ui.ribbonMode === 'simple' },
    (ui) => ui.setRibbonMode('simple'),
  ),
  uiCommand('view.history', 'Version history', { tab: TAB, group: 'Show', icon: 'clock-history', tier: 'P1' }, (ui) => ui.togglePane('history')),
  uiCommand('view.fullscreen', 'Full screen', { tab: TAB, group: 'Zoom', icon: 'fullscreen', tier: 'P2' }, (ui) => ui.toggleFullscreen()),
];
