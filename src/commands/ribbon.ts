import type { TabId } from '../app/types';

export type RibbonControlId =
  | 'font-family'
  | 'font-size'
  | 'font-color'
  | 'highlight'
  | 'change-case'
  | 'line-spacing'
  | 'shading'
  | 'style-gallery'
  | 'page-size'
  | 'margins'
  | 'orientation'
  | 'page-color'
  | 'language'
  | 'sort'
  | 'paste-behavior'
  | 'ribbon-mode';

export type RibbonItem =
  | { kind: 'command'; id: string; size?: 'large' }
  | { kind: 'control'; id: RibbonControlId };

export interface RibbonGroup {
  id: string;
  label: string;
  rows: RibbonItem[][];
}

export interface RibbonTab {
  id: TabId;
  label: string;
  groups: RibbonGroup[];
  contextual?: boolean;
}

const cmd = (id: string, size?: 'large'): RibbonItem => ({ kind: 'command', id, size });
const control = (id: RibbonControlId): RibbonItem => ({ kind: 'control', id });

export const HOME_TAB: RibbonTab = {
  id: 'home',
  label: 'Home',
  groups: [
    { id: 'undo', label: 'Undo', rows: [[cmd('edit.undo'), cmd('edit.redo')]] },
    {
      id: 'clipboard',
      label: 'Clipboard',
      rows: [[cmd('edit.paste', 'large'), cmd('edit.cut'), cmd('edit.copy')], [cmd('edit.formatPainter'), control('paste-behavior'), cmd('edit.pasteMarkdown'), cmd('edit.copyMarkdown')]],
    },
    {
      id: 'font',
      label: 'Font',
      rows: [
        [control('font-family'), control('font-size'), cmd('format.grow'), cmd('format.shrink')],
        [cmd('format.bold'), cmd('format.italic'), cmd('format.underline'), cmd('format.strike'), cmd('format.subscript'), cmd('format.superscript')],
        [control('font-color'), control('highlight'), control('change-case'), cmd('edit.clearFormatting')],
      ],
    },
    {
      id: 'paragraph',
      label: 'Paragraph',
      rows: [
        [cmd('para.bullets'), cmd('para.numbering'), cmd('para.checklist'), cmd('para.alignLeft'), cmd('para.alignCenter'), cmd('para.alignRight'), cmd('para.alignJustify')],
        [control('line-spacing'), cmd('para.indentMore'), cmd('para.indentLess'), control('shading'), cmd('para.border'), cmd('para.showMarks')],
        [cmd('para.ltr'), cmd('para.rtl'), control('sort')],
      ],
    },
    { id: 'styles', label: 'Styles', rows: [[control('style-gallery')], [cmd('style.pane')]] },
    {
      id: 'editing',
      label: 'Editing',
      rows: [[cmd('edit.find'), cmd('edit.replace')], [cmd('edit.selectAll'), cmd('edit.commandSearch')], [cmd('edit.markdownTyping'), cmd('edit.autoFormatBold')]],
    },
    {
      id: 'tools',
      label: 'Tools',
      rows: [
        [cmd('tools.smartQuotes'), cmd('tools.pasteClean'), cmd('tools.caseConverter'), cmd('tools.joinLines')],
        [cmd('tools.duplicateLines'), cmd('tools.duplicateWords'), cmd('tools.repeatedPhrases'), cmd('tools.batchFind')],
        [cmd('tools.deleteWords'), cmd('tools.autoHeadings'), cmd('tools.keywordHeadings'), cmd('tools.headingHierarchy')],
        [cmd('tools.megaFormat'), cmd('tools.polish'), cmd('tools.masterFormat'), cmd('tools.headingNumbering')],
        [cmd('tools.paragraphNumbers'), cmd('tools.autoNumberLines'), cmd('tools.firstLineIndent'), cmd('tools.sectionReorder'), cmd('tools.pinLines'), cmd('tools.textExpander')],
      ],
    },
  ],
};

