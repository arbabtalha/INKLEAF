import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { useApp } from '../AppContext';
import { Icon } from '../ui/Icon';
import mark from '../../assets/brand/mark.svg?raw';

interface StartScreenProps {
  naming: boolean;
  introCycle: number;
  onSubmitName(name: string | null): void;
  onCancelNaming(): void;
}

export function StartScreen({ naming, introCycle, onSubmitName, onCancelNaming }: StartScreenProps) {
  const { ui, api } = useApp();
  const [name, setName] = useState('');
  const [introVisible, setIntroVisible] = useState(true);
  const [introLeaving, setIntroLeaving] = useState(false);
  const [nameDialogLeaving, setNameDialogLeaving] = useState(false);
  const nameCloseTimer = useRef<number | null>(null);

  useEffect(() => {
    void api.loadRecents();
  }, []);

  useEffect(() => {
    setIntroVisible(true);
    setIntroLeaving(false);
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const leaveTimer = window.setTimeout(() => setIntroLeaving(true), reduced ? 120 : 1450);
    const hideTimer = window.setTimeout(() => setIntroVisible(false), reduced ? 180 : 2100);
    return () => {
      window.clearTimeout(leaveTimer);
      window.clearTimeout(hideTimer);
    };
  }, [introCycle]);

  useEffect(() => {
    if (naming) {
      setName('');
      setNameDialogLeaving(false);
    }
  }, [naming]);

  const closeNaming = useCallback(() => {
    if (!naming || nameCloseTimer.current !== null) return;
    setNameDialogLeaving(true);
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    nameCloseTimer.current = window.setTimeout(() => {
      nameCloseTimer.current = null;
      onCancelNaming();
      window.setTimeout(() => document.querySelector<HTMLButtonElement>('.start-hero__actions .start-primary-button')?.focus({ preventScroll: true }), 0);
    }, reduced ? 60 : 240);
  }, [naming, onCancelNaming]);

  useEffect(() => {
    if (!naming) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeNaming();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [naming, closeNaming]);

  useEffect(() => () => {
    if (nameCloseTimer.current !== null) window.clearTimeout(nameCloseTimer.current);
  }, []);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (trimmed) onSubmitName(trimmed);
  };

  return (
    <main className={`start-screen${introVisible ? '' : ' is-revealed'}`} aria-label="INKLEAF start page">
      <header className="start-topbar" aria-hidden={introVisible}>
        <div className="start-brand">
          <span className="start-brand__mark" dangerouslySetInnerHTML={{ __html: mark }} />
          <span className="start-brand__name">INKLEAF</span>
          <span className="start-brand__note">A local writing desk</span>
        </div>
        <div className="start-topbar__actions">
          <button type="button" className="start-quiet-button" onClick={() => api.openDialog('recent')}>
            <Icon name="clock-history" size={15} /> History
          </button>
          <button type="button" className="start-primary-button start-primary-button--small" onClick={() => api.newDocument()}>
            <Icon name="file-earmark-plus" size={15} /> New document
          </button>
        </div>
      </header>

      <div className="start-workspace" aria-hidden={introVisible}>
        <aside className="start-sidebar" aria-label="Start page navigation">
          <p className="start-sidebar__label">Your workspace</p>
          <button className="start-nav-button is-current" type="button" aria-current="page">
            <Icon name="journal-text" size={16} /> Home
          </button>
          <button className="start-nav-button" type="button" onClick={() => api.openDialog('recent')}>
            <Icon name="clock-history" size={16} /> Recent
          </button>
          <button className="start-nav-button" type="button" onClick={() => api.openDialog('templates')}>
            <Icon name="grid-3x3-gap" size={16} /> Templates
          </button>
          <button className="start-nav-button" type="button" onClick={() => api.openPicker()}>
            <Icon name="folder2-open" size={16} /> Open a file
          </button>
          <p className="start-sidebar__note">Documents stay in this browser unless you export them.</p>
        </aside>

        <section className="start-main">
          <div className="start-hero">
            <div className="start-hero__copy">
              <p className="start-eyebrow">Make space for your next thought</p>
              <h1>A fresh page, whenever you need one.</h1>
              <p className="start-hero__description">Start with a blank page, choose a template, or continue something saved on this device.</p>
              <div className="start-hero__actions">
                <button type="button" className="start-primary-button" onClick={() => api.newDocument()}>
                  <Icon name="file-earmark-plus" size={17} /> New document
                </button>
                <button type="button" className="start-outline-button" onClick={() => api.openPicker()}>
                  <Icon name="folder2-open" size={17} /> Open a file
                </button>
                <button type="button" className="start-text-button" onClick={() => api.openDialog('templates')}>
                  Browse templates <Icon name="arrow-right" size={13} />
                </button>
              </div>
            </div>
            <div className="start-paper-art" aria-hidden="true">
              <div className="start-paper-sheet">
                <span className="start-paper-sheet__mark" dangerouslySetInnerHTML={{ __html: mark }} />
                <span /><span /><span /><span /><span />
              </div>
            </div>
          </div>

          <div className="start-columns">
            <section className="start-recent" aria-labelledby="start-recent-title">
              <div className="start-section-heading">
                <h2 id="start-recent-title">Pick up where you left off</h2>
                {ui.recents.length > 0 && <button type="button" onClick={() => api.openDialog('recent')}>See all</button>}
              </div>
              {ui.recents.length ? (
                <div className="start-recent-list">
                  {ui.recents.slice(0, 4).map((item) => (
                    <button type="button" className="start-recent-row" key={item.id} onClick={() => void api.openRecent(item.id)}>
                      <span className="start-recent-row__icon"><Icon name="file-earmark-text" size={16} /></span>
                      <span className="start-recent-row__body">
                        <strong>{item.name || 'Untitled document'}</strong>
                        <small>{item.words.toLocaleString()} words · {new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(item.updatedAt)}</small>
                      </span>
                      <Icon name="arrow-right" size={14} />
                    </button>
                  ))}
                </div>
              ) : (
                <div className="start-empty-state">
                  <span className="start-empty-state__icon"><Icon name="journal-text" size={18} /></span>
                  <h3>Your writing history starts here.</h3>
                  <p>Create a document and it will be saved in this browser.</p>
                </div>
              )}
            </section>

            <section className="start-choices" aria-labelledby="start-choices-title">
              <div className="start-section-heading"><h2 id="start-choices-title">Choose a starting point</h2></div>
              <div className="start-choice-list">
                <button type="button" className="start-choice start-choice--primary" onClick={() => api.newDocument()}>
                  <Icon name="file-earmark-plus" size={18} />
                  <span><strong>Blank page</strong><small>Begin with your own words.</small></span>
                </button>
                <button type="button" className="start-choice" onClick={() => api.newDocument('letter')}>
                  <Icon name="envelope-paper" size={18} />
                  <span><strong>Business letter</strong><small>A clear opening, body and sign-off.</small></span>
                </button>
                <button type="button" className="start-choice" onClick={() => api.newDocument('notes')}>
                  <Icon name="list-check" size={18} />
                  <span><strong>Meeting notes</strong><small>Keep decisions and actions together.</small></span>
                </button>
                <button type="button" className="start-choice" onClick={() => api.newDocument('urdu')}>
                  <span className="start-choice__urdu" lang="ur" dir="rtl">اردو</span>
                  <span><strong>Urdu letter</strong><small>Start with right-to-left writing.</small></span>
                </button>
              </div>
            </section>
          </div>
        </section>
      </div>

      {introVisible && (
        <div className={`start-intro${introLeaving ? ' is-leaving' : ''}`} role="status" aria-label="INKLEAF start page is ready">
          <span className="start-intro__mark" dangerouslySetInnerHTML={{ __html: mark }} />
          <strong>INKLEAF</strong>
          <span>A quiet place to write.</span>
        </div>
      )}

      {naming && (
        <div className={`start-name-scrim${nameDialogLeaving ? ' is-leaving' : ''}`} role="presentation" onMouseDown={(event) => event.target === event.currentTarget && closeNaming()}>
          <section className={`start-name-dialog${nameDialogLeaving ? ' is-leaving' : ''}`} role="dialog" aria-modal="true" aria-labelledby="start-name-title" aria-describedby="start-name-description">
            <button type="button" className="start-name-close" onClick={closeNaming} aria-label="Close and return to starting choices" title="Back to starting choices">
              <Icon name="x-lucide" size={18} />
            </button>
            <div className="start-name-dialog__mark" dangerouslySetInnerHTML={{ __html: mark }} />
            <p className="start-eyebrow">A small first step</p>
            <h2 id="start-name-title">Name your document</h2>
            <p id="start-name-description">Give this page a name now, or let INKLEAF suggest one as you write.</p>
            <form onSubmit={submit}>
              <label className="start-name-label" htmlFor="start-document-name">Document name</label>
              <input
                id="start-document-name"
                className="start-name-input"
                autoFocus
                autoComplete="off"
                maxLength={120}
                placeholder="Document name"
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
              <div className="start-name-actions">
                <button type="button" className="start-text-button" onClick={closeNaming}>Cancel</button>
                <button type="button" className="start-outline-button" onClick={() => onSubmitName(null)}>I’ll do it later</button>
                <button type="submit" className="start-primary-button" disabled={!name.trim()}>
                  Continue <Icon name="arrow-right" size={14} />
                </button>
              </div>
              <p className="start-name-hint">Press Enter to continue. You can rename it whenever you like.</p>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}
