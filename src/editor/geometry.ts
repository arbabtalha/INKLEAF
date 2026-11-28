/** Page geometry. All document lengths are CSS pixels at 96 dpi. */

export type PageSizeId = 'a4' | 'letter' | 'legal' | 'a5';

export interface PageSizeDef {
  id: PageSizeId;
  label: string;
  /** Portrait width in px at 96 dpi. */
  width: number;
  /** Portrait height in px at 96 dpi. */
  height: number;
  /** CSS length pair for @page. */
  css: string;
}

export const PAGE_SIZES: Record<PageSizeId, PageSizeDef> = {
  a4: { id: 'a4', label: 'A4', width: 794, height: 1123, css: '210mm 297mm' },
  letter: { id: 'letter', label: 'Letter', width: 816, height: 1056, css: '8.5in 11in' },
  legal: { id: 'legal', label: 'Legal', width: 816, height: 1344, css: '8.5in 14in' },
  a5: { id: 'a5', label: 'A5', width: 559, height: 794, css: '148mm 210mm' },
};

export interface Margins {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export interface PageSetup {
  size: PageSizeId;
  orientation: 'portrait' | 'landscape';
  margins: Margins;
}

export const DEFAULT_PAGE_SETUP: PageSetup = {
  size: 'a4',
  orientation: 'portrait',
  margins: { top: 1, bottom: 1, left: 1, right: 1 },
};

export const MARGIN_PRESETS: { id: string; label: string; margins: Margins }[] = [
  { id: 'normal', label: 'Normal — 1" all round', margins: { top: 1, bottom: 1, left: 1, right: 1 } },
  { id: 'narrow', label: 'Narrow — 0.5" all round', margins: { top: 0.5, bottom: 0.5, left: 0.5, right: 0.5 } },
  { id: 'wide', label: 'Wide — 2" left and right', margins: { top: 1, bottom: 1, left: 2, right: 2 } },
  { id: 'moderate', label: 'Moderate — 1" top and bottom, 0.75" sides', margins: { top: 1, bottom: 1, left: 0.75, right: 0.75 } },
];

export interface PageGeometry {
  width: number;
  height: number;
  margins: Margins;
  marginTop: number;
  marginBottom: number;
  marginLeft: number;
  marginRight: number;
  contentWidth: number;
  contentHeight: number;
}

export function geometryFor(setup: PageSetup): PageGeometry {
  const size = PAGE_SIZES[setup.size] ?? PAGE_SIZES.a4;
  const portrait = setup.orientation !== 'landscape';
  const width = portrait ? size.width : size.height;
  const height = portrait ? size.height : size.width;
  const clamped = (v: number, max: number) => Math.min(Math.max(Number.isFinite(v) ? v : 1, 0.2), max);
  const marginTop = Math.round(clamped(setup.margins.top, 4) * 96);
  const marginBottom = Math.round(clamped(setup.margins.bottom, 4) * 96);
  const marginLeft = Math.round(clamped(setup.margins.left, 4) * 96);
  const marginRight = Math.round(clamped(setup.margins.right, 4) * 96);
  return {
    width,
    height,
    margins: { ...setup.margins },
    marginTop,
    marginBottom,
    marginLeft,
    marginRight,
    contentWidth: Math.max(120, width - marginLeft - marginRight),
    contentHeight: Math.max(160, height - marginTop - marginBottom),
  };
}

/** Visual gap between two pages on the workspace, in px. */
export const PAGE_GAP = 26;
