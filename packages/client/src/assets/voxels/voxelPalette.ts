/**
 * Pure colour reduction for voxel source views, so greedy meshing can merge
 * more faces: one shared palette per model (median cut over all its views, so
 * front and side agree), then a despeckle pass that drops lone pixels.
 */
import type { RgbaImage } from "../pixelSprites/pixelSpriteCleanup";

export const VOXEL_PALETTE_SIZE = 12;

type Rgb = [number, number, number];

export function medianCutPalette(images: readonly RgbaImage[], size: number): Rgb[] {
  const pixels: Rgb[] = [];
  for (const image of images) for (let o = 0; o < image.data.length; o += 4) if (image.data[o + 3]! >= 128) pixels.push([image.data[o]!, image.data[o + 1]!, image.data[o + 2]!]);
  if (!pixels.length) return [];
  let boxes: Rgb[][] = [pixels];
  while (boxes.length < size) {
    // Split the box with the widest channel range.
    let best = -1, bestRange = 0, bestChannel = 0;
    boxes.forEach((box, index) => {
      if (box.length < 2) return;
      for (let c = 0; c < 3; c += 1) {
        let min = 255, max = 0;
        for (const p of box) { if (p[c]! < min) min = p[c]!; if (p[c]! > max) max = p[c]!; }
        if (max - min > bestRange) { bestRange = max - min; best = index; bestChannel = c; }
      }
    });
    if (best < 0) break;
    const box = boxes[best]!.sort((a, b) => a[bestChannel]! - b[bestChannel]!);
    const middle = box.length >> 1;
    boxes = [...boxes.slice(0, best), box.slice(0, middle), box.slice(middle), ...boxes.slice(best + 1)];
  }
  return boxes.map(box => [0, 1, 2].map(c => Math.round(box.reduce((sum, p) => sum + p[c]!, 0) / box.length)) as Rgb);
}

function nearest(palette: readonly Rgb[], r: number, g: number, b: number): Rgb {
  let best = palette[0]!, bestDistance = Infinity;
  for (const colour of palette) {
    const distance = (colour[0] - r) ** 2 + (colour[1] - g) ** 2 + (colour[2] - b) ** 2;
    if (distance < bestDistance) { bestDistance = distance; best = colour; }
  }
  return best;
}

export function applyPalette(image: RgbaImage, palette: readonly Rgb[]): RgbaImage {
  const data = new Uint8ClampedArray(image.data);
  if (palette.length) for (let o = 0; o < data.length; o += 4) if (data[o + 3]! >= 128) data.set(nearest(palette, data[o]!, data[o + 1]!, data[o + 2]!), o);
  return { width: image.width, height: image.height, data };
}

/** A pixel that matches none of its four neighbours takes the colour most of them share (3 or 4 of them). */
export function despeckle(image: RgbaImage): RgbaImage {
  const { width, height } = image;
  const data = new Uint8ClampedArray(image.data);
  const key = (o: number) => (image.data[o]! << 16) | (image.data[o + 1]! << 8) | image.data[o + 2]!;
  for (let y = 1; y < height - 1; y += 1) for (let x = 1; x < width - 1; x += 1) {
    const o = (y * width + x) * 4;
    if (image.data[o + 3]! < 128) continue;
    const neighbours = [o - 4, o + 4, o - width * 4, o + width * 4].filter(n => image.data[n + 3]! >= 128);
    if (neighbours.length < 3 || neighbours.some(n => key(n) === key(o))) continue;
    const counts = new Map<number, number>();
    for (const n of neighbours) counts.set(key(n), (counts.get(key(n)) ?? 0) + 1);
    const [colour, count] = [...counts].sort((a, b) => b[1] - a[1])[0]!;
    if (count >= 3) data.set([(colour >> 16) & 255, (colour >> 8) & 255, colour & 255], o);
  }
  return { width, height, data };
}

/** Palette + despeckle for every view of one model. */
export function reduceViewColours<T extends Record<string, RgbaImage>>(views: T, size = VOXEL_PALETTE_SIZE): T {
  const palette = medianCutPalette(Object.values(views), size);
  return Object.fromEntries(Object.entries(views).map(([name, image]) => [name, despeckle(applyPalette(image, palette))])) as T;
}
