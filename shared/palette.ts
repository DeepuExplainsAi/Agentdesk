import { z } from 'zod';
const color = z.string().regex(/^#[a-fA-F0-9]{6}$/);
export const paletteSchema = z
  .object({
    format: z.literal('agentdesk-palette'),
    version: z.literal(1),
    name: z.string().trim().min(1).max(80),
    background: color,
    foreground: color,
    accent: color,
  })
  .strict();
export type Palette = z.infer<typeof paletteSchema>;
export function contrast(a: string, b: string) {
  const luminance = (c: string) => {
    const rgb = [1, 3, 5]
      .map((i) => parseInt(c.slice(i, i + 2), 16) / 255)
      .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
  };
  const x = luminance(a),
    y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
/** Data only: no arbitrary CSS, URLs, scripts, selectors or extra token names. */
export function parsePalette(value: unknown): Palette {
  const p = paletteSchema.parse(value);
  if (contrast(p.background, p.foreground) < 4.5 || contrast(p.background, p.accent) < 3)
    throw Error('Palette contrast is insufficient');
  return p;
}
export function readPalette(text: string) {
  if (new TextEncoder().encode(text).length > 4096) throw Error('Palette file exceeds 4096 bytes');
  return parsePalette(JSON.parse(text));
}