export const INSERT_TAB: RibbonTab = {
  id: 'insert',
  label: 'Insert',
  groups: [
    { id: 'pages', label: 'Pages', rows: [[cmd('insert.pageBreak'), cmd('insert.blankPage')]] },
    { id: 'tables', label: 'Tables', rows: [[cmd('insert.table'), cmd('insert.sheet'), cmd('insert.textTable'), cmd('insert.csvTable')]] },
    {
      id: 'edupdf-blocks',
      label: 'Blocks',
      rows: [
        [cmd('insert.cover'), cmd('insert.autoCover'), cmd('insert.chapterOpener'), cmd('insert.callout')],
        [cmd('insert.pullQuote'), cmd('insert.divider'), cmd('insert.sectionDivider'), cmd('insert.equation')],
        [cmd('insert.renumberEquations'), cmd('insert.signature'), cmd('insert.fillBlanks'), cmd('insert.mcq')],
        [cmd('insert.questionBank'), cmd('insert.bookmark')],
      ],
    },
    { id: 'illustrations', label: 'Illustrations', rows: [[cmd('insert.image')]] },
    { id: 'links', label: 'Links', rows: [[cmd('insert.link')]] },
    { id: 'comments', label: 'Comments', rows: [[cmd('insert.comment')]] },
    {
      id: 'text',
      label: 'Text',
      rows: [
        [cmd('insert.dateTime'), cmd('insert.symbols')],
        [cmd('insert.horizontalRule'), cmd('insert.endnote')],
      ],
    },
    {
      id: 'header-footer',
      label: 'Header & Footer',
      rows: [
        [cmd('layout.headerFooter'), cmd('insert.pageNumbers')],
        [cmd('layout.differentFirstPage')],
      ],
    },
  ],
};

export const LAYOUT_TAB: RibbonTab = {
  id: 'layout',
  label: 'Layout',
  groups: [
    {
      id: 'page-setup',
      label: 'Page setup',
      rows: [
        [cmd('layout.pageSetup'), control('page-size')],
        [control('orientation'), control('margins')],
      ],
    },
    {
      id: 'page-background',
      label: 'Page background',
      rows: [[control('page-color'), cmd('layout.watermark'), cmd('layout.pageColor'), cmd('layout.pageBorderToggle')], [cmd('layout.pageBorderColor'), cmd('layout.bgPattern'), cmd('layout.pageNumberStyle')]],
    },
    {
      id: 'document-design',
      label: 'Document design',
      rows: [
        [cmd('layout.styleTheme'), cmd('layout.academicTheme'), cmd('layout.headingPreset'), cmd('layout.fontPairing')],
        [cmd('layout.headingGlow'), cmd('layout.dropCap'), cmd('layout.beautifulBullets'), cmd('layout.sectionBand')],
        [cmd('layout.autoFit'), cmd('layout.marginGuideToggle')],
      ],
    },
  ],
};

export const REFERENCES_TAB: RibbonTab = {
  id: 'references',
  label: 'References',
  groups: [
    { id: 'toc', label: 'Table of contents', rows: [[cmd('references.toc'), cmd('references.updateToc')]] },
    { id: 'notes', label: 'Notes', rows: [[cmd('references.endnote'), cmd('references.notesPane')]] },
    { id: 'analysis', label: 'Analysis', rows: [[cmd('references.analysis'), cmd('references.wordFrequency')], [cmd('references.boldTerms'), cmd('references.abbreviations'), cmd('references.orphanFixes')]] },
    { id: 'generated', label: 'Generated tables', rows: [[cmd('references.glossary'), cmd('references.abbreviationsTable'), cmd('references.listEquations')]] },
  ],
};

export const REVIEW_TAB: RibbonTab = {
  id: 'review',
  label: 'Review',
  groups: [
    { id: 'comments', label: 'Comments', rows: [[cmd('review.newComment'), cmd('review.commentsPane')], [cmd('review.deleteResolvedComments')]] },
    { id: 'speech', label: 'Speech', rows: [[cmd('review.readAloud')]] },
    { id: 'proofing', label: 'Proofing', rows: [[cmd('review.spellcheck'), cmd('review.wordCount'), cmd('review.wordTarget'), cmd('review.readability')]] },
    { id: 'language', label: 'Language', rows: [[control('language')]] },
  ],
};

