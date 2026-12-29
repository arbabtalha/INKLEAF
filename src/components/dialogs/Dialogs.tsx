import { useApp } from '../AppContext';
import { AboutDialog } from './AboutDialog';
import { DateTimeDialog } from './DateTimeDialog';
import { EndnotesDialog } from './EndnotesDialog';
import { HeaderFooterDialog } from './HeaderFooterDialog';
import { InsertImageDialog } from './InsertImageDialog';
import { InsertTableDialog } from './InsertTableDialog';
import { LinkDialog } from './LinkDialog';
import { NewCommentDialog } from './NewCommentDialog';
import { PageSetupDialog } from './PageSetupDialog';
import { PaletteDialog } from './PaletteDialog';
import { PropertiesDialog } from './PropertiesDialog';
import { RecentDialog } from './RecentDialog';
import { RenameDialog } from './RenameDialog';
import { ShortcutsDialog } from './ShortcutsDialog';
import { SymbolsDialog } from './SymbolsDialog';
import { TemplatesDialog } from './TemplatesDialog';
import { WatermarkDialog } from './WatermarkDialog';
import { WordCountDialog } from './WordCountDialog';
import { EduPDFDialog } from './EduPDFDialog';
import { BlockDialog } from './BlockDialog';
import { DesignDialog } from './DesignDialog';
import { PrintPreviewDialog } from './PrintPreviewDialog';
import { ColorPaletteDialog } from './ColorPaletteDialog';
import { SheetDialog } from './SheetDialog';
import { ImportTextDialog } from './ImportTextDialog';

export function Dialogs() {
  const { ui } = useApp();
  if (!ui.dialog) return null;
  const { id, payload } = ui.dialog;

  switch (id) {
    case 'templates':
      return <TemplatesDialog />;
    case 'import-text':
      return <ImportTextDialog />;
    case 'insert-table':
      return <InsertTableDialog />;
    case 'insert-image':
      return <InsertImageDialog />;
    case 'link':
      return <LinkDialog />;
    case 'header-footer':
      return <HeaderFooterDialog />;
    case 'page-setup':
      return <PageSetupDialog />;
    case 'watermark':
      return <WatermarkDialog />;
    case 'properties':
      return <PropertiesDialog />;
    case 'word-count':
      return <WordCountDialog />;
    case 'shortcuts':
      return <ShortcutsDialog />;
    case 'about':
      return <AboutDialog />;
    case 'command-palette':
      return <PaletteDialog />;
    case 'symbols':
      return <SymbolsDialog />;
    case 'new-comment':
      return <NewCommentDialog />;
    case 'endnotes':
      return <EndnotesDialog payload={payload} />;
    case 'rename':
      return <RenameDialog />;
    case 'recent':
      return <RecentDialog />;
    case 'date-time':
      return <DateTimeDialog />;
    case 'edupdf-tools':
      return <EduPDFDialog key={String(payload?.tool ?? 'tools')} />;
    case 'edupdf-blocks':
      return <BlockDialog key={String(payload?.tool ?? 'blocks')} />;
    case 'edupdf-design':
      return <DesignDialog key={String(payload?.tool ?? 'design')} />;
    case 'word-target':
      return <EduPDFDialog key={String(payload?.tool ?? id)} />;
    case 'sheet':
      return <SheetDialog />;
    case 'print-preview':
      return <PrintPreviewDialog />;
    case 'palette':
      return <ColorPaletteDialog />;
    default:
      return null;
  }
}
