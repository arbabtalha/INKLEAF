import { useEffect, useRef } from 'react';
import type { Node as PMNode } from 'prosemirror-model';
import type { EditorView } from 'prosemirror-view';
import type { UIState } from '../../app/types';
import type { DocMeta } from '../../editor/docMeta';
import type { Margins, PageGeometry } from '../../editor/geometry';
import { PAGE_GAP } from '../../editor/geometry';
import type { PaginationConfig } from '../../editor/plugins/pagination';
import { refreshPagination } from '../../editor/plugins/pagination';
import { createEditor, type EditorCallbacks } from '../../editor/editor';
import { PageBackdrop } from './PageBackdrop';
import { Ruler } from './Ruler';
import { EmptyState } from './EmptyState';
import { fontStack } from '../../editor/schema';

export interface EditorCanvasProps {
  initialDoc: PMNode;
  uiState: UIState;
  meta: DocMeta;
  geometry: PageGeometry;
  pageCount: number;
  streamHeight: number;
  isEmpty: boolean;
  pageColor: string | null;
  getPaginationConfig: () => PaginationConfig;
  callbacks: Omit<EditorCallbacks, 'getPaginationConfig'>;
  onReady: (view: EditorView) => void;
  onMarginsChange: (margins: Margins) => void;
}

export function EditorCanvas({
  initialDoc,
  uiState,
  meta,
  geometry,
  pageCount,
  streamHeight,
  isEmpty,
  pageColor,
  getPaginationConfig,
  callbacks,
  onReady,
  onMarginsChange,
}: EditorCanvasProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const callbacksRef = useRef(callbacks);
  const configRef = useRef(getPaginationConfig);
  callbacksRef.current = callbacks;
  configRef.current = getPaginationConfig;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const view = createEditor(host, initialDoc, {
      ...callbacksRef.current,
      getPaginationConfig: () => configRef.current(),
    });
    viewRef.current = view;
    onReady(view);
    void document.fonts?.ready.then(() => {
      if (viewRef.current === view) refreshPagination(view);
    });
    return () => {
      view.destroy();
      if (viewRef.current === view) viewRef.current = null;
    };
    // The editor is rebuilt only when the document identity changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const zoom = uiState.zoom;
  const isPrint = uiState.viewMode === 'print';
  const scaledWidth = geometry.width * (isPrint ? zoom : 1);
  const stageHeight = Math.max(
    geometry.height + geometry.marginBottom,
    geometry.marginTop + streamHeight + geometry.marginBottom,
    pageCount * geometry.height + (pageCount - 1) * PAGE_GAP,
  );
  const scaledHeight = isPrint ? stageHeight * zoom : 0;

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.setProps({ editable: () => uiState.documentMode === 'editing' && uiState.viewMode !== 'read' });
    view.dom.setAttribute('spellcheck', uiState.spellcheck ? 'true' : 'false');
    view.dom.setAttribute('lang', meta.language);
    view.dom.setAttribute('dir', meta.language === 'ur' || meta.language === 'ar' ? 'rtl' : 'ltr');
    refreshPagination(view);
  }, [uiState.viewMode, uiState.documentMode, uiState.spellcheck, meta.language, geometry.width, geometry.height, geometry.marginTop, geometry.marginBottom, geometry.marginLeft, geometry.marginRight, zoom]);

  const pages = Math.max(1, pageCount);

  const pageVars: Record<string, string> = {
    '--page-mt': `${geometry.marginTop}px`,
    '--page-mb': `${geometry.marginBottom}px`,
    '--page-ml': `${geometry.marginLeft}px`,
    '--page-mr': `${geometry.marginRight}px`,
    '--page-strip': `${geometry.marginTop + streamHeight}px`,
    '--page-bg': pageColor ?? 'var(--page)',
    '--doc-font': fontStack(meta.fontBody),
    '--doc-heading-font': fontStack(meta.fontHeading ?? meta.fontBody),
    '--doc-font-size': `${meta.bodyFontSize}pt`,
    '--doc-line-height': String(meta.bodyLineHeight),
    '--h1-color': meta.h1Color,
    '--h2-color': meta.h2Color,
    '--h3-color': meta.h3Color,
    '--h1-size': `${meta.h1Size}pt`,
    '--h2-size': `${meta.h2Size}pt`,
    '--h3-size': `${meta.h3Size}pt`,
    '--heading-glow': meta.headingGlow ? '0 2px 8px rgba(0,0,0,.22)' : 'none',
  };

  return (
    <div
      className={`canvas-area${isPrint ? '' : ` canvas-${uiState.viewMode}`}${uiState.focusMode ? ' focus-mode' : ''}${uiState.showMarks ? ' show-marks' : ''}`}
      data-view={uiState.viewMode}
    >
      <div className="canvas-scroll">
        <div className="ruler-slot">{isPrint && uiState.ruler ? <Ruler geometry={geometry} zoom={zoom} onChangeMargins={onMarginsChange} /> : null}</div>
        <div
          className={`page-scaled${isPrint ? '' : ' page-scaled--flow'}`}
          style={isPrint ? { width: scaledWidth, height: scaledHeight } : undefined}
        >
          <div
            className={`page-inner${isPrint ? '' : ' page-inner--flow'}${meta.headingGlow ? ' doc-heading-glow' : ''}`}
            style={
              isPrint
                ? { ...pageVars, width: geometry.width, height: stageHeight, transform: `scale(${zoom})` }
                : pageVars
            }
          >
            {isPrint ? <PageBackdrop pages={pages} geometry={geometry} meta={meta} docName={uiState.docName} pageColor={pageColor} /> : null}
            <div className="page-flow">
              <div className="editor-host" ref={hostRef} />
            </div>
            {isEmpty && isPrint ? (
              <div className="doc-empty-layer">
                <EmptyState />
              </div>
            ) : null}
          </div>
        </div>
        <div className="canvas-bottom-pad" />
      </div>
    </div>
  );
}
