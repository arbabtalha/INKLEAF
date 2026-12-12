/**
 * Coverage audit for the command surface.
 *
 * Every button in INKLEAF resolves through the same registry the palette uses.
 * This script fails the build if the ribbon points at a command that does not
 * exist, if a control has no renderer, or if a command has no icon file.
 */
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { COMMANDS, COMMAND_MAP } from '../src/commands';
import { SIMPLE_RIBBON, TABLE_TAB, TABS, allRibbonItems } from '../src/commands/ribbon';

const iconDir = join(process.cwd(), 'src/assets/icons');
const iconFiles = new Set(readdirSync(iconDir).filter((file) => file.endsWith('.svg')).map((file) => file.replace(/\.svg$/, '')));

const RENDERED_CONTROLS = new Set([
  'font-family',
  'font-size',
  'font-color',
  'highlight',
  'change-case',
  'line-spacing',
  'shading',
  'style-gallery',
  'sort',
  'page-size',
  'margins',
  'orientation',
  'page-color',
  'language',
  'paste-behavior',
  'ribbon-mode',
]);

const problems: string[] = [];
const notes: string[] = [];

const allTabs = [...TABS, TABLE_TAB];
const flat = allRibbonItems();
const items = flat.map((entry) => entry.item);
const commandRefs = flat.filter((entry) => entry.item.kind === 'command').map((entry) => (entry.item as { id: string }).id);
const controlRefs = flat.filter((entry) => entry.item.kind === 'control').map((entry) => (entry.item as { id: string }).id);

for (const id of [...commandRefs, ...SIMPLE_RIBBON]) {
  if (!COMMAND_MAP.has(id)) problems.push(`Ribbon references a command that does not exist: ${id}`);
}
for (const id of controlRefs) {
  if (!RENDERED_CONTROLS.has(id)) problems.push(`Control has no renderer: ${id}`);
}
for (const command of COMMANDS) {
  if (command.icon && !iconFiles.has(command.icon)) problems.push(`${command.id} uses a missing icon: ${command.icon}`);
  if (!command.label.trim()) problems.push(`${command.id} has no label`);
  if (!command.group.trim()) problems.push(`${command.id} has no group`);
}

const duplicateIds = COMMANDS.map((c) => c.id).filter((id, index, all) => all.indexOf(id) !== index);
if (duplicateIds.length) problems.push(`Duplicate command ids: ${[...new Set(duplicateIds)].join(', ')}`);

const ribbonOnly = new Set([...commandRefs, ...SIMPLE_RIBBON]);
const paletteOnly = COMMANDS.filter((command) => !ribbonOnly.has(command.id));
notes.push(`${COMMANDS.length} commands, ${ribbonOnly.size} on the ribbon, ${paletteOnly.length} palette-only`);
notes.push(`${allTabs.length} tabs (${allTabs.map((tab) => tab.label).join(', ')})`);
notes.push(`${controlRefs.length} inline controls across ${new Set(controlRefs).size} distinct controls`);

console.log('INKLEAF command audit');
console.log('=====================');
for (const note of notes) console.log(`· ${note}`);
if (paletteOnly.length) console.log(`  Palette-only: ${paletteOnly.map((command) => command.id).join(', ')}`);
if (problems.length) {
  console.error('\nProblems:');
  for (const problem of problems) console.error(`✗ ${problem}`);
  process.exitCode = 1;
} else {
  console.log('\n✓ Every ribbon command, control and icon resolves.');
}
