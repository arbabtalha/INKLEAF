import type { CommandDef } from './types';
import { uiCommand } from './helpers';
import type { DocLanguage } from '../editor/docMeta';

const TAB = 'review' as const;

const languages: { id: DocLanguage; label: string }[] = [
  { id: 'en', label: 'English (US)' },
  { id: 'ur', label: 'Urdu' },
  { id: 'ar', label: 'Arabic' },
];

export const reviewCommands: CommandDef[] = [
  uiCommand('review.newComment', 'New comment', { tab: TAB, group: 'Comments', icon: 'chat-left-text', tier: 'P0' }, (ui) =>
    ui.openDialog('new-comment'),
  ),
  uiCommand('review.commentsPane', 'Comments pane', { tab: TAB, group: 'Comments', icon: 'layout-sidebar', tier: 'P0' }, (ui) =>
    ui.togglePane('comments'),
  ),
  uiCommand(
    'review.deleteResolvedComments',
    'Delete resolved comments',
    { tab: TAB, group: 'Comments', icon: 'trash', tier: 'P1', hint: 'Delete all resolved threads. Undo restores them in one step.', isEnabled: (_state, ui) => ui.meta.comments.some((comment) => comment.resolved) },
    (ui) => ui.deleteResolvedComments(),
  ),
  uiCommand(
    'review.readAloud',
    'Read aloud',
    {
      tab: TAB,
      group: 'Speech',
      icon: 'volume-up',
      tier: 'P1',
      kind: 'toggle',
      isActive: (_state, ui) => ui.reading,
      isEnabled: () => typeof window !== 'undefined' && 'speechSynthesis' in window,
    },
    (ui) => (ui.getUi().reading ? ui.stopReading() : ui.readAloud()),
  ),
  uiCommand(
    'review.spellcheck',
    'Spelling',
    {
      tab: TAB,
      group: 'Proofing',
      icon: 'spellcheck',
      tier: 'P1',
      kind: 'toggle',
      isActive: (_state, ui) => ui.spellcheck,
    },
    (ui) => ui.toggleSpellcheck(),
  ),
  uiCommand('review.wordCount', 'Word count', { tab: TAB, group: 'Proofing', icon: 'hash', tier: 'P0' }, (ui) =>
    ui.openDialog('word-count'),
  ),
  uiCommand('review.find', 'Find', { tab: TAB, group: 'Proofing', icon: 'search', shortcut: 'Ctrl+F', tier: 'P0' }, (ui) =>
    ui.setPane('find'),
  ),
  uiCommand('review.wordTarget', 'Word target tracker', { tab: TAB, group: 'Proofing', icon: 'bullseye', tier: 'P1' }, (ui) => ui.openDialog('word-target', { tool: 'target' })),
  uiCommand('review.readability', 'Readability score', { tab: TAB, group: 'Proofing', icon: 'bar-chart', tier: 'P2', isEnabled: (_state, ui) => ui.meta.language === 'en', hint: 'Flesch readability is available for English documents only.' }, (ui) => ui.openDialog('word-target', { tool: 'analysis' })),
  ...languages.map((language) =>
    uiCommand(
      `review.language.${language.id}`,
      `Language — ${language.label}`,
      {
        tab: TAB,
        group: 'Language',
        icon: 'translate',
        tier: 'P1',
        kind: 'toggle',
        paletteOnly: true,
        isActive: (_state, ui) => ui.meta.language === language.id,
      },
      (ui) => ui.setLanguage(language.id),
    ),
  ),
];
