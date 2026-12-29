import { useMemo, useState } from 'react';
import { Dialog } from '../ui/Dialog';
import { useApp } from '../AppContext';
import { appendTextFiles, joinTextFiles, readTextFiles, type TextFilePart } from '../../editor/fileTools';

export function ImportTextDialog() {
  const { view, api } = useApp();
  const [parts, setParts] = useState<TextFilePart[]>([]);
  const [loading, setLoading] = useState(false);
  const joined = useMemo(() => joinTextFiles(parts), [parts]);
  const close = () => api.closeDialog();

  const choose = async (files: FileList | null) => {
    if (!files?.length) return;
    setLoading(true);
    const result = await readTextFiles(Array.from(files));
    setParts((current) => [...current, ...result.parts]);
    setLoading(false);
    if (result.skipped) api.notify(`${result.skipped} file${result.skipped === 1 ? '' : 's'} could not be read and was skipped.`, 'info');
    else if (result.parts.length) api.notify(`${result.parts.length} text file${result.parts.length === 1 ? '' : 's'} ready to append.`, 'success');
  };
  const move = (index: number, direction: number) => {
    setParts((current) => {
      const target = index + direction;
      if (target < 0 || target >= current.length) return current;
      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  return (
    <Dialog title="Open several text files as one" description="Read UTF-8 text files locally, arrange them in the chosen order, and append them without replacing the current document." onClose={close} width={720} footer={<><button type="button" className="btn btn--ghost" onClick={close}>Cancel</button><button type="button" className="btn btn--primary" disabled={!joined || loading} onClick={() => { if (!view) { api.notify('The document is still loading.', 'neutral'); return; } if (appendTextFiles(view, api, parts)) close(); }}>Append to document</button></>}>
      <div className="form-row"><label className="label" htmlFor="import-text-files">Text files</label><input id="import-text-files" className="field" type="file" accept=".txt,text/plain" multiple disabled={loading} onChange={(event) => { void choose(event.target.files); event.target.value = ''; }} /></div>
      {loading ? <p className="hint">Reading files on this device…</p> : null}
      {parts.length ? <div className="section-list">{parts.map((part, index) => <div className="section-list__row" key={`${part.name}-${index}`}><span>{index + 1}. {part.name} <small>({part.text.length.toLocaleString()} characters)</small></span><span className="button-row"><button type="button" className="btn btn--ghost" disabled={index === 0} onClick={() => move(index, -1)}>Up</button><button type="button" className="btn btn--ghost" disabled={index === parts.length - 1} onClick={() => move(index, 1)}>Down</button><button type="button" className="icon-btn" aria-label={`Remove ${part.name}`} onClick={() => setParts((current) => current.filter((_part, partIndex) => partIndex !== index))}>×</button></span></div>)}</div> : <p className="hint">Choose one or more .txt files. Empty files are ignored.</p>}
      {joined ? <div className="form-row"><label className="label" htmlFor="import-text-preview">Join preview</label><textarea id="import-text-preview" className="field field--textarea" rows={7} readOnly value={joined} /></div> : null}
      <p className="hint">The files are appended with a blank line between them. One undo step removes the append.</p>
    </Dialog>
  );
}
