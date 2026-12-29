import type { DocumentMode, ViewMode } from '../app/types';

const READ_ONLY_COMMANDS = new Set([
  'edit.commandSearch',
  'edit.copy',
  'edit.find',
  'edit.replace',
  'edit.selectAll',
  'review.commentsPane',
  'review.readAloud',
  'review.spellcheck',
  'review.wordCount',
  'review.find',
]);

const SAFE_FILE_COMMANDS = new Set([
  'file.new',
  'file.templates',
  'file.open',
  'file.recent',
  'file.save',
  'file.saveCopy',
  'file.versions',
  'file.exportDocx',
  'file.exportPdf',
  'file.exportHtml',
  'file.exportInkleaf',
  'file.exportTxt',
  'file.exportMarkdown',
  'file.print',
  'file.share',
]);

const REVIEWING_COMMANDS = new Set([
  'edit.undo',
  'edit.redo',
  'review.newComment',
  'review.deleteResolvedComments',
  'insert.comment',
]);

/** Editing commands are blocked centrally as well as by ProseMirror's editable flag. */
export function commandAllowedInMode(id: string, mode: DocumentMode, viewMode: ViewMode = 'print'): boolean {
  if (mode === 'editing' && viewMode !== 'read') return true;
  if (id.startsWith('view.') || id.startsWith('help.')) return true;
  if (SAFE_FILE_COMMANDS.has(id) || READ_ONLY_COMMANDS.has(id)) return true;
  if (viewMode === 'read') return false;
  if (mode === 'reviewing' && REVIEWING_COMMANDS.has(id)) return true;
  return false;
}
