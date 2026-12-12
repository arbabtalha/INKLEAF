import { useMemo, useState } from 'react';
import { TextSelection } from 'prosemirror-state';
import type { Node as PMNode } from 'prosemirror-model';
import { useApp } from '../AppContext';
import { Icon } from '../ui/Icon';

interface HeadingEntry {
  level: number;
  text: string;
  pos: number;
}

function collectHeadings(doc: PMNode | undefined): HeadingEntry[] {
  if (!doc) return [];
  const headings: HeadingEntry[] = [];
  doc.descendants((node, pos) => {
    if (node.type.name === 'heading') {
      headings.push({ level: Number(node.attrs.level) || 1, text: node.textContent.trim() || 'Untitled heading', pos });
      return false;
    }
    return true;
  });
  return headings;
}

export function OutlinePane() {
  const { ui, view, revision, api } = useApp();
  const [tab, setTab] = useState<'headings' | 'pages'>('headings');
  const [query, setQuery] = useState('');
  const headings = useMemo(() => collectHeadings(view?.state.doc), [view, revision]);
  const filtered = query ? headings.filter((heading) => heading.text.toLowerCase().includes(query.toLowerCase())) : headings;

  const jump = (pos: number) => {
    if (!view) return;
    const selection = TextSelection.near(view.state.doc.resolve(Math.min(view.state.doc.content.size, pos + 1)));
    view.dispatch(view.state.tr.setSelection(selection).scrollIntoView());
    view.focus();
  };

  return (
    <aside className="outline-pane" aria-label="Navigation pane">
      <div className="pane__head">
        <span className="pane__title">Navigate</span>
        <div className="pane__actions">
          <button type="button" className="icon-btn icon-btn--sm icon-btn--close" onClick={() => api.setPane(null)} aria-label="Close navigation pane" title="Close">
            <Icon name="x-lg" size={13} />
          </button>
        </div>
      </div>
      <div className="pane-tabs" role="tablist" aria-label="Navigation view">
        <button type="button" role="tab" className="pane-tab" aria-selected={tab === 'headings'} onClick={() => setTab('headings')}>
          Headings
        </button>
        <button type="button" role="tab" className="pane-tab" aria-selected={tab === 'pages'} onClick={() => setTab('pages')}>
          Pages
        </button>
      </div>

      {tab === 'headings' ? (
        <>
          <div className="pane-search">
            <input
              className="field"
              placeholder="Filter headings"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              aria-label="Filter headings"
              style={{ height: 28, fontSize: 12 }}
            />
          </div>
          <div className="pane__body">
            {filtered.length === 0 ? (
              <div className="pane-empty">
                <strong>{headings.length ? 'No headings match' : 'No headings yet'}</strong>
                {headings.length ? 'Clear the filter to see every heading.' : 'Apply Heading 1, 2 or 3 to build an outline.'}
              </div>
            ) : (
              <div className="outline-list">
                {filtered.map((heading) => (
                  <button
                    type="button"
                    key={`${heading.pos}-${heading.level}`}
                    className={`outline-item outline-item--${heading.level}`}
                    onClick={() => jump(heading.pos)}
                    title={`Level ${heading.level} heading`}
                  >
                    <span className="outline-item__marker">{heading.level}</span>
                    <span>{heading.text}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="pane__body">
          <div className="outline-list">
            {Array.from({ length: Math.max(1, ui.pageCount) }, (_value, index) => (
              <button type="button" key={index} className="page-row" onClick={() => api.goToPage(index + 1)} title={`Go to page ${index + 1}`}>
                <span className="page-row__num">{index + 1}</span>
                <span className="page-row__preview" aria-hidden="true" />
                <span>Page {index + 1}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </aside>
  );
}
