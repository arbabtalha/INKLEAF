import { isSafeHyperlink } from './safeUrl';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Only allow embedded raster images; remote URLs and SVG data are excluded. */
export function isSafeEmbeddedImageSource(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 80 * 1024 * 1024 &&
    /^data:image\/(?:png|jpe?g|gif|bmp|webp);base64,[a-z\d+/]*={0,2}$/i.test(value);
}

/** Remove active links and remote/unsupported images from untrusted document JSON. */
export function sanitizeDocumentJSON(value: unknown): void {
  if (!isRecord(value)) return;

  if (Array.isArray(value.marks)) {
    value.marks = value.marks.filter((mark) => {
      if (!isRecord(mark)) return false;
      if (mark.type !== 'link') return true;
      const attrs = isRecord(mark.attrs) ? mark.attrs : {};
      return isSafeHyperlink(attrs.href);
    });
  }

  if (Array.isArray(value.content)) {
    value.content = value.content.filter((child) => {
      if (!isRecord(child)) return false;
      if (child.type === 'image') {
        const attrs = isRecord(child.attrs) ? child.attrs : {};
        if (!isSafeEmbeddedImageSource(attrs.src)) return false;
      }
      sanitizeDocumentJSON(child);
      return true;
    });
  }
}
