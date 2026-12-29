import type { DocMeta } from '../../editor/docMeta';
import { PAGE_GAP, type PageGeometry } from '../../editor/geometry';
import { buildPageNumberLabel } from '../../editor/textTools';

function tokens(text: string, page: number, pages: number, name: string): string {
  return text
    .replace(/\{\{page\}\}/gi, String(page))
    .replace(/\{\{pages\}\}/gi, String(pages))
    .replace(/\{\{date\}\}/gi, new Date().toLocaleDateString())
    .replace(/\{\{name\}\}/gi, name);
}

export interface PageBackdropProps {
  pages: number;
  geometry: PageGeometry;
  meta: DocMeta;
  docName: string;
  pageColor: string | null;
}

/**
 * Draws the paper itself: one sheet per measured page, with the running header,
 * footer, page number and watermark the document asks for. The content flows
 * above it, so the two always share one set of measurements.
 */
export function PageBackdrop({ pages, geometry, meta, docName, pageColor }: PageBackdropProps) {
  const count = Math.max(1, pages);
  return (
    <div className="page-backdrop" aria-hidden="true">
      {Array.from({ length: count }, (_unused, index) => {
        const page = index + 1;
        const hideChrome = meta.differentFirstPage && page === 1;
        const header = hideChrome ? '' : tokens(meta.header, page, count, docName);
        const footer = hideChrome ? '' : tokens(meta.footer, page, count, docName);
        const numberLabel = meta.pageNumberStyle === 'none' ? '' : buildPageNumberLabel(page, meta.pageNumberStyle, meta.pageNumberCustom);
        const showNumber = meta.pageNumbers && !hideChrome && Boolean(numberLabel);
        return (
          <div
            key={page}
            className={`page-sheet${meta.pageBorder ? ' page-sheet--bordered' : ''}${meta.bgPattern !== 'none' ? ` page-sheet--${meta.bgPattern}` : ''}`}
            style={{
              top: index * (geometry.height + PAGE_GAP),
              height: geometry.height,
              background: pageColor ?? 'var(--page)',
              border: meta.pageBorder ? `3px solid ${meta.pageBorderColor}` : undefined,
              boxSizing: 'border-box',
            }}
          >
            {meta.watermark ? (
              <div className="page-sheet__watermark">
                <span style={{ color: meta.watermarkColor, opacity: meta.watermarkOpacity / 100, transform: `rotate(${meta.watermarkAngle}deg)` }}>{meta.watermark}</span>
              </div>
            ) : null}
            {header ? <div className="page-sheet__header">{header}</div> : null}
            {footer || showNumber ? (
              <div className="page-sheet__footer">
                <span>{footer}</span>
                {showNumber ? <span>{numberLabel}</span> : null}
              </div>
            ) : null}
            {meta.marginGuide ? <div className="margin-guide-overlay"><span className="mg-line mg-top" style={{ top: geometry.marginTop }} /><span className="mg-line mg-bottom" style={{ bottom: geometry.marginBottom }} /><span className="mg-line mg-left" style={{ left: geometry.marginLeft }} /><span className="mg-line mg-right" style={{ right: geometry.marginRight }} /><span className="mg-line mg-center" /><span className="mg-label" style={{ left: geometry.marginLeft + 4, top: geometry.marginTop + 4 }}>margin guide</span></div> : null}
          </div>
        );
      })}
    </div>
  );
}
