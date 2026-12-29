import type { EditorView } from 'prosemirror-view';
import type { AppApi } from '../app/types';
import type { DocMeta } from './docMeta';
import { schema } from './schema';
import {
  ACADEMIC_THEMES,
  HEADING_PRESETS,
  STYLE_THEMES,
  THEME_PRESETS,
  FONT_PAIRINGS,
  PAGE_COLOR_PRESETS,
  type PagePattern,
  type PageNumberStyle,
  type TableStyle,
} from './settings';
import { applyTableStyle, applyBeautifulBullets } from './documentTools';
import { getPagination } from './plugins/pagination';
import { geometryFor } from './geometry';

const mmToInches = (value: number): number => Math.min(4, Math.max(0.2, value / 25.4));

function designPatch(_meta: DocMeta, patch: Partial<DocMeta>): Partial<DocMeta> {
  return patch;
}

export function applyHeadingPreset(_view: EditorView, ui: AppApi, name: string): boolean {
  const preset = HEADING_PRESETS[name];
  if (!preset) { ui.notify('Unknown heading preset.', 'neutral'); return false; }
  ui.updateMeta(designPatch(ui.getMeta(), {
    headingPreset: name,
    h1Color: preset.h1Color, h2Color: preset.h2Color, h3Color: preset.h3Color,
    h1Size: 20 * preset.h1Em, h2Size: 15 * preset.h2Em, h3Size: 12.5 * preset.h3Em,
  }));
  ui.notify(`Applied “${name}” heading preset to the document.`, 'success');
  return true;
}

export function applyStyleTheme(view: EditorView, ui: AppApi, name: string): boolean {
  const theme = STYLE_THEMES[name];
  if (!theme) { ui.notify('Unknown style theme.', 'neutral'); return false; }
  ui.updateMeta({
    styleTheme: name, pageColor: theme.pageBg, fontBody: theme.font,
    h1Color: theme.h1Color, h2Color: theme.h2Color, h3Color: theme.h3Color,
    headingGlow: theme.glow, sectionDividers: theme.divider,
    tableStyle: theme.table, bulletSymbol: theme.bullet || '•',
  });
  // Table and bullet attributes are content formatting, so apply them in one
  // transaction rather than firing several independent commands.
  const tr = view.state.tr;
  let changed = 0;
  view.state.doc.descendants((node, pos) => {
    if (node.type.name === 'table') {
      tr.setNodeMarkup(pos, undefined, { ...node.attrs, style: theme.table });
      changed += 1;
    } else if (node.type.name === 'bullet_list') {
      tr.setNodeMarkup(pos, undefined, { ...node.attrs, bullet: theme.bullet || null });
      changed += 1;
    }
  });
  if (changed) view.dispatch(tr.scrollIntoView());
  ui.notify(`Applied “${name}” document theme${changed ? ` and updated ${changed} table/list block${changed === 1 ? '' : 's'}` : ''}.`, 'success');
  return true;
}

export function applyAcademicTheme(_view: EditorView, ui: AppApi, name: string): boolean {
  const theme = name === 'default' ? null : ACADEMIC_THEMES[name];
  if (name !== 'default' && !theme) { ui.notify('Unknown academic theme.', 'neutral'); return false; }
  const current = ui.getMeta();
  const patch: Partial<DocMeta> = theme ? {
    academicTheme: name,
    h1Color: theme.h1Color, h2Color: theme.h2Color, h3Color: theme.h3Color,
    pageColor: theme.pageBg, bodyFontSize: theme.fontSize, bodyLineHeight: theme.lineHeight,
    fontBody: theme.font, fontHeading: theme.headingFont,
    headingNumbering: theme.headingNum, chapterOpener: theme.chapterOpener,
    pageSetup: { ...current.pageSetup, margins: { top: mmToInches(theme.marginTB), bottom: mmToInches(theme.marginTB), left: mmToInches(theme.marginLR), right: mmToInches(theme.marginLR) } },
  } : {
    academicTheme: null, h1Color: '#2563eb', h2Color: '#dc2626', h3Color: '#16a34a',
    pageColor: '#ffffff', bodyFontSize: 11, bodyLineHeight: 1.6, fontBody: 'Calibri', fontHeading: null,
    headingNumbering: false, chapterOpener: false,
    pageSetup: { ...current.pageSetup, margins: { top: 1, bottom: 1, left: 1, right: 1 } },
  };
  ui.updateMeta(patch);
  ui.notify(name === 'default' ? 'Restored the default document style.' : `Applied the “${name}” academic theme.`, 'success');
  return true;
}

