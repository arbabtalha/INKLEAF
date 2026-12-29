import { useEffect, useMemo, useState } from 'react';
import { Dialog } from '../ui/Dialog';
import { useApp } from '../AppContext';
import {
  applyRepeatedPhraseShortening,
  getDeleteTerms,
  runBatchFindReplace,
  runDeleteWords,
  scanRepeatedPhrases,
  type CaseMode,
  type FindRule,
  type RepeatedPhrase,
} from '../../editor/textTools';
import {
  convertCaseAction,
  insertTextParagraphs,
  keywordHeadingsAction,
  reorderSections,
  sectionGroups,
  setParagraphNumbers,
  transformTextBlocks,
} from '../../editor/documentTools';
import { toMarkdown } from '../../io/exportText';
import {
  abbreviationTerms,
  fixOrphanHeading,
  frequencyTerms,
  pageBreakSuggestions,
  readability,
  strongTerms,
} from '../../editor/analysisTools';

const TITLES: Record<string, { title: string; description: string; action: string }> = {
  'paste-clean': { title: 'Paste and clean', description: 'Whitespace is normalized before the text is inserted as real paragraphs.', action: 'Clean and insert' },
  case: { title: 'Case converter', description: 'Choose a case for the current selection. Existing character formatting is retained where possible.', action: 'Convert case' },
  repeated: { title: 'Repeated phrase replacer', description: 'Sentences repeated at least three times are shown before any text is changed.', action: 'Shorten repeated phrases' },
  batch: { title: 'Batch find and replace', description: 'Rules are literal text, run in order, and can be saved in this browser.', action: 'Apply rules' },
  delete: { title: 'Delete words or phrases', description: 'Enter one term per line. Preview the number of matches before deleting.', action: 'Delete matches' },
  keywords: { title: 'Keyword headings', description: 'Comma-separated keywords at the start of a line determine Heading 1, 2 or 3.', action: 'Convert headings' },
  'auto-number': { title: 'Auto-number lines', description: 'Add paragraph number labels without changing headings, lists or tables.', action: 'Number paragraphs' },
  sections: { title: 'Reorder sections', description: 'Move a top-level Heading 1 section together with all of its content.', action: 'Apply section order' },
  pins: { title: 'Pinned lines', description: 'Pin the current line or selection, then choose a pin to insert it at the cursor.', action: 'Pin current line' },
  expanders: { title: 'Text expander', description: 'Use built-in shortcuts or save your own #shortcut replacements in this browser.', action: 'Expand shortcuts' },
  target: { title: 'Word target tracker', description: 'Set a document word target and follow progress in the status bar.', action: 'Save target' },
  analysis: { title: 'Document analysis', description: 'Words, sentences, paragraphs, characters and an English readability estimate.', action: 'Close' },
  frequency: { title: 'Word frequency', description: 'Review the most frequent meaningful words in the current document.', action: 'Close' },
  bold: { title: 'Bold terms', description: 'Review terms already marked bold in the document.', action: 'Close' },
  abbreviations: { title: 'Abbreviation scan', description: 'Find uppercase abbreviations and acronyms in the current document.', action: 'Close' },
  breaks: { title: 'Page-break suggestions', description: 'Review headings that may need a page break in the measured layout.', action: 'Close' },
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) as T : fallback;
  } catch {
    return fallback;
  }
}

