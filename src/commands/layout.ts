import type { CommandDef } from './types';
import { uiCommand } from './helpers';
import { MARGIN_PRESETS, PAGE_SIZES, type Margins, type PageSizeId } from '../editor/geometry';

const TAB = 'layout' as const;

const setMargins = (margins: Margins) => (ui: import('../app/types').AppApi) => {
  ui.updateMeta({ pageSetup: { ...ui.getMeta().pageSetup, margins } });
};

export const layoutCommands: CommandDef[] = [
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
