import type { CommandContext, CommandDef } from './types';
import { uiCommand } from './helpers';
import {
  autoCapitalizeAction,
  autoFormatHeadingsAction,
  fixHeadingHierarchyAction,
  joinLinesAction,
  keywordHeadingsAction,
  masterAutoFormatAction,
  megaFormatAction,
  normalizeListsAction,
  paragraphSpacingAction,
  polishAction,
  removeDuplicateLinesAction,
  removeDuplicateWordsAction,
  setHeadingNumbering,
  setParagraphNumbers,
  smartQuotesAction,
  toggleDropCap,
  toggleFirstLineIndent,
} from '../editor/documentTools';
import type { CaseMode } from '../editor/textTools';

const TAB = 'home' as const;
const GROUP = 'Tools';

function direct(
  id: string,
  label: string,
  icon: string,
  run: (context: CommandContext) => void,
  options: Partial<Pick<CommandDef, 'tier' | 'kind' | 'isActive' | 'paletteOnly' | 'hint'>> = {},
): CommandDef {
  return {
    id,
    label,
    tab: TAB,
    group: GROUP,
    icon,
    tier: options.tier ?? 'P1',
    kind: options.kind ?? 'button',
    isActive: options.isActive,
    paletteOnly: options.paletteOnly,
    hint: options.hint,
    run,
  };
}

function dialog(id: string, label: string, icon: string, tool: string, options: Partial<Pick<CommandDef, 'tier' | 'paletteOnly' | 'hint'>> = {}): CommandDef {
  return uiCommand(
    id,
    label,
    { tab: TAB, group: GROUP, icon, tier: options.tier ?? 'P1', paletteOnly: options.paletteOnly, hint: options.hint },
    (ui) => ui.openDialog('edupdf-tools', { tool }),
  );
}

const openTool = (tool: string) => (ui: import('../app/types').AppApi) => ui.openDialog('edupdf-tools', { tool });

export const toolsCommands: CommandDef[] = [
  direct('tools.smartQuotes', 'Smart quotes and dashes', 'quote', ({ view, ui }) => { smartQuotesAction(view, ui); }, { hint: 'Convert straight quotes, apostrophes and -- dashes in existing text' }),
  dialog('tools.pasteClean', 'Paste and clean', 'clipboard-check', 'paste-clean', { hint: 'Clean pasted whitespace and insert it as paragraphs' }),
  dialog('tools.caseConverter', 'Case converter', 'alphabet', 'case', { hint: 'Convert a selection to upper, lower, title, sentence or toggle case' }),
  direct('tools.joinLines', 'Join scattered lines', 'arrows-move', ({ view, ui }) => { joinLinesAction(view, ui, false); }),
  direct('tools.joinShortLines', 'Join short lines', 'arrows-vertical', ({ view, ui }) => { joinLinesAction(view, ui, true); }, { paletteOnly: true }),
  direct('tools.duplicateLines', 'Remove duplicate lines', 'sort-alpha-down', ({ view, ui }) => { removeDuplicateLinesAction(view, ui); }, { paletteOnly: true }),
  direct('tools.duplicateWords', 'Remove duplicate words', 'eraser', ({ view, ui }) => { removeDuplicateWordsAction(view, ui); }, { paletteOnly: true }),
  dialog('tools.repeatedPhrases', 'Repeated phrase replacer', 'arrow-repeat', 'repeated', { hint: 'Preview phrases repeated three or more times before shortening them' }),
  dialog('tools.batchFind', 'Batch find and replace', 'search', 'batch', { hint: 'Run saved literal find-and-replace rules in one undo step' }),
  dialog('tools.deleteWords', 'Delete words or phrases', 'trash', 'delete', { hint: 'Preview match counts before deleting terms' }),
  direct('tools.autoHeadings', 'Auto-format headings', 'type-h1', ({ view, ui }) => { autoFormatHeadingsAction(view, ui); }),
  dialog('tools.keywordHeadings', 'Keyword headings', 'type-h2', 'keywords', { paletteOnly: true }),
  direct('tools.headingHierarchy', 'Fix heading hierarchy', 'list-nested', ({ view, ui }) => { fixHeadingHierarchyAction(view, ui); }, { paletteOnly: true }),
  direct('tools.autoCapitalize', 'Auto-capitalise sentences', 'alphabet-uppercase', ({ view, ui }) => { autoCapitalizeAction(view, ui); }, { paletteOnly: true }),
  direct('tools.normalizeLists', 'Normalize typed lists', 'list-ul', ({ view, ui }) => { normalizeListsAction(view, ui); }, { paletteOnly: true }),
  direct('tools.paragraphSpacing', 'Fix paragraph spacing', 'arrows-vertical', ({ view, ui }) => { paragraphSpacingAction(view, ui); }, { paletteOnly: true }),
  direct('tools.megaFormat', 'Mega Format', 'magic', ({ view, ui }) => { megaFormatAction(view, ui); }, { hint: 'Polish, detect headings and normalize structure in one undoable action' }),
  direct('tools.polish', 'Professional Polish', 'stars', ({ view, ui }) => { polishAction(view, ui); }, { paletteOnly: true }),
  direct('tools.masterFormat', 'Master auto-format', 'magic', ({ view, ui }) => { masterAutoFormatAction(view, ui); }, { paletteOnly: true }),
  direct(
    'tools.headingNumbering',
    'Heading numbering',
    'list-ol',
    ({ view, ui }) => { setHeadingNumbering(view, ui, !ui.getMeta().headingNumbering); },
    { kind: 'toggle', isActive: (_state, ui) => ui.meta.headingNumbering },
  ),
  direct('tools.paragraphNumbers', 'Paragraph numbers on/off', '123', ({ view, ui }) => {
    let found = false;
    view.state.doc.descendants((node) => { if (node.type.name === 'paragraph' && node.attrs.numberLabel) found = true; });
    setParagraphNumbers(view, ui, !found);
  }, { paletteOnly: true }),
  dialog('tools.autoNumberLines', 'Auto-number lines', 'list-ol', 'auto-number', { paletteOnly: true }),
  direct(
    'tools.firstLineIndent',
    'First-line indent',
    'text-indent-left',
    ({ view, ui }) => { toggleFirstLineIndent(view, ui); },
    { kind: 'toggle', isActive: (_state, ui) => ui.meta.firstLineIndent },
  ),
  direct(
    'tools.dropCap',
    'Drop cap',
    'text-paragraph',
    ({ view, ui }) => { toggleDropCap(view, ui); },
    { kind: 'toggle', isActive: (_state, ui) => ui.meta.dropCap, paletteOnly: true },
  ),
  dialog('tools.sectionReorder', 'Reorder sections', 'layout-three-columns', 'sections', { paletteOnly: true }),
  dialog('tools.pinLines', 'Pin lines', 'bookmark', 'pins', { paletteOnly: true }),
  dialog('tools.textExpander', 'Text expander', 'magic', 'expanders', { paletteOnly: true }),
];

// Exported for palette/dialog tests and for callers that need the case modes.
export const CASE_MODES: CaseMode[] = ['upper', 'lower', 'title', 'sentence', 'toggle'];
export { openTool, keywordHeadingsAction, setParagraphNumbers };
