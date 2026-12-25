import type { Rgb } from "../voxelArt/artColour.js";

export const colourDistance = (a: Rgb, b: Rgb) => Math.hypot((a >> 16) - (b >> 16), ((a >> 8) & 255) - ((b >> 8) & 255), (a & 255) - (b & 255));

const RED = 0.2126, GREEN = 0.7152, BLUE = 0.0722;
const linear = (channel: number) => { const v = channel / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const luminance = (colour: Rgb) => linear((colour >> 16) & 255) * RED + linear((colour >> 8) & 255) * GREEN + linear(colour & 255) * BLUE;
/** From 1 (the same) to 21 (black on white), as in the accessibility guidelines. */
export const contrastRatio = (a: Rgb, b: Rgb) => { const x = luminance(a), y = luminance(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
