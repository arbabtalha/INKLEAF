import type { CommandDef } from './types';
import { homeCommands } from './home';
import { insertCommands } from './insert';
import { layoutCommands } from './layout';
import { referenceCommands } from './references';
import { reviewCommands } from './review';
import { viewCommands } from './view';
import { tableCommands } from './table';
import { fileCommands } from './file';
import { helpCommands } from './help';
import { toolsCommands } from './tools';

/** Every command in the product, in documentation order. */
export const COMMANDS: CommandDef[] = [
  ...fileCommands,
  ...homeCommands,
  ...toolsCommands,
  ...insertCommands,
  ...layoutCommands,
  ...referenceCommands,
  ...reviewCommands,
  ...viewCommands,
  ...tableCommands,
  ...helpCommands,
].filter((command, index, all) => all.findIndex((c) => c.id === command.id) === index);

export const COMMAND_MAP: Map<string, CommandDef> = new Map(COMMANDS.map((command) => [command.id, command]));

export function getCommand(id: string): CommandDef | undefined {
  return COMMAND_MAP.get(id);
}

export type { CommandDef } from './types';