export function applyThemePreset(_view: EditorView, ui: AppApi, name: string): boolean {
  const preset = THEME_PRESETS[name];
  if (!preset) { ui.notify('Unknown theme preset.', 'neutral'); return false; }
  const current = ui.getMeta();
  ui.updateMeta({
    ...applyAcademicThemePatch(current, preset),
    pageColor: preset.pageBg ?? current.pageColor,
    language: preset.rtl ? 'ur' : current.language,
  });
  ui.notify(`Applied the “${name}” theme preset.`, 'success');
  return true;
}

function applyAcademicThemePatch(current: DocMeta, preset: Partial<import('./settings').AcademicTheme> & { dark?: boolean; rtl?: boolean }): Partial<DocMeta> {
  return {
    h1Color: preset.h1Color ?? current.h1Color,
    h2Color: preset.h2Color ?? current.h2Color,
    h3Color: preset.h3Color ?? current.h3Color,
    bodyFontSize: preset.fontSize ?? current.bodyFontSize,
    bodyLineHeight: preset.lineHeight ?? current.bodyLineHeight,
    fontBody: preset.font ?? current.fontBody,
    pageSetup: preset.marginTB != null || preset.marginLR != null ? {
      ...current.pageSetup,
      margins: {
        top: mmToInches(preset.marginTB ?? current.pageSetup.margins.top * 25.4),
        bottom: mmToInches(preset.marginTB ?? current.pageSetup.margins.bottom * 25.4),
        left: mmToInches(preset.marginLR ?? current.pageSetup.margins.left * 25.4),
        right: mmToInches(preset.marginLR ?? current.pageSetup.margins.right * 25.4),
      },
    } : current.pageSetup,
  };
}

export function applyPageColor(_view: EditorView, ui: AppApi, name: string): boolean {
  const color = PAGE_COLOR_PRESETS[name];
  if (!color) { ui.notify('Unknown page colour.', 'neutral'); return false; }
  ui.updateMeta({ pageColor: color });
  ui.notify(`Applied the ${name} page colour.`, 'success');
  return true;
}

export function applyFontPairing(_view: EditorView, ui: AppApi, name: string): boolean {
  const pair = FONT_PAIRINGS[name];
  if (!pair) { ui.notify('Unknown font pairing.', 'neutral'); return false; }
  ui.updateMeta({ fontBody: pair.body, fontHeading: pair.heading });
  ui.notify(`Applied “${pair.description}”`, 'success');
  return true;
}

export function toggleHeadingGlow(_view: EditorView, ui: AppApi): boolean {
  const enabled = !ui.getMeta().headingGlow;
  ui.updateMeta({ headingGlow: enabled });
  ui.notify(`Heading glow ${enabled ? 'enabled for screen only' : 'disabled'}.`, 'success');
  return true;
}

export function togglePageBorder(_view: EditorView, ui: AppApi): boolean {
  const enabled = !ui.getMeta().pageBorder;
  ui.updateMeta({ pageBorder: enabled });
  ui.notify(`Page border ${enabled ? 'enabled for screen and print' : 'removed'}.`, 'success');
  return true;
}

