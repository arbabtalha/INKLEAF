/* Document-only design presets ported from EduPDF. These never change the app UI accent. */

export type TableStyle = 'default' | 'colorful' | 'striped' | 'minimal' | 'thick' | 'mcq';
export type PagePattern = 'none' | 'grid' | 'lines';
export type PageNumberStyle = 'arabic' | 'roman' | 'none' | 'custom';
export type CoverStyle = 'classic' | 'modern' | 'minimal' | 'urdu';

export interface StyleTheme {
  h1Color: string;
  h2Color: string;
  h3Color: string;
  pageBg: string;
  font: string;
  glow: boolean;
  divider: boolean;
  table: TableStyle;
  bullet: string;
}

export const STYLE_THEMES: Record<string, StyleTheme> = {
  elegant: { h1Color: '#1e293b', h2Color: '#475569', h3Color: '#64748b', pageBg: '#fffefb', font: 'Cambria', glow: false, divider: true, table: 'minimal', bullet: '✦' },
  vibrant: { h1Color: '#7c3aed', h2Color: '#db2777', h3Color: '#0891b2', pageBg: '#ffffff', font: 'DM Sans', glow: true, divider: true, table: 'colorful', bullet: '➤' },
  classicAcademic: { h1Color: '#1e3a8a', h2Color: '#1e40af', h3Color: '#334155', pageBg: '#ffffff', font: 'Times New Roman', glow: false, divider: false, table: 'thick', bullet: '' },
  warm: { h1Color: '#9a3412', h2Color: '#c2410c', h3Color: '#b45309', pageBg: '#fffdf7', font: 'Lora', glow: false, divider: true, table: 'striped', bullet: '◆' },
  minimalist: { h1Color: '#111111', h2Color: '#333333', h3Color: '#555555', pageBg: '#ffffff', font: 'Arial', glow: false, divider: false, table: 'minimal', bullet: '' },
  bold: { h1Color: '#dc2626', h2Color: '#1e293b', h3Color: '#0f766e', pageBg: '#ffffff', font: 'Calibri', glow: true, divider: true, table: 'thick', bullet: '●' },
};

export interface AcademicTheme {
  h1Color: string;
  h2Color: string;
  h3Color: string;
  pageBg: string;
  fontSize: number;
  lineHeight: number;
  marginTB: number;
  marginLR: number;
  font: string;
  headingFont: string;
  headingNum: boolean;
  chapterOpener: boolean;
}

export const ACADEMIC_THEMES: Record<string, AcademicTheme> = {
  research: { h1Color: '#1e3a8a', h2Color: '#1e40af', h3Color: '#334155', pageBg: '#ffffff', fontSize: 12, lineHeight: 2, marginTB: 25, marginLR: 25, font: 'Times New Roman', headingFont: 'Times New Roman', headingNum: true, chapterOpener: false },
  labreport: { h1Color: '#0f766e', h2Color: '#0e7490', h3Color: '#155e75', pageBg: '#ffffff', fontSize: 12, lineHeight: 1.5, marginTB: 20, marginLR: 20, font: 'Arial', headingFont: 'Calibri', headingNum: true, chapterOpener: false },
  thesis: { h1Color: '#1e293b', h2Color: '#334155', h3Color: '#475569', pageBg: '#ffffff', fontSize: 12, lineHeight: 1.5, marginTB: 25, marginLR: 30, font: 'Times New Roman', headingFont: 'Cambria', headingNum: true, chapterOpener: true },
  termpaper: { h1Color: '#7c2d12', h2Color: '#9a3412', h3Color: '#b45309', pageBg: '#fffdf7', fontSize: 13, lineHeight: 1.8, marginTB: 20, marginLR: 22, font: 'Lora', headingFont: 'Cambria', headingNum: false, chapterOpener: false },
  bookreport: { h1Color: '#581c87', h2Color: '#7c3aed', h3Color: '#9333ea', pageBg: '#fefcf9', fontSize: 13, lineHeight: 1.7, marginTB: 18, marginLR: 20, font: 'Lora', headingFont: 'Cambria', headingNum: false, chapterOpener: false },
};

export const PAGE_COLOR_PRESETS: Record<string, string> = {
  white: '#ffffff', warm: '#fffaf0', cool: '#f5f9ff', cream: '#fdf6e3', mint: '#f3fbf6', blush: '#fff5f7', slate: '#f4f5f7',
};

export interface HeadingPreset {
  h1Color: string;
  h2Color: string;
  h3Color: string;
  h1Em: number;
  h2Em: number;
  h3Em: number;
}

