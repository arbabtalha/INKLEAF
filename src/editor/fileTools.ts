import { Fragment } from 'prosemirror-model';
import type { EditorView } from 'prosemirror-view';
import type { AppApi } from '../app/types';
import { schema } from './schema';
import { paragraphsFromText } from '../io/import';

export interface TextFilePart {
  name: string;
  text: string;
}

/** Join non-empty files in the order chosen in the dialog. */
export function joinTextFiles(parts: readonly TextFilePart[]): string {
  return parts
    .map((part) => part.text.replace(/\r\n?/g, '\n').trim())
    .filter((text) => text.length > 0)
    .join('\n\n');
}

export async function readTextFile(file: File): Promise<string> {
  if (typeof file.text === 'function') return file.text();
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(reader.error ?? new Error('The file could not be read'));
    reader.readAsText(file, 'UTF-8');
  });
}

/** Read all selected files without allowing one failure to erase the others. */
export async function readTextFiles(files: readonly File[]): Promise<{ parts: TextFilePart[]; skipped: number }> {
  const readings = await Promise.all(files.map(async (file): Promise<TextFilePart | null> => {
    try {
      return { name: file.name, text: await readTextFile(file) };
    } catch {
      return null;
    }
  }));
  const parts = readings.filter((part): part is TextFilePart => part !== null);
  return { parts, skipped: readings.length - parts.length };
}

/** Append plain-text files as ordinary paragraphs, never as EduPDF markup. */
export function appendTextFiles(view: EditorView, ui: AppApi, parts: readonly TextFilePart[]): boolean {
  const joined = joinTextFiles(parts);
  if (!joined) {
    ui.notify('There is no readable text in the selected files.', 'neutral');
    return false;
  }
  const imported = paragraphsFromText(joined);
  const nodes: import('prosemirror-model').Node[] = [];
  imported.forEach((node) => nodes.push(node));
  const empty = view.state.doc.childCount === 1 && view.state.doc.firstChild?.type.name === 'paragraph' && !view.state.doc.firstChild.textContent;
  const tr = view.state.tr;
  if (empty) {
    tr.replaceWith(0, view.state.doc.content.size, Fragment.fromArray(nodes));
  } else {
    tr.insert(view.state.doc.content.size, Fragment.fromArray([schema.nodes.paragraph.create(), ...nodes]));
  }
  view.dispatch(tr.scrollIntoView());
  ui.notify(`Imported ${parts.length} text file${parts.length === 1 ? '' : 's'} as one document. Undo reverses the append.`, 'success');
  return true;
}
