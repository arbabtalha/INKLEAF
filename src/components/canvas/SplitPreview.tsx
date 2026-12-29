import { useMemo } from 'react';
import { useApp } from '../AppContext';
import { docToHtml } from '../../editor/html';
import { fontStack } from '../../editor/schema';

/** A live, read-only rendering of the same ProseMirror document. */
export function SplitPreview() {
  const { view, revision, ui } = useApp();
  const html = useMemo(() => view ? docToHtml(view.state.doc) : '', [view, revision]);
  const meta = ui.meta;
  const style = {
    '--page-bg': meta.pageColor ?? 'var(--page)',
    '--font-doc': fontStack(meta.fontBody),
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
  } as React.CSSProperties;
  return (
    <aside className="split-preview" aria-label="Read-only live page preview" aria-readonly="true">
      <div className="split-preview__bar"><strong>Live page</strong><span>Read only</span></div>
      <div className={`split-preview__paper${meta.headingGlow ? ' doc-heading-glow' : ''}`} style={style}>
        <div className="split-preview__content" dangerouslySetInnerHTML={{ __html: html }} />
      </div>
      <p className="split-preview__hint">{ui.docName} · updates as you edit</p>
    </aside>
  );
}
