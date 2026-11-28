/**
 * Icon registry.
 *
 * Every interface glyph is a Bootstrap Icons file (MIT) copied out of SVG V2.
 * The raw SVG is inlined so it inherits `currentColor` and the app ships with
 * no icon font or runtime network request. `scripts/audit-commands.ts` asserts
 * that every icon name referenced by the UI exists here.
 */
const modules = import.meta.glob('./*.svg', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

export const icons: Record<string, string> = Object.fromEntries(
  Object.entries(modules).map(([path, source]) => [
    path.replace('./', '').replace('.svg', ''),
    source,
  ]),
);

export const iconNames = Object.keys(icons).sort();

export function hasIcon(name: string): boolean {
  return name in icons;
}

export function iconSource(name: string): string | undefined {
  return icons[name];
}