export const HEADING_PRESETS: Record<string, HeadingPreset> = {
  bold: { h1Color: '#1e293b', h2Color: '#dc2626', h3Color: '#0f766e', h1Em: 1.8, h2Em: 1.4, h3Em: 1.15 },
  soft: { h1Color: '#7c93c9', h2Color: '#9badd8', h3Color: '#b9c8e8', h1Em: 1.6, h2Em: 1.3, h3Em: 1.1 },
  royal: { h1Color: '#581c87', h2Color: '#7c3aed', h3Color: '#a855f7', h1Em: 1.7, h2Em: 1.35, h3Em: 1.12 },
  earthy: { h1Color: '#78350f', h2Color: '#b45309', h3Color: '#d97706', h1Em: 1.6, h2Em: 1.3, h3Em: 1.1 },
  monochrome: { h1Color: '#111111', h2Color: '#444444', h3Color: '#777777', h1Em: 1.6, h2Em: 1.3, h3Em: 1.1 },
  ocean: { h1Color: '#0c4a6e', h2Color: '#0369a1', h3Color: '#0891b2', h1Em: 1.65, h2Em: 1.32, h3Em: 1.1 },
};

export interface FontPairing {
  heading: string | null;
  body: string;
  description: string;
}

/** Only fonts already bundled by INKLEAF (or their metric-compatible packages). */
export const FONT_PAIRINGS: Record<string, FontPairing> = {
  classic: { heading: 'Cambria', body: 'Lora', description: 'Cambria headings + Lora body — timeless academic look.' },
  modern: { heading: 'Calibri', body: 'DM Sans', description: 'Calibri headings + DM Sans body — clean and modern.' },
  elegant: { heading: 'Cambria', body: 'Lora', description: 'Cambria headings + Lora body — elegant and formal.' },
  tech: { heading: 'Arial', body: 'DM Sans', description: 'Arial headings + DM Sans body — technical reports.' },
  formal: { heading: 'Times New Roman', body: 'Times New Roman', description: 'Times New Roman throughout — a widely accepted formal style.' },
  none: { heading: null, body: 'Calibri', description: 'Single font throughout (default).' },
};

export const THEME_PRESETS: Record<string, Partial<AcademicTheme> & { dark?: boolean; rtl?: boolean }> = {
  exam: { h1Color: '#1e40af', h2Color: '#dc2626', h3Color: '#059669', pageBg: '#ffffff', fontSize: 13, lineHeight: 1.5, marginTB: 10, marginLR: 12, font: 'Arial', dark: false, rtl: false },
  study: { h1Color: '#7c3aed', h2Color: '#2563eb', h3Color: '#16a34a', pageBg: '#fdf6e3', fontSize: 14, lineHeight: 1.7, marginTB: 12, marginLR: 14, font: 'Lora', dark: false, rtl: false },
  report: { h1Color: '#1e293b', h2Color: '#334155', h3Color: '#475569', pageBg: '#ffffff', fontSize: 12, lineHeight: 1.5, marginTB: 15, marginLR: 15, font: 'Times New Roman', dark: false, rtl: false },
  dark: { h1Color: '#60a5fa', h2Color: '#f87171', h3Color: '#4ade80', pageBg: '#1a1a1a', fontSize: 13, lineHeight: 1.6, marginTB: 10, marginLR: 12, font: 'Calibri', dark: true, rtl: false },
  urdu: { h1Color: '#1e3a8a', h2Color: '#dc2626', h3Color: '#16a34a', pageBg: '#fffdf0', fontSize: 15, lineHeight: 1.9, marginTB: 12, marginLR: 14, font: 'Noto Nastaliq Urdu', dark: false, rtl: true },
};

export const DIVIDER_CHARS: Record<string, string> = {
  simple: '---', double: '════════════════════', star: '✦ ✦ ✦ ✦ ✦ ✦ ✦ ✦ ✦ ✦',
  wavy: '〰〰〰〰〰〰〰〰〰〰', dots: '· · · · · · · · · · · · · · ·',
  arrow: '→ → → → → → → → → →', diamond: '◆ ◇ ◆ ◇ ◆ ◇ ◆ ◇ ◆ ◇', urdu: '۔ ۔ ۔ ۔ ۔ ۔ ۔ ۔ ۔ ۔ ۔ ۔ ۔ ۔ ۔',
};

export const CALLOUT_DEFS: Record<string, { label: string; color: string; background: string }> = {
  info: { label: 'Information', color: '#3b82f6', background: '#eff6ff' },
  warning: { label: 'Warning', color: '#f59e0b', background: '#fffbeb' },
  tip: { label: 'Tip', color: '#10b981', background: '#f0fdf4' },
  note: { label: 'Note', color: '#6366f1', background: '#faf5ff' },
  important: { label: 'Important', color: '#ef4444', background: '#fef2f2' },
  urdu: { label: 'نوٹ', color: '#1e3a8a', background: '#fffdf0' },
};
