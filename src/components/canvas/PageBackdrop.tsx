import type { DocMeta } from '../../editor/docMeta';
import { PAGE_GAP, type PageGeometry } from '../../editor/geometry';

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
        return (
          <div
            key={page}
            className="page-sheet"
            style={{
              top: index * (geometry.height + PAGE_GAP),
              height: geometry.height,
              background: pageColor ?? 'var(--page)',
            }}
          >
            {meta.watermark ? (
              <div className="page-sheet__watermark">
                <span>{meta.watermark}</span>
              </div>
            ) : null}
            {header ? <div className="page-sheet__header">{header}</div> : null}
            {footer || (meta.pageNumbers && !hideChrome) ? (
              <div className="page-sheet__footer">
                <span>{footer}</span>
                {meta.pageNumbers && !hideChrome ? <span>{page}</span> : null}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