function writeStorage(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function documentText(view: ReturnType<typeof useApp>['view']): string {
  return view ? view.state.doc.textBetween(0, view.state.doc.content.size, '\n', ' ') : '';
}

export function EduPDFDialog() {
  const { ui, view, api, revision } = useApp();
  const tool = String(ui.dialog?.payload?.tool ?? (ui.dialog?.id === 'word-target' ? 'target' : 'paste-clean'));
  const info = TITLES[tool] ?? TITLES['paste-clean'];
  const [raw, setRaw] = useState('');
  const [mode, setMode] = useState<CaseMode>('title');
  const [terms, setTerms] = useState('');
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [rules, setRules] = useState<FindRule[]>([{ find: '', replace: '' }]);
  const [h1, setH1] = useState('Chapter, Unit');
  const [h2, setH2] = useState('Section, Part');
  const [h3, setH3] = useState('Topic, Lesson');
  const [numberStyle, setNumberStyle] = useState<'numeric' | 'roman' | 'alpha'>('numeric');
  const [wordTarget, setWordTarget] = useState(ui.meta.wordTarget ?? 500);
  const [phrases, setPhrases] = useState<RepeatedPhrase[]>([]);
  const [order, setOrder] = useState<number[]>([]);
  const [pins, setPins] = useState<string[]>(() => readStorage('inkleaf_pinned_lines', []));
  const [expanderShort, setExpanderShort] = useState('');
  const [expanderFull, setExpanderFull] = useState('');
  const [expanders, setExpanders] = useState<{ shortcut: string; replacement: string }[]>(() => readStorage('inkleaf_expanders', []));

  const markdown = useMemo(() => view ? toMarkdown(view.state.doc, ui.meta) : '', [view, ui.meta, revision]);
  const plainText = useMemo(() => documentText(view), [view, revision]);
  const analysis = useMemo(() => view ? readability(view) : null, [view, revision]);
  const frequencies = useMemo(() => view ? frequencyTerms(view).slice(0, 40) : [], [view, revision]);
  const bold = useMemo(() => view ? strongTerms(view) : [], [view, revision]);
  const abbreviations = useMemo(() => view ? abbreviationTerms(view) : [], [view, revision]);
  const breaks = useMemo(() => view ? pageBreakSuggestions(view) : [], [view, revision]);
  const deletePreview = useMemo(() => {
    const rows = getDeleteTerms(terms).map((term) => {
      const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return { term, matches: (plainText.match(new RegExp(escaped, caseSensitive ? 'g' : 'gi')) ?? []).length };
    });
    return { rows, total: rows.reduce((sum, row) => sum + row.matches, 0) };
  }, [terms, caseSensitive, plainText]);

  useEffect(() => {
    if (tool === 'repeated') setPhrases(scanRepeatedPhrases(markdown));
    if (tool === 'sections' && view) setOrder(sectionGroups(view).map((_group, index) => index));
    if (tool === 'batch') {
      const saved = readStorage<FindRule[]>('inkleaf_batch_rules', [{ find: '', replace: '' }]);
      setRules(Array.isArray(saved) && saved.length ? saved : [{ find: '', replace: '' }]);
    }
  }, [tool, markdown, view]);

  const close = () => api.closeDialog();
  const noView = () => {
    api.notify('The document is still loading.', 'neutral');
    return false;
  };
  const updateRule = (index: number, field: keyof FindRule, value: string) => {
    setRules((current) => current.map((rule, ruleIndex) => ruleIndex === index ? { ...rule, [field]: value } : rule));
  };
  const move = (index: number, direction: number) => {
    setOrder((current) => {
      const next = [...current];
      const target = index + direction;
      if (target < 0 || target >= next.length) return current;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };
  const pinCurrent = () => {
    if (!view) return noView();
    const selected = view.state.selection;
    let text = selected.empty ? '' : view.state.doc.textBetween(selected.from, selected.to, ' ');
    if (!text.trim()) {
      const $from = selected.$from;
      for (let depth = $from.depth; depth > 0; depth -= 1) {
        const node = $from.node(depth);
        if (node.type.name === 'paragraph' || node.type.name === 'heading') {
          text = node.textContent;
          break;
        }
      }
    }
    const clean = text.trim();
    if (!clean) {
      api.notify('Place the cursor on a non-empty line first.', 'neutral');
      return;
    }
    const next = [clean, ...pins.filter((pin) => pin !== clean)].slice(0, 100);
    setPins(next);
    if (!writeStorage('inkleaf_pinned_lines', next)) api.notify('Pinned for this session, but browser storage is unavailable.', 'info');
    else api.notify('Line pinned.', 'success');
  };
  const insertPin = (pin: string) => {
    if (!view) return noView();
    view.dispatch(view.state.tr.insertText(pin).scrollIntoView());
    view.focus();
    api.notify('Pinned line inserted.', 'success');
  };
  const saveExpander = () => {
    const shortcut = expanderShort.trim();
    const replacement = expanderFull.trim();
    if (!shortcut || !replacement) {
      api.notify('Fill both the shortcut and replacement.', 'neutral');
      return;
    }
    if (!shortcut.startsWith('#')) {
      api.notify('The shortcut must start with #.', 'neutral');
      return;
    }
    const next = [{ shortcut, replacement }, ...expanders.filter((item) => item.shortcut !== shortcut)];
    setExpanders(next);
    setExpanderShort('');
    setExpanderFull('');
    if (writeStorage('inkleaf_expanders', next)) api.notify('Shortcut saved.', 'success');
    else api.notify('Shortcut kept for this session; browser storage is unavailable.', 'info');
  };
  const expandShortcuts = () => {
    if (!view) return noView();
    const school = readStorage<string>('inkleaf_school_name', '[School Name]');
    const builtin: Record<string, string> = {
      '#mcq': 'Q. ___________________________\n(A) ________  (B) ________  (C) ________  (D) ________',
      '#short': 'Q. ___________________________________________?',
      '#long': 'Q. ___________________________________________?\n\n\n\n',
      '#instr': 'Instructions: Attempt all questions. Write legibly. Mobile phones are strictly prohibited. Use of correction fluid is not allowed.',
      '#school': school,
    };
    const replacements = [...Object.entries(builtin), ...expanders.map((item) => [item.shortcut, item.replacement] as [string, string])];
    let count = 0;
    const result = transformTextBlocks(view, (text) => {
      let next = text;
      for (const [shortcut, replacement] of replacements) {
        const parts = next.split(shortcut);
        if (parts.length > 1) {
          count += parts.length - 1;
          next = parts.join(replacement);
        }
      }
      return next;
    }, false);
    if (!count || !result.tr.docChanged) {
      api.notify('No shortcuts found in the document.', 'neutral');
      return;
    }
    view.dispatch(result.tr.scrollIntoView());
    api.notify(`Expanded ${count} shortcut${count === 1 ? '' : 's'}.`, 'success');
    close();
  };

  let body: React.ReactNode;
  let primary: React.ReactNode = null;
  let actionLabel = info.action;

  if (tool === 'target') {
    const words = analysis?.stats.words ?? 0;
    const percent = Math.min(100, Math.round((words / Math.max(1, wordTarget)) * 100));
    body = <><div className="form-row"><label className="label" htmlFor="word-target-input">Target words</label><input id="word-target-input" className="field" type="number" min={1} max={1000000} value={wordTarget} onChange={(event) => setWordTarget(Math.max(1, Number(event.target.value) || 1))} /></div><div className="word-target-progress"><div className="word-target-progress__track"><span style={{ width: `${percent}%` }} /></div><p><strong>{words.toLocaleString()} / {wordTarget.toLocaleString()} words ({percent}%)</strong></p></div><p className="hint">The same progress appears in the status bar. Set the target to 0 only through an imported file is not allowed; use 1 for a minimal target.</p></>;
    primary = <button type="button" className="btn btn--primary" onClick={() => { api.updateMeta({ wordTarget }); close(); api.notify(`Word target saved: ${wordTarget.toLocaleString()} words.`, 'success'); }}>{actionLabel}</button>;
  } else if (tool === 'paste-clean') {
    body = <div className="form-row"><label className="label" htmlFor="paste-clean-input">Text to clean</label><textarea id="paste-clean-input" className="field field--textarea" rows={9} value={raw} onChange={(event) => setRaw(event.target.value)} placeholder="Paste text here…" autoFocus /></div>;
    primary = <button type="button" className="btn btn--primary" disabled={!raw.trim()} onClick={() => { if (!view) return noView(); if (insertTextParagraphs(view, api, raw)) close(); }}>{actionLabel}</button>;
  } else if (tool === 'case') {
    body = <div className="form-row"><label className="label" htmlFor="case-mode">Case</label><select id="case-mode" className="field" value={mode} onChange={(event) => setMode(event.target.value as CaseMode)}><option value="upper">UPPERCASE</option><option value="lower">lowercase</option><option value="title">Title Case</option><option value="sentence">Sentence case</option><option value="toggle">tOGGLE cASE</option></select><p className="hint">Select text in the document before opening this dialog.</p></div>;
    primary = <button type="button" className="btn btn--primary" onClick={() => { if (!view) return noView(); if (convertCaseAction(view, api, mode)) close(); }}>{actionLabel}</button>;
  } else if (tool === 'repeated') {
    body = <div className="tool-preview">{phrases.length ? phrases.map((phrase, index) => <div className="tool-preview__row" key={`${phrase.text}-${index}`}><strong>×{phrase.count}</strong><span>“{phrase.text.slice(0, 120)}{phrase.text.length > 120 ? '…' : ''}”</span></div>) : <p className="hint">No phrases repeated three or more times found.</p>}</div>;
    primary = <button type="button" className="btn btn--primary" disabled={!phrases.length} onClick={() => {
      if (!view) return noView();
      let replaced = 0;
      const result = transformTextBlocks(view, (text) => {
        const next = applyRepeatedPhraseShortening(text, phrases);
        replaced += next.replaced;
        return next.text;
      }, false);
      if (!result.tr.docChanged || !replaced) {
        api.notify('Nothing to change — no repeated occurrences to shorten.', 'neutral');
        return;
      }
      view.dispatch(result.tr.scrollIntoView());
      api.notify(`Shortened ${replaced} repeated occurrence${replaced === 1 ? '' : 's'}.`, 'success');
      close();
    }}>{actionLabel}</button>;
  } else if (tool === 'batch') {
    body = <>
      <div className="rule-list">{rules.map((rule, index) => <div className="rule-row" key={index}><input className="field" aria-label={`Find rule ${index + 1}`} placeholder="Find" value={rule.find} onChange={(event) => updateRule(index, 'find', event.target.value)} /><input className="field" aria-label={`Replace rule ${index + 1}`} placeholder="Replace with" value={rule.replace} onChange={(event) => updateRule(index, 'replace', event.target.value)} /><button type="button" className="icon-btn" aria-label={`Remove rule ${index + 1}`} onClick={() => setRules((current) => current.length > 1 ? current.filter((_rule, ruleIndex) => ruleIndex !== index) : [{ find: '', replace: '' }])}>×</button></div>)}</div>
      <div className="button-row"><button type="button" className="btn btn--ghost" onClick={() => setRules((current) => [...current, { find: '', replace: '' }])}>Add rule</button><button type="button" className="btn btn--ghost" onClick={() => { if (writeStorage('inkleaf_batch_rules', rules)) api.notify('Rules saved for next time.', 'success'); else api.notify('Browser storage is unavailable.', 'error'); }}>Save rules</button><button type="button" className="btn btn--ghost" onClick={() => { const saved = readStorage<FindRule[]>('inkleaf_batch_rules', []); if (!saved.length) api.notify('No saved rules found.', 'neutral'); else { setRules(saved); api.notify('Saved rules loaded.', 'success'); } }}>Load saved</button></div>
    </>;
    primary = <button type="button" className="btn btn--primary" onClick={() => {
      if (!view) return noView();
      const active = rules.filter((rule) => rule.find.trim());
      if (!active.length) { api.notify('Add at least one Find value.', 'neutral'); return; }
      let replacements = 0;
      const result = transformTextBlocks(view, (text) => {
        const next = runBatchFindReplace(text, active);
        replacements += next.replacements;
        return next.text;
      }, false);
      if (!result.tr.docChanged || !replacements) { api.notify('Nothing to change — no matches found.', 'neutral'); return; }
      view.dispatch(result.tr.scrollIntoView());
      api.notify(`Applied ${active.length} rule${active.length === 1 ? '' : 's'} — ${replacements} replacement${replacements === 1 ? '' : 's'} made.`, 'success');
      close();
    }}>{actionLabel}</button>;
  } else if (tool === 'delete') {
    body = <><div className="form-row"><label className="label" htmlFor="delete-terms">Words or phrases, one per line</label><textarea id="delete-terms" className="field field--textarea" rows={5} value={terms} onChange={(event) => setTerms(event.target.value)} /></div><label className="check"><input type="checkbox" checked={caseSensitive} onChange={(event) => setCaseSensitive(event.target.checked)} /> Match case</label><div className="tool-preview">{deletePreview.rows.length ? deletePreview.rows.map((row) => <div className="tool-preview__row" key={row.term}><span>{row.term}</span><strong>{row.matches} match{row.matches === 1 ? '' : 'es'}</strong></div>) : <p className="hint">Enter a term to preview matches.</p>}<p><strong>Total: {deletePreview.total}</strong></p></div></>;
    primary = <button type="button" className="btn btn--primary" disabled={!deletePreview.total} onClick={() => {
      if (!view) return noView();
      let deleted = 0;
      const result = transformTextBlocks(view, (text) => {
        const next = runDeleteWords(text, terms, caseSensitive);
        deleted += next.deleted;
        return next.text;
      }, false);
      if (!result.tr.docChanged || !deleted) { api.notify('Nothing to change — no matches found.', 'neutral'); return; }
      view.dispatch(result.tr.scrollIntoView());
      api.notify(`Deleted ${deleted} match${deleted === 1 ? '' : 'es'}.`, 'success');
      close();
    }}>{actionLabel}</button>;
  } else if (tool === 'keywords') {
    body = <><div className="form-row"><label className="label" htmlFor="keyword-h1">Heading 1 keywords</label><input id="keyword-h1" className="field" value={h1} onChange={(event) => setH1(event.target.value)} /></div><div className="form-row"><label className="label" htmlFor="keyword-h2">Heading 2 keywords</label><input id="keyword-h2" className="field" value={h2} onChange={(event) => setH2(event.target.value)} /></div><div className="form-row"><label className="label" htmlFor="keyword-h3">Heading 3 keywords</label><input id="keyword-h3" className="field" value={h3} onChange={(event) => setH3(event.target.value)} /></div></>;
    primary = <button type="button" className="btn btn--primary" onClick={() => { if (!view) return noView(); if (keywordHeadingsAction(view, api, h1, h2, h3)) close(); }}>{actionLabel}</button>;
  } else if (tool === 'auto-number') {
    body = <div className="form-row"><label className="label" htmlFor="number-style">Number style</label><select id="number-style" className="field" value={numberStyle} onChange={(event) => setNumberStyle(event.target.value as typeof numberStyle)}><option value="numeric">1, 2, 3 …</option><option value="roman">i, ii, iii …</option><option value="alpha">A, B, C …</option></select></div>;
    primary = <button type="button" className="btn btn--primary" onClick={() => { if (!view) return noView(); if (setParagraphNumbers(view, api, true, numberStyle)) close(); }}>{actionLabel}</button>;
  } else if (tool === 'sections') {
    const groups = view ? sectionGroups(view) : [];
    body = <div className="section-list">{groups.length ? order.map((groupIndex, position) => <div className="section-list__row" key={groupIndex}><span>{groups[groupIndex]?.title ?? `Section ${groupIndex + 1}`}</span><span className="button-row"><button type="button" className="btn btn--ghost" disabled={position === 0} onClick={() => move(position, -1)}>Up</button><button type="button" className="btn btn--ghost" disabled={position === order.length - 1} onClick={() => move(position, 1)}>Down</button></span></div>) : <p className="hint">Add at least two top-level Heading 1 sections first.</p>}</div>;
    primary = <button type="button" className="btn btn--primary" disabled={groups.length < 2} onClick={() => { if (!view) return noView(); if (reorderSections(view, api, order)) close(); }}>{actionLabel}</button>;
  } else if (tool === 'pins') {
    body = <><button type="button" className="btn btn--ghost" onClick={pinCurrent}>Pin current line</button><div className="pin-list">{pins.length ? pins.map((pin, index) => <div className="pin-list__row" key={`${pin}-${index}`}><button type="button" className="pin-list__insert" onClick={() => insertPin(pin)}>{pin}</button><button type="button" className="icon-btn" aria-label={`Delete pin ${index + 1}`} onClick={() => { const next = pins.filter((_pin, pinIndex) => pinIndex !== index); setPins(next); writeStorage('inkleaf_pinned_lines', next); }}>×</button></div>) : <p className="hint">No pinned lines yet.</p>}</div></>;
    primary = null;
  } else if (tool === 'analysis') {
    body = analysis ? <div className="stat-grid">
      <div><strong>{analysis.stats.words.toLocaleString()}</strong><span>Words</span></div>
      <div><strong>{analysis.stats.sentences.toLocaleString()}</strong><span>Sentences</span></div>
      <div><strong>{analysis.stats.paragraphs.toLocaleString()}</strong><span>Paragraphs</span></div>
      <div><strong>{analysis.stats.characters.toLocaleString()}</strong><span>Characters</span></div>
      <div><strong>{plainText.replace(/\s/g, '').length.toLocaleString()}</strong><span>Characters (no spaces)</span></div>
      <div><strong>{analysis.score === null ? '—' : analysis.score.toFixed(1)}</strong><span>Flesch readability</span></div>
    </div> : <p className="hint">Open a document to see its analysis.</p>;
    primary = null;
  } else if (tool === 'frequency') {
    body = <div className="tool-preview">{frequencies.length ? frequencies.map(([word, count]) => <div className="tool-preview__row" key={word}><span>{word}</span><strong>{count}</strong></div>) : <p className="hint">No words to analyze.</p>}</div>;
    primary = null;
  } else if (tool === 'bold') {
    body = <div className="tool-preview">{bold.length ? bold.map((term) => <div className="tool-preview__row" key={term.term.toLowerCase()}><strong>{term.term}</strong><span>{term.count} bold occurrence{term.count === 1 ? '' : 's'}</span></div>) : <p className="hint">No bold terms found. Select text and apply Bold first.</p>}</div>;
    primary = null;
  } else if (tool === 'abbreviations') {
    body = <div className="tool-preview">{abbreviations.length ? abbreviations.map((term) => <div className="tool-preview__row" key={term.term.toLowerCase()}><strong>{term.term}</strong><span>{term.count} occurrence{term.count === 1 ? '' : 's'}</span></div>) : <p className="hint">No abbreviations found.</p>}</div>;
    primary = null;
  } else if (tool === 'breaks') {
    body = <div className="tool-preview">{breaks.length ? breaks.map((suggestion) => <div className="tool-preview__row" key={`${suggestion.pos}-${suggestion.page}`}><span>Page {suggestion.page}: “{suggestion.title}” — {suggestion.reason}</span><button type="button" className="btn btn--ghost" onClick={() => { if (view) fixOrphanHeading(view, api, suggestion.pos); }}>Insert break</button></div>) : <p className="hint">No heading orphan detected in the current measured layout. Pagination may still be measuring; reopen after a moment.</p>}</div>;
    primary = null;
  } else if (tool === 'expanders') {
    body = <><div className="form-row"><label className="label" htmlFor="expander-short">Shortcut</label><input id="expander-short" className="field" value={expanderShort} onChange={(event) => setExpanderShort(event.target.value)} placeholder="#myquestion" /></div><div className="form-row"><label className="label" htmlFor="expander-full">Replacement</label><textarea id="expander-full" className="field field--textarea" rows={4} value={expanderFull} onChange={(event) => setExpanderFull(event.target.value)} /></div><div className="button-row"><button type="button" className="btn btn--ghost" onClick={saveExpander}>Save shortcut</button></div><p className="hint">Built-ins: #mcq, #short, #long, #instr and #school. Use #school after saving a school name in local storage.</p></>;
    primary = <button type="button" className="btn btn--primary" onClick={expandShortcuts}>{actionLabel}</button>;
  } else {
    body = <p className="hint">This tool is not available.</p>;
  }

  return <Dialog title={info.title} description={info.description} onClose={close} width={680} footer={<><button type="button" className="btn btn--ghost" onClick={close}>Cancel</button>{primary}</>}>{body}</Dialog>;
}