export function setPageBorderColor(_view: EditorView, ui: AppApi, color: string): boolean {
  if (!/^#[\da-f]{6}$/i.test(color)) { ui.notify('Choose a six-digit hex colour.', 'neutral'); return false; }
  ui.updateMeta({ pageBorderColor: color, pageBorder: true });
  ui.notify(`Page border colour set to ${color}.`, 'success');
  return true;
}

export function setBgPattern(_view: EditorView, ui: AppApi, pattern: PagePattern): boolean {
  ui.updateMeta({ bgPattern: pattern });
  ui.notify(pattern === 'none' ? 'Page background pattern removed.' : `Applied the ${pattern} page background pattern.`, 'success');
  return true;
}

export function setPageNumStyle(_view: EditorView, ui: AppApi, style: PageNumberStyle, custom = ''): boolean {
  ui.updateMeta({ pageNumberStyle: style, pageNumberCustom: custom, pageNumbers: style !== 'none' });
  ui.notify(style === 'none' ? 'Page numbers hidden.' : `Page number style set to ${style}.`, 'success');
  return true;
}

export function toggleMarginGuide(_view: EditorView, ui: AppApi): boolean {
  const enabled = !ui.getMeta().marginGuide;
  ui.updateMeta({ marginGuide: enabled });
  ui.notify(`Margin guide ${enabled ? 'shown on screen (not printed)' : 'hidden'}.`, 'success');
  return true;
}

export function applyWatermarkSettings(_view: EditorView, ui: AppApi, text: string, color: string, opacity: number, angle: number): boolean {
  if (!text.trim()) { ui.notify('Enter watermark text first.', 'neutral'); return false; }
  if (!/^#[\da-f]{6}$/i.test(color)) { ui.notify('Choose a six-digit hex colour.', 'neutral'); return false; }
  ui.updateMeta({ watermark: text.trim(), watermarkColor: color, watermarkOpacity: Math.max(1, Math.min(100, opacity)), watermarkAngle: Math.max(-180, Math.min(180, angle)) });
  ui.notify('Watermark applied to every printed page.', 'success');
  return true;
}

export function insertSectionBand(view: EditorView, ui: AppApi, color: string): boolean {
  if (!/^#[\da-f]{3,8}$/i.test(color)) { ui.notify('Choose a valid band colour.', 'neutral'); return false; }
  const { from, to, empty } = view.state.selection;
  const tr = view.state.tr;
  let changed = 0;
  view.state.doc.descendants((node, pos) => {
    if (node.type.name !== 'paragraph' && node.type.name !== 'heading') return;
    const start = pos + 1;
    const end = pos + node.nodeSize - 1;
    if (!empty && (end < from || start > to)) return;
    tr.setNodeMarkup(pos, undefined, { ...node.attrs, shading: color });
    changed += 1;
  });
  if (!changed) {
    const paragraph = schema.nodes.paragraph.create({ shading: color }, schema.text('Type your note here...'));
    const pos = empty ? from : to;
    tr.insert(pos, paragraph);
    changed = 1;
  }
  if (!changed) { ui.notify('Nothing to change.', 'neutral'); return false; }
  view.dispatch(tr.scrollIntoView());
  ui.notify(`Applied a section band to ${changed} block${changed === 1 ? '' : 's'}.`, 'success');
  return true;
}

export function applyTableStyleSetting(view: EditorView, ui: AppApi, style: TableStyle): boolean {
  return applyTableStyle(view, ui, style);
}

export function applyBulletSetting(view: EditorView, ui: AppApi, symbol: string): boolean {
  return applyBeautifulBullets(view, ui, symbol);
}

/**
 * EduPDF's conservative auto-fit rule: only shrink when the trailing page is
 * mostly empty, and only accept a candidate that actually removes a page.
 * The temporary clone is measured locally; it is never inserted into the
 * document or exported.
 */
export function autoFitToPage(view: EditorView, ui: AppApi): boolean {
  const pagination = getPagination(view);
  const meta = ui.getMeta();
  if (!pagination?.stride || !pagination.contentHeight) {
    ui.notify('Wait for measured pagination, then try Auto-fit again.', 'neutral');
    return false;
  }
  if (pagination.pages <= 1) {
    ui.notify('The document already fits on one page; no font change needed.', 'neutral');
    return false;
  }
  const geometry = geometryFor(meta.pageSetup);
  const host = view.dom;
  const width = host.getBoundingClientRect().width || geometry.contentWidth;
  const pageHeight = geometry.contentHeight;
  const measure = (size: number): number | null => {
    const clone = host.cloneNode(true) as HTMLElement;
    clone.style.position = 'fixed';
    clone.style.left = '-99999px';
    clone.style.top = '0';
    clone.style.width = `${width}px`;
    clone.style.fontSize = `${size}pt`;
    clone.style.lineHeight = String(meta.bodyLineHeight);
    clone.style.boxSizing = 'border-box';
    host.ownerDocument.body.appendChild(clone);
    const height = clone.scrollHeight;
    clone.remove();
    return height > 0 ? Math.max(1, Math.ceil(height / pageHeight)) : null;
  };
  let candidate: number | null = null;
  for (const factor of [0.95, 0.9]) {
    const size = Math.round(meta.bodyFontSize * factor * 10) / 10;
    const pages = measure(size);
    if (pages !== null && pages < pagination.pages) { candidate = size; break; }
  }
  if (candidate === null) {
    ui.notify('No 5% or 10% reduction removes a page, so the font was left unchanged.', 'neutral');
    return false;
  }
  const tr = view.state.tr;
  let changed = 0;
  view.state.doc.descendants((node, pos) => {
    if (!node.isText || !node.text) return;
    tr.addMark(pos, pos + node.nodeSize, schema.marks.textStyle.create({ fontSize: candidate }));
    changed += 1;
  });
  if (!changed) { ui.notify('There is no text to resize.', 'neutral'); return false; }
  ui.updateMeta({ bodyFontSize: candidate });
  view.dispatch(tr.scrollIntoView());
  ui.notify(`Auto-fit reduced document text to ${candidate}pt in one undo step.`, 'success');
  return true;
}
