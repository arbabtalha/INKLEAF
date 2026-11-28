import { iconSource } from '../../assets/icons';

export interface IconProps {
  name: string;
  size?: number;
  className?: string;
  title?: string;
}

/**
 * Renders a Bootstrap Icons SVG inlined from the repository's SVG V2 set.
 * The glyph inherits `currentColor`, so colour always comes from tokens.
 */
export function Icon({ name, size = 16, className, title }: IconProps) {
  const source = iconSource(name);
  if (!source) {
    if (import.meta.env.DEV) console.warn(`[INKLEAF] Missing icon: ${name}`);
    return <span className={className} style={{ width: size, height: size }} aria-hidden="true" />;
  }
  return (
    <span
      className={className ? `icon ${className}` : 'icon'}
      style={{ fontSize: size }}
      title={title}
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: source }}
    />
  );
}

export function hasIconName(name: string): boolean {
  return Boolean(iconSource(name));
}
