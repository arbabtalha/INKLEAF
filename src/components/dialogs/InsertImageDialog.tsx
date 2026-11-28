import { useRef, useState } from 'react';
import { Dialog } from '../ui/Dialog';
import { useApp } from '../AppContext';
import { Icon } from '../ui/Icon';
import { formatBytes, readFileAsDataUrl } from '../../lib/download';

const MAX_IMAGE_BYTES = 12 * 1024 * 1024;
const ACCEPTED = ['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/svg+xml'];

export function InsertImageDialog() {
  const { api } = useApp();
  const input = useRef<HTMLInputElement>(null);
  const [src, setSrc] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [size, setSize] = useState(0);
  const [alt, setAlt] = useState('');
  const [width, setWidth] = useState(100);
  const [over, setOver] = useState(false);

  const accept = async (file: File | undefined) => {
    if (!file) return;
    if (!ACCEPTED.includes(file.type)) {
      api.notify('That file type cannot be placed on the page. Use PNG, JPEG, GIF, WebP or SVG.', 'error');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      api.notify(`That image is ${formatBytes(file.size)}. The limit is 12 MB.`, 'error');
      return;
    }
    const data = await readFileAsDataUrl(file);
    setSrc(data);
    setName(file.name);
    setSize(file.size);
    if (!alt) setAlt(file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' '));
  };

  const insert = () => {
    if (!src) return;
    api.closeDialog();
    api.insertImage(src, alt.trim(), width);
  };

  return (
    <Dialog
      title="Insert a picture"
      description="The image is embedded in the document, so the exported .docx and the saved copy carry it too."
      onClose={api.closeDialog}
      width={580}
      footer={
        <>
          <button type="button" className="btn btn--ghost" onClick={api.closeDialog}>
            Cancel
          </button>
          <button type="button" className="btn btn--primary" onClick={insert} disabled={!src}>
            Insert picture
          </button>
        </>
      }
    >
      <input
        ref={input}
        type="file"
        accept={ACCEPTED.join(',')}
        hidden
        onChange={(event) => void accept(event.target.files?.[0])}
      />

      {src ? (
        <div className="image-preview">
          <img src={src} alt="" />
          <div className="image-preview__meta">
            <div style={{ fontSize: 13, fontWeight: 600, wordBreak: 'break-all' }}>{name}</div>
            <div style={{ fontSize: 11.5, color: 'var(--ink-faint)', margin: '2px 0 12px' }}>{formatBytes(size)}</div>
            <div className="form-row">
              <label className="label" htmlFor="image-width">
                Width — {width}% of the text column
              </label>
              <input
                id="image-width"
                type="range"
                min={15}
                max={100}
                step={5}
                value={width}
                onChange={(event) => setWidth(Number(event.target.value))}
                style={{ width: '100%' }}
              />
            </div>
            <button type="button" className="btn btn--outline btn--sm" onClick={() => input.current?.click()}>
              Choose another file
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          className={`image-drop${over ? ' is-over' : ''}`}
          style={{ width: '100%' }}
          onClick={() => input.current?.click()}
          onDragOver={(event) => {
            event.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(event) => {
            event.preventDefault();
            setOver(false);
            void accept(event.dataTransfer.files?.[0]);
          }}
        >
          <span className="image-drop__icon">
            <Icon name="image" size={26} />
          </span>
          <strong style={{ color: 'var(--ink)' }}>Drop a picture here</strong>
          <div style={{ marginTop: 3 }}>or click to choose a file · PNG, JPEG, GIF, WebP, SVG · up to 12 MB</div>
        </button>
      )}

      <div className="form-row" style={{ marginTop: 16 }}>
        <label className="label" htmlFor="image-alt">
          Alternative text — read aloud and shown if the picture cannot load
        </label>
        <input
          id="image-alt"
          className="field"
          value={alt}
          onChange={(event) => setAlt(event.target.value)}
          placeholder="Describe the picture"
        />
      </div>
    </Dialog>
  );
}
