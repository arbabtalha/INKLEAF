import type { EditorState } from 'prosemirror-state';
import type { Command } from 'prosemirror-state';
import type { DocMeta } from '../editor/docMeta';
import type { CommandDef, CommandContext, Tier } from './types';
import { applyTransaction, isMarkActive, isInTable } from '../editor/transform';
import type { AppApi, TabId } from '../app/types';

export function pm(factory: () => Command): CommandDef['run'] {
  return ({ view }: CommandContext) => {
    applyTransaction(view, factory());
  };
}

interface BaseOptions {
  tab: TabId;
  group: string;
  icon?: string;
  shortcut?: string;
  hint?: string;
  tier?: Tier;
  kind?: 'button' | 'toggle';
  isActive?: CommandDef['isActive'];
  isEnabled?: CommandDef['isEnabled'];
  paletteOnly?: boolean;
}

export function uiCommand(
  id: string,
  label: string,
  options: BaseOptions,
  action: (ui: AppApi) => void | Promise<void>,
): CommandDef {
  return {
    id,
    label,
    tab: options.tab,
    group: options.group,
    icon: options.icon,
    shortcut: options.shortcut,
    hint: options.hint,
    tier: options.tier ?? 'P0',
    kind: options.kind ?? 'button',
    isActive: options.isActive,
    isEnabled: options.isEnabled,
    paletteOnly: options.paletteOnly,
    run: ({ ui }) => action(ui),
  };
}

export function markCommand(
  id: string,
  label: string,
  markName: string,
  options: BaseOptions & { icon: string; shortcut?: string },
  makeCommand: () => Command,
): CommandDef {
  return {
    id,
    label,
    tab: options.tab,
    group: options.group,
    icon: options.icon,
    shortcut: options.shortcut,
    hint: options.hint,
    tier: options.tier ?? 'P0',
    kind: 'toggle',
    isActive: (state: EditorState) => isMarkActive(state, markName),
    isEnabled: options.isEnabled,
    paletteOnly: options.paletteOnly,
    run: pm(makeCommand),
  };
}

export function metaFromUI(ui: AppApi): DocMeta {
  return ui.getMeta();
}

export const tableOnly =
  (predicate: (state: EditorState) => boolean = isInTable) =>
  (state: EditorState): boolean =>
    predicate(state);

export const inTable = (state: EditorState): boolean => isInTable(state);
