export interface ShareResult {
  ok: boolean;
  method: 'share' | 'clipboard' | 'copy-fallback' | 'cancelled' | 'failed';
  message: string;
}

function legacyCopy(text: string): boolean {
  if (typeof document === 'undefined') return false;
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.left = '-9999px';
  document.body.appendChild(area);
  area.select();
  try {
    return typeof document.execCommand === 'function' && document.execCommand('copy');
  } catch {
    return false;
  } finally {
    area.remove();
  }
}

/** Share the whole document, or copy it when Web Share is unavailable. */
export async function shareDocument(title: string, text: string): Promise<ShareResult> {
  const nav = typeof navigator === 'undefined' ? null : navigator;
  if (nav && typeof nav.share === 'function') {
    try {
      await nav.share({ title, text });
      return { ok: true, method: 'share', message: 'Document shared.' };
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return { ok: false, method: 'cancelled', message: 'Sharing was cancelled; the document was not changed.' };
      }
      // A failed native share falls through to the local copy fallback.
    }
  }
  if (nav?.clipboard && typeof nav.clipboard.writeText === 'function') {
    try {
      await nav.clipboard.writeText(text);
      return { ok: true, method: 'clipboard', message: 'Document text copied to the clipboard.' };
    } catch {
      // Try the selection-based fallback below.
    }
  }
  if (legacyCopy(text)) return { ok: true, method: 'copy-fallback', message: 'Document text copied to the clipboard.' };
  return { ok: false, method: 'failed', message: 'Sharing is unavailable and the text could not be copied. Select the text and copy it manually.' };
}
