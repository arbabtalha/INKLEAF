import type { EditorView } from 'prosemirror-view';
import type { EditorState } from 'prosemirror-state';
import type { AppApi, TabId, UIState } from '../app/types';

export type Tier = 'P0' | 'P1' | 'P2';

export interface CommandContext {
  view: EditorView;
  ui: AppApi;
}

export interface CommandDef {
  /** Stable id used by the ribbon, the palette and the coverage audit. */
  id: string;
  label: string;
  tab: TabId;
  group: string;
  icon?: string;
  shortcut?: string;
  hint?: string;
  tier: Tier;
  kind?: 'button' | 'toggle';
  /** Toggle buttons hide the word "off" state and render pressed. */
  isActive?: (state: EditorState, ui: UIState) => boolean;
  isEnabled?: (state: EditorState, ui: UIState) => boolean;
  run: (ctx: CommandContext) => void | Promise<void>;
  /** Present in the palette but not rendered as a standalone ribbon button. */
  paletteOnly?: boolean;
}
