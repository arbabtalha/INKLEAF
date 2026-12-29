export interface SignatureStyle {
  family: string;
  weight: number;
  size: number;
  underline: boolean;
  slant: number;
  shadow: boolean;
}

/** The same six canvas styles as EduPDF, with locally bundled font families. */
export const SIG_FONTS: Record<string, SignatureStyle> = {
  cursive: { family: 'Dancing Script', weight: 600, size: 52, underline: false, slant: 0, shadow: true },
  bold: { family: 'Pacifico', weight: 400, size: 44, underline: false, slant: 0, shadow: true },
  underline: { family: 'Great Vibes', weight: 400, size: 56, underline: true, slant: 0, shadow: false },
  slanted: { family: 'Sacramento', weight: 400, size: 58, underline: false, slant: -8, shadow: false },
  block: { family: 'Satisfy', weight: 400, size: 46, underline: false, slant: 0, shadow: true },
  minimal: { family: 'Allura', weight: 400, size: 54, underline: true, slant: 0, shadow: false },
};

export function drawSignature(
  canvas: HTMLCanvasElement,
  name: string,
  styleName = 'cursive',
  ink = '#14201f',
): string {
  const style = SIG_FONTS[styleName] ?? SIG_FONTS.cursive;
  const width = Math.max(240, canvas.clientWidth || 340);
  const height = 120;
  const ratio = Math.min(3, Math.max(1, window.devicePixelRatio || 1));
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas is not available in this browser.');
  context.scale(ratio, ratio);
  context.clearRect(0, 0, width, height);
  context.beginPath();
  context.moveTo(width * 0.05, height * 0.8);
  context.lineTo(width * 0.95, height * 0.8);
  context.strokeStyle = `${ink}22`;
  context.lineWidth = 1;
  context.stroke();
  if (style.shadow) {
    context.shadowColor = `${ink}30`;
    context.shadowBlur = 6;
    context.shadowOffsetX = 2;
    context.shadowOffsetY = 2;
  }
  const font = (size: number) => `${style.weight} ${size}px "${style.family}", cursive`;
  context.font = font(style.size);
  const measured = context.measureText(name).width;
  const maxWidth = width * 0.9;
  const size = measured > maxWidth ? Math.max(12, Math.floor(style.size * (maxWidth / measured))) : style.size;
  context.font = font(size);
  const textY = height * 0.72;
  context.fillStyle = ink;
  context.textBaseline = 'alphabetic';
  context.textAlign = 'center';
  if (style.slant) {
    context.save();
    context.transform(1, 0, Math.tan(style.slant * Math.PI / 180), 1, 0, 0);
  }
  context.fillText(name, width / 2, textY);
  if (style.slant) context.restore();
  context.shadowColor = 'transparent';
  context.shadowBlur = 0;
  context.strokeStyle = ink;
  context.lineWidth = style.underline ? 1.5 : 1.2;
  context.globalAlpha = style.underline ? 0.65 : 0.45;
  context.beginPath();
  if (style.underline) {
    const y = textY + size * 0.12;
    context.moveTo(width * 0.08, y);
    context.bezierCurveTo(width * 0.3, y + 6, width * 0.65, y - 4, width * 0.92, y + 3);
  } else {
    const swash = Math.min(context.measureText(name).width * 1.1, width * 0.8);
    const start = (width - swash) / 2;
    const y = textY + size * 0.18;
    context.moveTo(start, y + 4);
    context.bezierCurveTo(start + swash * 0.25, y + 10, start + swash * 0.75, y - 2, start + swash * 0.92, y + 6);
  }
  context.stroke();
  context.globalAlpha = 1;
  return canvas.toDataURL('image/png');
}
