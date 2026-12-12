import type { Command } from 'prosemirror-state';
import { redo, redoDepth, undo, undoDepth } from 'prosemirror-history';
import { selectAll } from 'prosemirror-commands';
import type { CommandDef } from './types';
import { markCommand, pm, uiCommand } from './helpers';
import {
  applyStyle,
  blockAttrs,
  changeFontSize,
  changeIndent,
  clearFormatting,
  isInList,
  marksAtSelection,
  setAlignment,
  setDirection,
  setLineSpacing,
  setParagraphSpacing,
  sortBlocks,
  toggleChecklist,
  isChecklistActive,
  toggleList,
  toggleParagraphBorder,
  toggleSimpleMark,
  type StyleId,
} from '../editor/transform';

const TAB = 'home' as const;

function caseTransform(mode: 'upper' | 'lower' | 'sentence' | 'capitalize' | 'toggle'): Command {
  return (state, dispatch) => {
    const { from, to, empty } = state.selection;
    if (empty) return false;
    const text = state.doc.textBetween(from, to, '\n');
    let next = text;
    switch (mode) {
      case 'upper':
        next = text.toLocaleUpperCase();
        break;
      case 'lower':
        next = text.toLocaleLowerCase();
        break;
      case 'sentence':
        next = text
          .toLocaleLowerCase()
          .replace(/(^\s*\p{L}|[.!?]\s+\p{L})/gu, (match) => match.toLocaleUpperCase());
        break;
      case 'capitalize':
        next = text.toLocaleLowerCase().replace(/(^|\s)(\p{L})/gu, (_m, space: string, letter: string) => space + letter.toLocaleUpperCase());
        break;
      case 'toggle':
        next = text === text.toLocaleUpperCase() ? text.toLocaleLowerCase() : text.toLocaleUpperCase();
        break;
    }
    if (next === text) return false;
    if (dispatch) dispatch(state.tr.insertText(next, from, to));
    return true;
  };
}

const styleCommands: { style: StyleId; label: string }[] = [
  { style: 'normal', label: 'Normal' },
  { style: 'title', label: 'Title' },
  { style: 'subtitle', label: 'Subtitle' },
  { style: 'h1', label: 'Heading 1' },
  { style: 'h2', label: 'Heading 2' },
  { style: 'h3', label: 'Heading 3' },
  { style: 'quote', label: 'Quote' },
  { style: 'caption', label: 'Caption' },
  { style: 'code', label: 'Code' },
];