export const VIEW_TAB: RibbonTab = {
  id: 'view',
  label: 'View',
  groups: [
    {
      id: 'views',
      label: 'Views',
      rows: [
        [cmd('view.printLayout'), cmd('view.webLayout')],
        [cmd('view.readMode'), cmd('view.focusMode'), cmd('view.splitScreen')],
        [cmd('view.printPreview'), cmd('view.repeatedWords')],
      ],
    },
    {
      id: 'show',
      label: 'Show',
      rows: [
        [cmd('view.outlinePane'), cmd('view.rulerToggle')],
        [cmd('view.stylesPane'), cmd('view.accessibilityPane'), cmd('view.history')],
      ],
    },
    {
      id: 'zoom',
      label: 'Zoom',
      rows: [
        [cmd('view.palette'), cmd('view.installApp')],
        [cmd('view.zoomIn'), cmd('view.zoomOut')],
        [cmd('view.zoom100'), cmd('view.fitWidth')],
      ],
    },
    { id: 'appearance', label: 'Appearance', rows: [[cmd('view.dark'), control('ribbon-mode')]] },
  ],
};

export const HELP_TAB: RibbonTab = {
  id: 'help',
  label: 'Help',
  groups: [{ id: 'help', label: 'Help', rows: [[cmd('help.commands'), cmd('help.shortcuts'), cmd('help.about')]] }],
};

export const TABLE_TAB: RibbonTab = {
  id: 'table',
  label: 'Table',
  contextual: true,
  groups: [
    {
      id: 'rows-columns',
      label: 'Rows & columns',
      rows: [
        [cmd('table.rowAbove'), cmd('table.rowBelow'), cmd('table.columnLeft')],
        [cmd('table.columnRight'), cmd('table.deleteRow'), cmd('table.deleteColumn')],
      ],
    },
    { id: 'merge', label: 'Merge', rows: [[cmd('table.merge'), cmd('table.split'), cmd('table.headerRow')]] },
    { id: 'table', label: 'Table', rows: [[cmd('table.insert'), cmd('table.sheet'), cmd('table.style'), cmd('table.delete')]] },
  ],
};

export const TABS: RibbonTab[] = [HOME_TAB, INSERT_TAB, LAYOUT_TAB, REFERENCES_TAB, REVIEW_TAB, VIEW_TAB, HELP_TAB];

/** One row of the twenty commands used most often. */
export const SIMPLE_RIBBON: string[] = [
  'edit.undo',
  'edit.redo',
  'format.bold',
  'format.italic',
  'format.underline',
  'para.bullets',
  'para.numbering',
  'para.alignLeft',
  'para.alignCenter',
  'para.alignRight',
  'insert.link',
  'insert.table',
  'insert.image',
  'insert.comment',
  'para.showMarks',
  'review.wordCount',
  'edit.find',
  'view.zoomOut',
  'view.zoom100',
  'view.zoomIn',
];

export function allRibbonItems(): { tab: TabId; group: string; item: RibbonItem }[] {
  return [...TABS, TABLE_TAB].flatMap((tab) =>
    tab.groups.flatMap((group) => group.rows.flatMap((row) => row.map((item) => ({ tab: tab.id, group: group.id, item })))),
  );
}

export function labelForControl(id: RibbonControlId): string {
  switch (id) {
    case 'font-family':
      return 'Font family';
    case 'font-size':
      return 'Font size';
    case 'font-color':
      return 'Font colour';
    case 'highlight':
      return 'Highlight';
    case 'change-case':
      return 'Change case';
    case 'line-spacing':
      return 'Line spacing';
    case 'shading':
      return 'Paragraph shading';
    case 'style-gallery':
      return 'Styles';
    case 'page-size':
      return 'Paper size';
    case 'margins':
      return 'Margins';
    case 'orientation':
      return 'Orientation';
    case 'page-color':
      return 'Page colour';
    case 'language':
      return 'Language';
    case 'sort':
      return 'Sort';
    case 'paste-behavior':
      return 'Default paste behavior';
    case 'ribbon-mode':
      return 'Ribbon density';
    default:
      return String(id);
  }
}
