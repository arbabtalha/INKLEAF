import { useMemo, useState } from 'react';
import { Dialog } from '../ui/Dialog';
import { useApp } from '../AppContext';
import { TEMPLATES } from '../../editor/templates';
import { filterTemplates, templateInitial } from '../../editor/templateSearch';
import { Icon } from '../ui/Icon';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
const CATEGORIES = ['All', ...new Set(TEMPLATES.map((template) => template.category).sort((a, b) => a.localeCompare(b)))];

export function TemplatesDialog() {
  const { api } = useApp();
  const [selectedId, setSelectedId] = useState('blank');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [letter, setLetter] = useState('All');

  const templates = useMemo(
    () => filterTemplates(TEMPLATES, { query, category, letter }),
    [query, category, letter],
  );
  const categoryMatches = useMemo(
    () => filterTemplates(TEMPLATES, { query, category }),
    [query, category],
  );
  const selected = templates.find((template) => template.id === selectedId) ?? templates[0] ?? null;
  const availableLetters = useMemo(
    () => new Set(categoryMatches.map((template) => templateInitial(template.name)).filter((initial): initial is string => Boolean(initial))),
    [categoryMatches],
  );

  const openTemplate = (id: string) => {
    api.closeDialog();
    api.newDocument(id);
  };

  const clearFilters = () => {
    setQuery('');
    setCategory('All');
    setLetter('All');
  };

  return (
    <Dialog
      title="Choose a template"
      eyebrow="100 ready-to-edit starting points"
      description="Search by name, topic, or related keywords. Browse alphabetically or narrow the collection by category. Your current document stays safe."
      onClose={api.closeDialog}
      width={1000}
      footer={
        <>
          <span className="template-selection-note">{selected ? `Selected: ${selected.name}` : 'No template selected'}</span>
          <button type="button" className="btn btn--ghost" onClick={api.closeDialog}>
            Cancel
          </button>
          <button type="button" className="btn btn--primary" onClick={() => selected && openTemplate(selected.id)} disabled={!selected}>
            {selected ? `Use ${selected.name}` : 'No match'}
          </button>
        </>
      }
    >
      <div className="template-browser">
        <div className="template-browser__toolbar">
          <div className="template-search">
            <Icon name="search" size={16} />
            <label className="sr-only" htmlFor="template-search-input">Search templates by name, topic, or keyword</label>
            <input
              id="template-search-input"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search 100 templates… try ‘budget’, ‘lesson’, or ‘Urdu’"
              autoComplete="off"
              spellCheck={false}
            />
            {query && (
              <button type="button" className="template-search__clear" onClick={() => setQuery('')} aria-label="Clear template search">
                <Icon name="x-lg" size={12} />
              </button>
            )}
          </div>
          <label className="template-category-filter">
            <span className="sr-only">Filter templates by category</span>
            <select className="field" value={category} onChange={(event) => setCategory(event.target.value)} aria-label="Filter templates by category">
              {CATEGORIES.map((item) => <option key={item} value={item}>{item === 'All' ? 'All categories' : item}</option>)}
            </select>
          </label>
        </div>

        <div className="template-alphabet" role="group" aria-label="Browse templates by first letter">
          <button type="button" className={`template-alphabet__key${letter === 'All' ? ' is-active' : ''}`} onClick={() => setLetter('All')} aria-pressed={letter === 'All'}>
            All
          </button>
          {ALPHABET.map((initial) => (
            <button
              type="button"
              key={initial}
              className={`template-alphabet__key${letter === initial ? ' is-active' : ''}`}
              onClick={() => setLetter(initial)}
              aria-pressed={letter === initial}
              aria-label={`Templates starting with ${initial}`}
              disabled={!availableLetters.has(initial)}
            >
              {initial}
            </button>
          ))}
        </div>

        <div className="template-browser__summary" aria-live="polite">
          <span><strong>{templates.length}</strong> {templates.length === 1 ? 'template' : 'templates'}</span>
          {(query || category !== 'All' || letter !== 'All') && (
            <button type="button" className="template-browser__reset" onClick={clearFilters}>Clear filters</button>
          )}
        </div>

        {templates.length ? (
          <div className="template-grid">
            {templates.map((candidate) => (
              <button
                type="button"
                key={candidate.id}
                className={`template-card${selected?.id === candidate.id ? ' is-selected' : ''}`}
                onClick={() => setSelectedId(candidate.id)}
                onDoubleClick={() => openTemplate(candidate.id)}
                aria-pressed={selected?.id === candidate.id}
                aria-label={`${candidate.name}, ${candidate.category}. ${candidate.description}`}
              >
                <div className={`template-preview template-preview--${candidate.accent}`} aria-hidden="true">
                  {candidate.accent === 'urdu' ? (
                    <div className="template-preview__rtl">
                      <div className="template-preview__rule" style={{ width: '40%' }} />
                      <div className="template-preview__line" />
                      <div className="template-preview__line" />
                      <div className="template-preview__line template-preview__line--short" />
                      <div className="template-preview__block" />
                    </div>
                  ) : candidate.accent === 'letter' ? (
                    <>
                      <div className="template-preview__line" style={{ width: '44%' }} />
                      <div className="template-preview__line" style={{ width: '36%' }} />
                      <div className="template-preview__line" style={{ width: '52%' }} />
                      <div className="template-preview__block" style={{ marginTop: 8 }} />
                      <div className="template-preview__line template-preview__line--short" />
                    </>
                  ) : candidate.accent === 'report' ? (
                    <>
                      <div className="template-preview__rule" />
                      <div className="template-preview__line" />
                      <div className="template-preview__line template-preview__line--short" />
                      <div className="template-preview__line" style={{ width: '82%' }} />
                      <div className="template-preview__block" />
                      <div className="template-preview__line" />
                    </>
                  ) : (
                    <>
                      {candidate.id === 'blank' ? null : <div className="template-preview__rule" />}
                      <div className="template-preview__line" />
                      <div className="template-preview__line" />
                      <div className="template-preview__line template-preview__line--short" />
                      <div className="template-preview__line" style={{ width: '74%' }} />
                    </>
                  )}
                </div>
                <div className="template-info">
                  <span className="template-info__category">{candidate.category}</span>
                  <span className="template-info__name">{candidate.name}</span>
                  <span className="template-info__desc">{candidate.description}</span>
                  <span className="template-info__keywords">{candidate.keywords.slice(0, 3).join(' · ')}</span>
                </div>
              </button>
            ))}
          </div>
        ) : (
          <div className="template-empty" role="status">
            <strong>No templates match that search.</strong>
            <span>Try a broader topic, another keyword, or clear the filters.</span>
            <button type="button" className="btn btn--outline btn--sm" onClick={clearFilters}>Show all 100 templates</button>
          </div>
        )}
      </div>
    </Dialog>
  );
}
