import { useEffect, useRef, useState } from 'react';
import { useApp } from '../AppContext';
import { Icon } from '../ui/Icon';
import {
  clearFind,
  getFindState,
  replaceActiveMatch,
  replaceAllMatches,
  setFind,
  stepFind,
  type FindOptions,
} from '../../editor/plugins/find';

export function FindPane() {
  const { ui, view, revision, api } = useApp();
  const writable = ui.documentMode === 'editing' && ui.viewMode !== 'read';
  const inputRef = useRef<HTMLInputElement>(null);
  const live = view ? getFindState(view) : null;
  const [query, setQuery] = useState('');
  const [replacement, setReplacement] = useState('');
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [wholeWord, setWholeWord] = useState(false);

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  const options: FindOptions = { query, caseSensitive, wholeWord };

  const push = (next: Partial<FindOptions>) => {
    if (!view) return;
    const merged = { ...options, ...next };
    setFind(view, merged);
  };

  const matches = live?.matches ?? [];
  const active = live?.active ?? -1;
  void revision;

  return (
    <div className="find-box">
      <div className="find-input-row">
        <div className="link-input" style={{ flex: 1 }}>
          <Icon name="search" size={13} />
          <input
            ref={inputRef}
            className="field"
            placeholder="Find in document"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              if (view) setFind(view, { ...options, query: event.target.value });
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && view) stepFind(view, event.shiftKey ? -1 : 1);
              if (event.key === 'Escape') api.setPane(null);
            }}
            aria-label="Find in document"
          />
        </div>
      </div>
      <div className="find-options">
        <label className="check">
          <input
            type="checkbox"
            checked={caseSensitive}
            onChange={(event) => {
              setCaseSensitive(event.target.checked);
              push({ caseSensitive: event.target.checked });
            }}
          />
          Match case
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={wholeWord}
            onChange={(event) => {
              setWholeWord(event.target.checked);
              push({ wholeWord: event.target.checked });
            }}
          />
          Whole word
        </label>
        <span className="find-count">{query ? (matches.length ? `${active + 1} of ${matches.length}` : 'No matches') : ''}</span>
      </div>
      <div className="find-actions">
        <button type="button" className="btn btn--outline btn--sm" onClick={() => view && stepFind(view, -1)} disabled={!matches.length} title="Previous match (Shift+Enter)">
          <Icon name="chevron-up" size={12} /> Previous
        </button>
        <button type="button" className="btn btn--outline btn--sm" onClick={() => view && stepFind(view, 1)} disabled={!matches.length} title="Next match (Enter)">
          Next <Icon name="chevron-down" size={12} />
        </button>
      </div>

      <div className="form-row" style={{ marginTop: 6 }}>
        <label className="label" htmlFor="find-replacement">
          Replace with
        </label>
        <input
          id="find-replacement"
          className="field"
          value={replacement}
          onChange={(event) => setReplacement(event.target.value)}
          placeholder="Replacement text"
        />
      </div>
      <div className="find-actions">
        <button
          type="button"
          className="btn btn--outline btn--sm"
          onClick={() => view && replaceActiveMatch(view, replacement)}
          disabled={!writable || !matches.length || active < 0}
          title="Replace the highlighted match"
        >
          Replace
        </button>
        <button
          type="button"
          className="btn btn--outline btn--sm"
          onClick={() => {
            if (!view || !query) return;
            const count = replaceAllMatches(view, replacement);
            api.notify(count ? `Replaced ${count} ${count === 1 ? 'match' : 'matches'}.` : 'Nothing to replace.', count ? 'success' : 'neutral');
          }}
          disabled={!writable || !matches.length}
          title="Replace every match"
        >
          Replace all
        </button>
      </div>
      <div className="find-actions" style={{ marginTop: 2 }}>
        <button
          type="button"
          className="btn btn--ghost btn--sm"
          onClick={() => api.setPane(null)}
          title="Close find"
        >
          Close
        </button>
        <button
          type="button"
          className="btn btn--ghost btn--sm"
          onClick={() => {
            setQuery('');
            setReplacement('');
            if (view) {
              clearFind(view);
              setCaseSensitive(false);
              setWholeWord(false);
            }
          }}
          title="Clear the search"
        >
          Clear
        </button>
      </div>
    </div>
  );
}
