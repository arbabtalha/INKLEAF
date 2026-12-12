const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** Accept only navigable web/mail/phone links and harmless same-document paths. */
export function isSafeHyperlink(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const href = value.trim();
  if (!href || href.length > 2048 || CONTROL_CHARS.test(href) || href.includes('\\')) return false;
  if (href.startsWith('#')) return true;
  if (href.startsWith('/') && !href.startsWith('//')) return true;

  try {
    const parsed = new URL(href, 'https://inkleaf.invalid/');
    if (!['http:', 'https:', 'mailto:', 'tel:'].includes(parsed.protocol)) return false;
    if (parsed.protocol === 'mailto:' || parsed.protocol === 'tel:') return true;
    if (/^https?:\/\//i.test(href)) return Boolean(parsed.hostname);
    return parsed.origin === 'https://inkleaf.invalid';
  } catch {
    return false;
  }
}
