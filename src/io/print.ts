import type { EditorView } from 'prosemirror-view';
import { isSafePageColor, type DocMeta } from '../editor/docMeta';
import { geometryFor } from '../editor/geometry';
import { getPagination } from '../editor/plugins/pagination';
import { fontStack } from '../editor/schema';
import { buildPageNumberLabel } from '../editor/textTools';

export interface PrintOptions {
  view: EditorView;
  meta: DocMeta;
  name: string;
  paginated: boolean;
}

const pxToMm = (px: number): string => ((px * 25.4) / 96).toFixed(2);

const escapeHtml = (value: string): string =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function tokens(text: string, page: number, pages: number, name: string): string {
  return text
    .replace(/\{\{page\}\}/gi, String(page))
    .replace(/\{\{pages\}\}/gi, String(pages))
    .replace(/\{\{date\}\}/gi, new Date().toLocaleDateString())
    .replace(/\{\{name\}\}/gi, name);
}

function buildHeaderFooter(position: 'header' | 'footer', html: string): string {
  if (!html.trim()) return '';
  return `<div class="print-${position}" data-print-${position}>${html
    .split('\n')
    .map((line) => `<div>${escapeHtml(line)}</div>`)
    .join('')}</div>`;
}

function applyDocumentVariables(element: HTMLElement, meta: DocMeta): void {
  element.style.setProperty('--doc-font', fontStack(meta.fontBody));
  element.style.setProperty('--doc-heading-font', fontStack(meta.fontHeading ?? meta.fontBody));
  element.style.setProperty('--doc-font-size', `${meta.bodyFontSize}pt`);
  element.style.setProperty('--doc-line-height', String(meta.bodyLineHeight));
  element.style.setProperty('--h1-color', meta.h1Color);
  element.style.setProperty('--h2-color', meta.h2Color);
  element.style.setProperty('--h3-color', meta.h3Color);
  element.style.setProperty('--h1-size', `${meta.h1Size}pt`);
  element.style.setProperty('--h2-size', `${meta.h2Size}pt`);
  element.style.setProperty('--h3-size', `${meta.h3Size}pt`);
  element.style.setProperty('--pb-color', meta.pageBorderColor);
}

function cloneFlow(view: EditorView, contentWidth: number, keepGaps: boolean, meta: DocMeta): HTMLElement {
  const clone = (view.dom as HTMLElement).cloneNode(true) as HTMLElement;
  clone.classList.add('print-flow');
  clone.removeAttribute('spellcheck');
  clone.removeAttribute('contenteditable');
  clone.removeAttribute('aria-label');
  if (!keepGaps) clone.querySelectorAll('.doc-page-gap').forEach((el) => el.remove());
  clone.querySelectorAll('[contenteditable]').forEach((el) => el.removeAttribute('contenteditable'));
  clone.querySelectorAll('.find-hit, .doc-comment--active, .ProseMirror-selectednode').forEach((el) => {
    el.classList.remove('find-hit', 'find-hit--active', 'doc-comment--active', 'ProseMirror-selectednode');
  });
  clone.removeAttribute('contenteditable');
  clone.removeAttribute('spellcheck');
  clone.removeAttribute('role');
  clone.removeAttribute('aria-label');
  clone.style.width = `${contentWidth}px`;
  clone.style.padding = '0';
  clone.style.margin = '0';
  clone.style.minHeight = '0';
  clone.style.outline = 'none';
  clone.style.boxShadow = 'none';
  applyDocumentVariables(clone, meta);
  return clone;
}

/**
 * Print/PDF uses the same measured layout as the screen: each page shows the
 * slice of the flow that belongs to it, with its own header, footer, page
 * number and background. In Web and Read layout there are no page breaks to
 * copy, so the browser paginates the reflowed column with @page margins.
 */