export const homeCommands: CommandDef[] = [
  /* Editing --------------------------------------------------------------- */
  {
    id: 'edit.undo',
    label: 'Undo',
    tab: TAB,
    group: 'Undo',
    icon: 'arrow-counterclockwise',
    shortcut: 'Ctrl+Z',
    tier: 'P0',
    isEnabled: (state) => undoDepth(state) > 0,
    run: pm(() => undo),
  },
  {
    id: 'edit.redo',
    label: 'Redo',
    tab: TAB,
    group: 'Undo',
    icon: 'arrow-clockwise',
    shortcut: 'Ctrl+Y',
    tier: 'P0',
    isEnabled: (state) => redoDepth(state) > 0,
    run: pm(() => redo),
  },
  uiCommand(
    'edit.commandSearch',
    'Search commands',
    { tab: TAB, group: 'Editing', icon: 'search', shortcut: 'Ctrl+/', tier: 'P1', hint: 'Find any command by name and see its shortcut' },
    (ui) => ui.openDialog('command-palette'),
  ),
  uiCommand(
    'edit.find',
    'Find',
    { tab: TAB, group: 'Editing', icon: 'search', shortcut: 'Ctrl+F', tier: 'P0' },
    (ui) => ui.setPane('find'),
  ),
  uiCommand(
    'edit.replace',
    'Replace',
    { tab: TAB, group: 'Editing', icon: 'arrow-left-right', shortcut: 'Ctrl+H', tier: 'P0' },
    (ui) => ui.setPane('find'),
  ),
  uiCommand(
    'edit.markdownTyping',
    'Markdown typing shortcuts',
    { tab: TAB, group: 'Editing', icon: 'type', tier: 'P2', kind: 'toggle', isActive: (_state, ui) => ui.markdownTyping, hint: 'Turn on **bold**, *italic* and # heading shortcuts as you type' },
    (ui) => ui.setMarkdownTyping(!ui.getUi().markdownTyping),
  ),
  uiCommand(
    'edit.autoFormatBold',
    'AutoFormat *text* as bold',
    { tab: TAB, group: 'Editing', icon: 'asterisk', tier: 'P2', kind: 'toggle', isActive: (_state, ui) => ui.autoFormatBold, hint: 'Single asterisks make bold; this is mutually exclusive with Markdown typing shortcuts' },
    (ui) => ui.setAutoFormatBold(!ui.getUi().autoFormatBold),
  ),
  {
    id: 'edit.selectAll',
    label: 'Select all',
    tab: TAB,
    group: 'Editing',
    icon: 'cursor',
    shortcut: 'Ctrl+A',
    tier: 'P1',
    run: pm(() => selectAll),
  },

  /* Clipboard -------------------------------------------------------------- */
  uiCommand('edit.cut', 'Cut', { tab: TAB, group: 'Clipboard', icon: 'scissors', shortcut: 'Ctrl+X', tier: 'P0' }, (ui) => {
    void ui.cutSelection();
  }),
  uiCommand('edit.copy', 'Copy', { tab: TAB, group: 'Clipboard', icon: 'copy', shortcut: 'Ctrl+C', tier: 'P0' }, (ui) => {
    void ui.copySelection();
  }),
  uiCommand(
    'edit.paste',
    'Paste',
    { tab: TAB, group: 'Clipboard', icon: 'clipboard', shortcut: 'Ctrl+V', tier: 'P0', hint: 'Paste from the clipboard, or press Ctrl+V' },
    (ui) => {
      void ui.pasteClipboard();
    },
  ),
  uiCommand(
    'edit.pasteMarkdown',
    'Paste from Markdown',
    { tab: TAB, group: 'Clipboard', icon: 'clipboard-check', tier: 'P1', hint: 'Convert Markdown text in the clipboard into formatted document content' },
    (ui) => { void ui.pasteMarkdown(); },
  ),
  uiCommand(
    'edit.copyMarkdown',
    'Copy as Markdown',
    { tab: TAB, group: 'Clipboard', icon: 'markdown', tier: 'P2', hint: 'Copy the selected content as Markdown' },
    (ui) => { void ui.copySelectionAsMarkdown(); },
  ),
  {
    id: 'edit.formatPainter',
    label: 'Format painter',
    tab: TAB,
    group: 'Clipboard',
    icon: 'paint-bucket',
    tier: 'P1',
    kind: 'toggle',
    hint: 'Pick the formatting at the cursor, then select text to apply it',
    isActive: (_state, ui) => ui.painterActive,
    run: ({ view, ui }) => {
      if (ui.getUi().painterActive) {
        ui.startFormatPainter(null);
        ui.notify('Format painter cancelled', 'neutral');
        return;
      }
      const marks = marksAtSelection(view.state);
      ui.startFormatPainter(marks);
      ui.notify('Formatting picked — select text to apply it, or press Escape', 'info');
    },
  },
  {
    id: 'edit.clearFormatting',
    label: 'Clear formatting',
    tab: TAB,
    group: 'Font',
    icon: 'eraser',
    shortcut: 'Ctrl+Space',
    tier: 'P0',
    run: pm(() => clearFormatting()),
  },

  /* Marks ----------------------------------------------------------------- */
  markCommand('format.bold', 'Bold', 'strong', { tab: TAB, group: 'Font', icon: 'type-bold', shortcut: 'Ctrl+B' },() => toggleSimpleMark('strong')),
  markCommand('format.italic', 'Italic', 'em', { tab: TAB, group: 'Font', icon: 'type-italic', shortcut: 'Ctrl+I' }, () => toggleSimpleMark('em')),
  markCommand('format.underline', 'Underline', 'underline', { tab: TAB, group: 'Font', icon: 'type-underline', shortcut: 'Ctrl+U' }, () => toggleSimpleMark('underline')),
  markCommand('format.strike', 'Strikethrough', 'strike', { tab: TAB, group: 'Font', icon: 'type-strikethrough', shortcut: 'Ctrl+Shift+X' }, () => toggleSimpleMark('strike')),
  markCommand('format.subscript', 'Subscript', 'subscript', { tab: TAB, group: 'Font', icon: 'subscript', shortcut: 'Ctrl+,' }, () => toggleSimpleMark('subscript')),
  markCommand('format.superscript', 'Superscript', 'superscript', { tab: TAB, group: 'Font', icon: 'superscript', shortcut: 'Ctrl+.' }, () => toggleSimpleMark('superscript')),
  {
    id: 'format.grow',
    label: 'Grow font',
    tab: TAB,
    group: 'Font',
    icon: 'plus-lg',
    shortcut: 'Ctrl+Shift+>',
    tier: 'P0',
    run: pm(() => changeFontSize(1)),
  },
  {
    id: 'format.shrink',
    label: 'Shrink font',
    tab: TAB,
    group: 'Font',
    icon: 'dash-lg',
    shortcut: 'Ctrl+Shift+<',
    tier: 'P0',
    run: pm(() => changeFontSize(-1)),
  },
  {
    id: 'format.caseUpper',
    label: 'Change case — UPPERCASE',
    tab: TAB,
    group: 'Font',
    icon: 'alphabet-uppercase',
    tier: 'P1',
    paletteOnly: true,
    run: pm(() => caseTransform('upper')),
  },
  {
    id: 'format.caseLower',
    label: 'Change case — lowercase',
    tab: TAB,
    group: 'Font',
    icon: 'alphabet',
    tier: 'P1',
    paletteOnly: true,
    run: pm(() => caseTransform('lower')),
  },
  {
    id: 'format.caseSentence',
    label: 'Change case — Sentence case',
    tab: TAB,
    group: 'Font',
    icon: 'type',
    tier: 'P1',
    paletteOnly: true,
    run: pm(() => caseTransform('sentence')),
  },
  {
    id: 'format.caseCapitalize',
    label: 'Change case — Capitalise Each Word',
    tab: TAB,
    group: 'Font',
    icon: 'type',
    tier: 'P1',
    paletteOnly: true,
    run: pm(() => caseTransform('capitalize')),
  },
  {
    id: 'format.caseToggle',
    label: 'Change case — tOGGLE cASE',
    tab: TAB,
    group: 'Font',
    icon: 'arrow-repeat',
    tier: 'P1',
    paletteOnly: true,
    run: pm(() => caseTransform('toggle')),
  },

  /* Paragraph ------------------------------------------------------------- */
  {
    id: 'para.bullets',
    label: 'Bulleted list',
    tab: TAB,
    group: 'Paragraph',
    icon: 'list-ul',
    shortcut: 'Ctrl+Shift+L',
    tier: 'P0',
    kind: 'toggle',
    isActive: (state) => isInList(state, 'bullet_list'),
    run: pm(() => toggleList('bullet_list')),
  },
  {
    id: 'para.numbering',
    label: 'Numbered list',
    tab: TAB,
    group: 'Paragraph',
    icon: 'list-ol',
    tier: 'P0',
    kind: 'toggle',
    isActive: (state) => isInList(state, 'ordered_list'),
    run: pm(() => toggleList('ordered_list')),
  },
  {
    id: 'para.checklist',
    label: 'Checklist',
    tab: TAB,
    group: 'Paragraph',
    icon: 'check2-square',
    tier: 'P1',
    kind: 'toggle',
    isActive: (state) => isChecklistActive(state),
    hint: 'Turn the current list into checkable to-do items, or back into bullets',
    run: pm(() => toggleChecklist()),
  },
  {
    id: 'para.alignLeft',
    label: 'Align left',
    tab: TAB,
    group: 'Paragraph',
    icon: 'text-left',
    tier: 'P0',
    kind: 'toggle',
    isActive: (state) => !blockAttrs(state).align || blockAttrs(state).align === 'left',
    run: pm(() => setAlignment('left')),
  },
  {
    id: 'para.alignCenter',
    label: 'Align centre',
    tab: TAB,
    group: 'Paragraph',
    icon: 'text-center',
    tier: 'P0',
    kind: 'toggle',
    isActive: (state) => blockAttrs(state).align === 'center',
    run: pm(() => setAlignment('center')),
  },
  {
    id: 'para.alignRight',
    label: 'Align right',
    tab: TAB,
    group: 'Paragraph',
    icon: 'text-right',
    tier: 'P0',
    kind: 'toggle',
    isActive: (state) => blockAttrs(state).align === 'right',
    run: pm(() => setAlignment('right')),
  },
  {
    id: 'para.alignJustify',
    label: 'Justify',
    tab: TAB,
    group: 'Paragraph',
    icon: 'justify',
    tier: 'P1',
    kind: 'toggle',
    isActive: (state) => blockAttrs(state).align === 'justify',
    run: pm(() => setAlignment('justify')),
  },
  ...([1, 1.15, 1.5, 2, 2.5, 3] as const).map((lineHeight) => ({
    id: `para.lineSpacing.${String(lineHeight).replace('.', '_')}`,
    label: `Line spacing ${lineHeight}`,
    tab: TAB,
    group: 'Paragraph',
    icon: 'arrows-vertical',
    tier: 'P0' as const,
    kind: 'toggle' as const,
    paletteOnly: true,
    isActive: (state: Parameters<NonNullable<CommandDef['isActive']>>[0]) => blockAttrs(state).lineHeight === lineHeight,
    run: pm(() => setLineSpacing(lineHeight)),
  })),
  {
    id: 'para.indentMore',
    label: 'Indent more',
    tab: TAB,
    group: 'Paragraph',
    icon: 'text-indent-left',
    shortcut: 'Tab',
    tier: 'P0',
    run: pm(() => changeIndent(1)),
  },
  {
    id: 'para.indentLess',
    label: 'Indent less',
    tab: TAB,
    group: 'Paragraph',
    icon: 'text-indent-right',
    shortcut: 'Shift+Tab',
    tier: 'P0',
    run: pm(() => changeIndent(-1)),
  },
  {
    id: 'para.border',
    label: 'Paragraph border',
    tab: TAB,
    group: 'Paragraph',
    icon: 'border-all',
    tier: 'P1',
    kind: 'toggle',
    isActive: (state) => blockAttrs(state).border,
    run: pm(() => toggleParagraphBorder()),
  },
  {
    id: 'para.sortAsc',
    label: 'Sort A to Z',
    tab: TAB,
    group: 'Paragraph',
    icon: 'sort-alpha-down',
    tier: 'P2',
    run: pm(() => sortBlocks('asc')),
  },
  {
    id: 'para.sortDesc',
    label: 'Sort Z to A',
    tab: TAB,
    group: 'Paragraph',
    icon: 'sort-alpha-down',
    tier: 'P2',
    run: pm(() => sortBlocks('desc')),
  },
  {
    id: 'para.showMarks',
    label: 'Formatting marks',
    tab: TAB,
    group: 'Paragraph',
    icon: 'paragraph',
    shortcut: 'Ctrl+Shift+8',
    tier: 'P1',
    kind: 'toggle',
    isActive: (_state, ui) => ui.showMarks,
    run: ({ ui }) => ui.toggleMarks(),
  },
  {
    id: 'para.ltr',
    label: 'Left to right',
    tab: TAB,
    group: 'Paragraph',
    icon: 'text-indent-left',
    tier: 'P0',
    kind: 'toggle',
    isActive: (state) => blockAttrs(state).dir !== 'rtl',
    run: pm(() => setDirection('ltr')),
  },
  {
    id: 'para.rtl',
    label: 'Right to left',
    tab: TAB,
    group: 'Paragraph',
    icon: 'text-indent-right',
    tier: 'P0',
    kind: 'toggle',
    isActive: (state) => blockAttrs(state).dir === 'rtl',
    run: pm(() => setDirection('rtl')),
  },
  {
    id: 'para.spacingNone',
    label: 'Paragraph spacing — none',
    tab: TAB,
    group: 'Paragraph',
    icon: 'arrows-vertical',
    tier: 'P2',
    paletteOnly: true,
    run: pm(() => setParagraphSpacing(0, 0)),
  },
  {
    id: 'para.spacingCompact',
    label: 'Paragraph spacing — compact',
    tab: TAB,
    group: 'Paragraph',
    icon: 'arrows-vertical',
    tier: 'P2',
    paletteOnly: true,
    run: pm(() => setParagraphSpacing(0, 6)),
  },
  {
    id: 'para.spacingOpen',
    label: 'Paragraph spacing — open',
    tab: TAB,
    group: 'Paragraph',
    icon: 'arrows-vertical',
    tier: 'P2',
    paletteOnly: true,
    run: pm(() => setParagraphSpacing(6, 6)),
  },
  {
    id: 'para.spacingRelaxed',
    label: 'Paragraph spacing — relaxed',
    tab: TAB,
    group: 'Paragraph',
    icon: 'arrows-vertical',
    tier: 'P2',
    paletteOnly: true,
    run: pm(() => setParagraphSpacing(12, 12)),
  },

  /* Styles ---------------------------------------------------------------- */
  ...styleCommands.map(({ style, label }) => ({
    id: `style.${style}`,
    label: `Style — ${label}`,
    tab: TAB,
    group: 'Styles',
    icon: 'paragraph',
    tier: (style === 'normal' ? 'P0' : 'P1') as 'P0' | 'P1',
    paletteOnly: true,
    run: pm(() => applyStyle(style)),
  })),
  uiCommand(
    'style.pane',
    'Styles pane',
    { tab: TAB, group: 'Styles', icon: 'layout-text-sidebar', tier: 'P1' },
    (ui) => ui.togglePane('styles'),
  ),
];
