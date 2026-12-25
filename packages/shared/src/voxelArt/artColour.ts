/** Colours of the in-house pixel art as 0xRRGGBB numbers, with one shading rule for every model and floor. */
export type Rgb = number;

/** Shade and light lean toward these hues, so dark tones turn violet and bright tones warm instead of grey. */
const SHADE_HUE: Rgb = 0x2a1c4a;
const LIGHT_HUE: Rgb = 0xfff0c8;
const SHADE_STRENGTH = 0.95;
const LIGHT_STRENGTH = 1.6;

export const hexRgb = (hex: string): Rgb => Number.parseInt(hex.slice(1, 7), 16);
export const rgbHex = (colour: Rgb): string => `#${(colour & 0xffffff).toString(16).padStart(6, "0")}`;

const byte = (value: number) => Math.max(0, Math.min(255, Math.round(value)));

/** Blend from `a` (t = 0) to `b` (t = 1). */
export function mixRgb(a: Rgb, b: Rgb, t: number): Rgb {
  const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
  const br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
  return (byte(ar + (br - ar) * t) << 16) | (byte(ag + (bg - ag) * t) << 8) | byte(ab + (bb - ab) * t);
}

/** The same material in more (k > 1) or less (k < 1) light. 1 returns the colour unchanged. */
export function toneRgb(colour: Rgb, k: number): Rgb {
  if (k === 1) return colour;
  return k < 1 ? mixRgb(colour, SHADE_HUE, Math.min(1, (1 - k) * SHADE_STRENGTH)) : mixRgb(colour, LIGHT_HUE, Math.min(1, (k - 1) * LIGHT_STRENGTH));
}

const linear = (value: number) => (value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
const luminance = (colour: Rgb) => 0.2126 * linear(((colour >> 16) & 255) / 255) + 0.7152 * linear(((colour >> 8) & 255) / 255) + 0.0722 * linear((colour & 255) / 255);
/** How well one colour is seen on the other (WCAG): 1 is not at all, shapes need 3 and text needs 4.5. */
export function contrastRgb(a: Rgb, b: Rgb): number {
  const one = luminance(a), other = luminance(b);
  return (Math.max(one, other) + 0.05) / (Math.min(one, other) + 0.05);
}

/** Repeatable 0..1 noise from whole numbers: the same on every machine, so every browser draws the same wood grain. */
export function artNoise(x: number, y = 0, z = 0, seed = 0): number {
  let hash = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(z | 0, 2147483647) + Math.imul(seed | 0, 1274126177)) | 0;
  hash = Math.imul(hash ^ (hash >>> 13), 1274126177);
  return ((hash ^ (hash >>> 16)) >>> 0) / 2 ** 32;
}