export async function printDocument({ view, meta, name, paginated }: PrintOptions): Promise<void> {
  await document.fonts?.ready;

  const geometry = geometryFor(meta.pageSetup);
  const pagination = getPagination(view);
  const pages = Math.max(1, pagination?.pages ?? 1);
  const stride = pagination?.stride ?? geometry.height;

  if (paginated && pages > 80) {
    throw new Error('This document is longer than 80 pages. Export .docx instead, or print it in parts.');
  }

  const root = document.createElement('div');
  applyDocumentVariables(root, meta);
  root.id = 'print-root';
  root.setAttribute('aria-hidden', 'true');

  const pageStyle = document.createElement('style');
  pageStyle.id = 'print-page-style';

  const pageColor = isSafePageColor(meta.pageColor) ? meta.pageColor : '#FFFFFF';
  const pageChrome = (page: number, body: string): string => {
    const firstHidden = meta.differentFirstPage && page === 1;
    const headerText = firstHidden ? '' : tokens(meta.header, page, pages, name);
    const footerText = firstHidden ? '' : tokens(meta.footer, page, pages, name);
    const header = buildHeaderFooter('header', headerText);
    const numberLabel = meta.pageNumberStyle === 'none' ? '' : buildPageNumberLabel(page, meta.pageNumberStyle, meta.pageNumberCustom);
    const showNumber = meta.pageNumbers && !firstHidden && Boolean(numberLabel);
    const footer =
      buildHeaderFooter('footer', footerText) ||
      (showNumber ? '<div class="print-footer"></div>' : '');
    const number = showNumber ? `<div class="print-page-number">${escapeHtml(numberLabel)}</div>` : '';
    const watermark = meta.watermark
      ? `<div class="print-watermark" aria-hidden="true"><span style="color:${meta.watermarkColor};opacity:${meta.watermarkOpacity / 100};transform:rotate(${meta.watermarkAngle}deg)">${escapeHtml(meta.watermark)}</span></div>`
      : '';
    const headerTop = Math.max(18, Math.round(geometry.marginTop * 0.42));
    const footerBottom = Math.max(18, Math.round(geometry.marginBottom * 0.42));
    return `<section class="print-page${meta.pageBorder ? ' print-page--bordered' : ''}${meta.bgPattern !== 'none' ? ` print-page--${meta.bgPattern}` : ''}" style="width:${geometry.width}px;height:${geometry.height}px;background:${pageColor};--print-ml:${geometry.marginLeft}px;--print-mr:${geometry.marginRight}px;--print-mt:${headerTop}px;--print-mb:${footerBottom}px;--pb-color:${meta.pageBorderColor}">
      ${watermark}
      ${header}
      ${body}
      ${footer}
      ${number}
    </section>`;
  };

  if (paginated && pagination) {
    pageStyle.textContent = `@page { size: ${pxToMm(geometry.width)}mm ${pxToMm(geometry.height)}mm; margin: 0; }`;
    const baseClone = cloneFlow(view, geometry.contentWidth, true, meta);
    for (let index = 0; index < pages; index += 1) {
      const clone = baseClone.cloneNode(true) as HTMLElement;
      const offset = index * stride;
      const body = `<div class="print-slice" style="left:${geometry.marginLeft}px;top:${geometry.marginTop}px;width:${geometry.contentWidth}px;height:${geometry.contentHeight}px">
        <div class="print-content" style="top:${-offset}px;width:${geometry.contentWidth}px">${clone.outerHTML}</div>
      </div>`;
      root.insertAdjacentHTML('beforeend', pageChrome(index + 1, body));
    }
  } else {
    // Fallback used only when no pagination is available: the browser paginates
    // the reflowed column with the document's margins. No header, footer or
    // page number is invented here, because there are no measured pages.
    pageStyle.textContent = `@page { size: ${pxToMm(geometry.width)}mm ${pxToMm(geometry.height)}mm; margin: ${pxToMm(geometry.marginTop)}mm ${pxToMm(geometry.marginRight)}mm ${pxToMm(geometry.marginBottom)}mm ${pxToMm(geometry.marginLeft)}mm; }`;
    const clone = cloneFlow(view, geometry.contentWidth, false, meta);
    root.innerHTML = `<div class="print-reflow" style="width:${geometry.contentWidth}px;background:${pageColor}">${clone.outerHTML}</div>`;
  }

  if (meta.endnotes.length) {
    const notes = [...meta.endnotes].sort((a, b) => a.id - b.id);
    root.insertAdjacentHTML(
      'beforeend',
      `<section class="print-notes" style="padding:${geometry.marginTop}px ${geometry.marginRight}px ${geometry.marginBottom}px ${geometry.marginLeft}px">
        <h2 class="print-notes__title">Notes</h2>
        <ol class="print-notes__list">${notes.map((note) => `<li>${escapeHtml(note.text)}</li>`).join('')}</ol>
      </section>`,
    );
  }

  document.head.appendChild(pageStyle);
  document.body.appendChild(root);
  document.body.classList.add('printing');

  // Let images finish decoding so nothing prints blank.
  await Promise.all(
    [...root.querySelectorAll('img')].map((img) => (img.decode ? img.decode().catch(() => undefined) : Promise.resolve(undefined))),
  );

  const cleanup = () => {
    window.removeEventListener('afterprint', cleanup);
    root.remove();
    pageStyle.remove();
    document.body.classList.remove('printing');
  };
  window.addEventListener('afterprint', cleanup, { once: true });
  try {
    window.print();
  } catch (error) {
    cleanup();
    throw error;
  }
  // Browsers that do not emit afterprint still get cleaned up on the next print.
  setTimeout(() => {
    if (document.body.classList.contains('printing')) cleanup();
  }, 60_000);
}
