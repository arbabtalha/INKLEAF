import type { CommandDef } from './types';
import { uiCommand } from './helpers';
import {
  insertAbbreviations,
  insertGlossary,
  insertListOfEquations,
} from '../editor/analysisTools';

const TAB = 'references' as const;

export const referenceCommands: CommandDef[] = [
  uiCommand('references.analysis', 'Document analysis', { tab: TAB, group: 'Analysis', icon: 'bar-chart', tier: 'P1', hint: 'Word, sentence, character and readability statistics' }, (ui) => ui.openDialog('word-target', { tool: 'analysis' })),
  uiCommand('references.wordFrequency', 'Word frequency', { tab: TAB, group: 'Analysis', icon: 'bar-chart', tier: 'P1' }, (ui) => ui.openDialog('word-target', { tool: 'frequency' })),
  uiCommand('references.boldTerms', 'Bold terms', { tab: TAB, group: 'Analysis', icon: 'type-bold', tier: 'P2' }, (ui) => ui.openDialog('word-target', { tool: 'bold' })),
  uiCommand('references.abbreviations', 'Abbreviation scan', { tab: TAB, group: 'Analysis', icon: 'type', tier: 'P2' }, (ui) => ui.openDialog('word-target', { tool: 'abbreviations' })),
  uiCommand('references.orphanFixes', 'Page-break suggestions', { tab: TAB, group: 'Analysis', icon: 'arrow-down', tier: 'P2' }, (ui) => ui.openDialog('word-target', { tool: 'breaks' })),
  { id: 'references.glossary', label: 'Insert glossary', tab: TAB, group: 'Generated tables', icon: 'book', tier: 'P2', run: ({ view, ui }) => { if (view) insertGlossary(view, ui); } },
  { id: 'references.abbreviationsTable', label: 'Insert abbreviations table', tab: TAB, group: 'Generated tables', icon: 'table', tier: 'P2', run: ({ view, ui }) => { if (view) insertAbbreviations(view, ui); } },
  { id: 'references.listEquations', label: 'Insert list of equations', tab: TAB, group: 'Generated tables', icon: 'list-nested', tier: 'P2', run: ({ view, ui }) => { if (view) insertListOfEquations(view, ui); } },
  uiCommand(
    'references.toc',
    'Table of contents',
    { tab: TAB, group: 'Table of contents', icon: 'list-columns-reverse', tier: 'P1', hint: 'Build a linked contents list from the headings' },
    (ui) => ui.insertTableOfContents(),
  ),
  uiCommand(
    'references.updateToc',
    'Update table',
    {
      tab: TAB,
      group: 'Table of contents',
      icon: 'arrow-repeat',
      tier: 'P1',
      isEnabled: (_state, ui) => ui.tocExists,
    },
    (ui) => ui.updateTableOfContents(),
  ),
  uiCommand(
    'references.endnote',
    'Insert endnote',
    { tab: TAB, group: 'Notes', icon: 'asterisk', tier: 'P1' },
    (ui) => ui.openDialog('endnotes', { create: true }),
  ),
  uiCommand(
    'references.notesPane',
    'Show notes',
    { tab: TAB, group: 'Notes', icon: 'journal-text', tier: 'P1' },
    (ui) => ui.openDialog('endnotes'),
  ),
];
