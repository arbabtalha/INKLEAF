import { Dialog } from '../ui/Dialog';
import { useApp } from '../AppContext';
import mark from '../../assets/brand/mark.svg?raw';
import packageJson from '../../../package.json';

export function AboutDialog() {
  const { api } = useApp();
  return (
    <Dialog
      title="About INKLEAF"
      onClose={api.closeDialog}
      width={560}
      footer={
        <button type="button" className="btn btn--primary" onClick={api.closeDialog}>
          Close
        </button>
      }
    >
      <div className="about-head">
        <span className="about-mark" dangerouslySetInnerHTML={{ __html: mark }} />
        <div>
          <div className="about-name">INKLEAF</div>
          <div className="about-tag">A quiet word processor that stays on your device · Version {packageJson.version}</div>
        </div>
      </div>
      <div className="about-body">
        <p>
          INKLEAF is a browser word processor for long-form writing: measured pages, real styles, tables, comments,
          endnotes and a contents list, with .docx import and export.
        </p>
        <p>
          There is no account, no upload and no analytics. Documents are stored in this browser’s own database. Export or
          save a copy to keep one outside the browser.
        </p>
        <p>
          Open source under the MIT Licence. The full source, issue tracker and licence text live in the repository that
          served this page.
        </p>
      </div>
      <div className="credits">
        <div>
          Interface icons: Bootstrap Icons v1.13.2, copyright The Bootstrap Authors, MIT Licence —{' '}
          <a href="https://icons.getbootstrap.com/" target="_blank" rel="noreferrer">
            icons.getbootstrap.com
          </a>
        </div>
        <div>
          Logo mark: Streamline Plump “feather-pen-solid”. Icons by Streamline —{' '}
          <a href="https://www.streamlinehq.com/" target="_blank" rel="noreferrer">
            streamlinehq.com
          </a>
          , CC BY 4.0.
        </div>
        <div>
          Typefaces: DM Sans and Lora (SIL Open Font Licence), Carlito, Caladea, Arimo, Tinos, Cousine, Noto Nastaliq
          Urdu, Noto Naskh Arabic and JetBrains Mono.
        </div>
        <div>Word, .docx and Calibri are trademarks of Microsoft Corporation. INKLEAF is not affiliated with Microsoft.</div>
      </div>
    </Dialog>
  );
}
