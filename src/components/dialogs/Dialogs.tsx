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

export function Dialogs() {
  const { ui } = useApp();
  if (!ui.dialog) return null;
  const { id, payload } = ui.dialog;

  switch (id) {
    case 'templates':
      return <TemplatesDialog />;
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
    default:
      return null;
  }
}
