import type { CommandDef } from './types';
import { uiCommand } from './helpers';
import { MARGIN_PRESETS, PAGE_SIZES, type Margins, type PageSizeId } from '../editor/geometry';
import {
  toggleHeadingGlow,
  togglePageBorder,
  toggleMarginGuide,
} from '../editor/designTools';
import { toggleDropCap } from '../editor/documentTools';

const TAB = 'layout' as const;

const setMargins = (margins: Margins) => (ui: import('../app/types').AppApi) => {
  ui.updateMeta({ pageSetup: { ...ui.getMeta().pageSetup, margins } });
};

const designDialog = (id: string, label: string, icon: string, tool: string, group: string, tier: 'P0' | 'P1' | 'P2' = 'P1'): CommandDef =>
  uiCommand(id, label, { tab: TAB, group, icon, tier }, (ui) => ui.openDialog('edupdf-design', { tool }));

const designToggle = (id: string, label: string, icon: string, group: string, active: (ui: import('../app/types').UIState) => boolean, action: (view: import('prosemirror-view').EditorView, ui: import('../app/types').AppApi) => boolean): CommandDef => ({
  id, label, tab: TAB, group, icon, tier: 'P1', kind: 'toggle',
  isActive: (_state, ui) => active(ui),
  run: ({ view, ui }) => { action(view, ui); },
});

export const layoutCommands: CommandDef[] = [
  designDialog('layout.styleTheme', 'Style theme', 'palette', 'themes', 'Document design'),
  designDialog('layout.academicTheme', 'Academic theme', 'book', 'themes', 'Document design'),
  designDialog('layout.headingPreset', 'Heading preset', 'type-h1', 'headings', 'Document design'),
  designDialog('layout.fontPairing', 'Font pairing', 'fonts', 'fonts', 'Document design'),
  designToggle('layout.headingGlow', 'Heading glow (screen)', 'stars', 'Document design', (ui) => ui.meta.headingGlow, toggleHeadingGlow),
  designToggle('layout.dropCap', 'Drop cap', 'text-paragraph', 'Document design', (ui) => ui.meta.dropCap, toggleDropCap),
  designDialog('layout.beautifulBullets', 'Bullet symbols', 'list-stars', 'bullets', 'Document design'),
  designToggle('layout.pageBorderToggle', 'Page border', 'border-outer', 'Page background', (ui) => ui.meta.pageBorder, togglePageBorder),
  designDialog('layout.pageBorderColor', 'Border colour', 'droplet', 'page-border', 'Page background'),
  designDialog('layout.bgPattern', 'Background pattern', 'grid-3x3', 'pattern', 'Page background'),
  designDialog('layout.pageColor', 'Page colour', 'palette2', 'page-color', 'Page background'),
  designDialog('layout.pageNumberStyle', 'Page number style', '123', 'page-numbers', 'Header & Footer'),
  designDialog('layout.sectionBand', 'Section highlight band', 'highlighter', 'band', 'Document design'),
  designDialog('layout.autoFit', 'Auto-fit to page', 'aspect-ratio', 'auto-fit', 'Page setup'),
  designToggle('layout.marginGuideToggle', 'Margin guide (screen)', 'rulers', 'Page setup', (ui) => ui.meta.marginGuide, toggleMarginGuide),
  uiCommand('layout.pageSetup', 'Page setup', { tab: TAB, group: 'Page setup', icon: 'sliders', tier: 'P0' }, (ui) =>
    ui.openDialog('page-setup'),
  ),
  uiCommand(
    'layout.orientationPortrait',
    'Portrait',
    {
      tab: TAB,
      group: 'Page setup',
      icon: 'phone-landscape',
      tier: 'P0',
      kind: 'toggle',
      isActive: (_s, ui) => ui.meta.pageSetup.orientation === 'portrait',
    },
    (ui) => ui.updateMeta({ pageSetup: { ...ui.getMeta().pageSetup, orientation: 'portrait' } }),
  ),
  uiCommand(
    'layout.orientationLandscape',
    'Landscape',
    {
      tab: TAB,
      group: 'Page setup',
      icon: 'phone-landscape',
      tier: 'P0',
      kind: 'toggle',
      isActive: (_s, ui) => ui.meta.pageSetup.orientation === 'landscape',
    },
    (ui) => ui.updateMeta({ pageSetup: { ...ui.getMeta().pageSetup, orientation: 'landscape' } }),
  ),
  ...(Object.keys(PAGE_SIZES) as PageSizeId[]).map((size) =>
    uiCommand(
      `layout.size.${size}`,
      PAGE_SIZES[size].label,
      {
        tab: TAB,
        group: 'Page setup',
        icon: 'file-earmark-ruled',
        tier: 'P0',
        kind: 'toggle',
        paletteOnly: true,
        isActive: (_s, ui) => ui.meta.pageSetup.size === size,
      },
      (ui) => ui.updateMeta({ pageSetup: { ...ui.getMeta().pageSetup, size } }),
    ),
  ),
  ...MARGIN_PRESETS.map((preset) =>
    uiCommand(
      `layout.margins.${preset.id}`,
      `Margins — ${preset.label}`,
      {
        tab: TAB,
        group: 'Page setup',
        icon: 'aspect-ratio',
        tier: 'P0',
        paletteOnly: true,
        isActive: (_s, ui) => {
          const m = ui.meta.pageSetup.margins;
          return m.top === preset.margins.top && m.bottom === preset.margins.bottom && m.left === preset.margins.left && m.right === preset.margins.right;
        },
      },
      setMargins(preset.margins),
    ),
  ),
  uiCommand('layout.watermark', 'Watermark', { tab: TAB, group: 'Page background', icon: 'droplet', tier: 'P2' }, (ui) =>
    ui.openDialog('watermark'),
  ),
  uiCommand(
    'layout.pageColorClear',
    'No page colour',
    { tab: TAB, group: 'Page background', icon: 'palette', tier: 'P1', paletteOnly: true },
    (ui) => ui.updateMeta({ pageColor: null }),
  ),
  uiCommand(
    'view.ruler',
    'Ruler',
    { tab: 'view', group: 'Show', icon: 'rulers', tier: 'P1', kind: 'toggle', isActive: (_s, ui) => ui.ruler },
    (ui) => ui.toggleRuler(),
  ),
];
