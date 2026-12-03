/**
 * Pure clean-up for generated pixel-art sprites (no canvas, no Node APIs):
 * key out the flat magenta background, trim, and resample onto the real game
 * grid (PIXEL_SPRITE_PX_PER_M) by majority colour per cell, so "fake" pixels of
 * uneven size in a large generated image become true, uniform pixels.
 */
export const PIXEL_SPRITE_PX_PER_M = 32;
const KEY_DISTANCE_MAX = 140;
const OPAQUE_CELL_RATIO_MIN = 0.5;
const COLOUR_BUCKET_SHIFT = 4;

export type RgbaImage = { width: number; height: number; data: Uint8ClampedArray };

/** Flat magenta (#FF00FF) and the pink fringe anti-aliased into it. */
export function isKeyBackground(r: number, g: number, b: number): boolean {
  const distance = Math.hypot(255 - r, g, 255 - b);
  return distance < KEY_DISTANCE_MAX || (r > 170 && b > 170 && g < 120);
}

export function keyOutBackground(image: RgbaImage): RgbaImage {
  const data = new Uint8ClampedArray(image.data);
  for (let o = 0; o < data.length; o += 4) if (isKeyBackground(data[o]!, data[o + 1]!, data[o + 2]!)) data[o + 3] = 0;
  return { width: image.width, height: image.height, data };
}

export function trimTransparent(image: RgbaImage): RgbaImage {
  let minX = image.width, minY = image.height, maxX = -1, maxY = -1;
  for (let y = 0; y < image.height; y += 1) for (let x = 0; x < image.width; x += 1) {
    if (image.data[(y * image.width + x) * 4 + 3]! < 128) continue;
    if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
  }
  if (maxX < 0) return { width: 0, height: 0, data: new Uint8ClampedArray() };
  const width = maxX - minX + 1, height = maxY - minY + 1;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) data.set(image.data.subarray(((y + minY) * image.width + minX) * 4, ((y + minY) * image.width + maxX + 1) * 4), y * width * 4);
  return { width, height, data };
}

/** Each target pixel takes the most common colour bucket of its source cell. */
export function resampleMajority(image: RgbaImage, width: number, height: number): RgbaImage {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let ty = 0; ty < height; ty += 1) for (let tx = 0; tx < width; tx += 1) {
    const x0 = Math.floor(tx * image.width / width), x1 = Math.max(x0 + 1, Math.floor((tx + 1) * image.width / width));
    const y0 = Math.floor(ty * image.height / height), y1 = Math.max(y0 + 1, Math.floor((ty + 1) * image.height / height));
    const buckets = new Map<number, [number, number, number, number]>();
    let opaque = 0, total = 0;
    for (let y = y0; y < y1; y += 1) for (let x = x0; x < x1; x += 1) {
      total += 1;
      const o = (y * image.width + x) * 4;
      if (image.data[o + 3]! < 128) continue;
      opaque += 1;
      const r = image.data[o]!, g = image.data[o + 1]!, b = image.data[o + 2]!;
      const key = ((r >> COLOUR_BUCKET_SHIFT) << 8) | ((g >> COLOUR_BUCKET_SHIFT) << 4) | (b >> COLOUR_BUCKET_SHIFT);
      const bucket = buckets.get(key) ?? [0, 0, 0, 0];
      bucket[0] += 1; bucket[1] += r; bucket[2] += g; bucket[3] += b;
      buckets.set(key, bucket);
    }
    if (!total || opaque / total < OPAQUE_CELL_RATIO_MIN) continue;
    let best: [number, number, number, number] | undefined;
    for (const bucket of buckets.values()) if (!best || bucket[0] > best[0]) best = bucket;
    const o = (ty * width + tx) * 4;
    data[o] = Math.round(best![1] / best![0]); data[o + 1] = Math.round(best![2] / best![0]); data[o + 2] = Math.round(best![3] / best![0]); data[o + 3] = 255;
  }
  return { width, height, data };
}

/**
 * Full pass: key, trim, resample so the sprite stands `heightM` metres tall on the
 * game grid (its real visible height in the 3/4 view; people are 1.5 m).
 */
export function cleanPixelSprite(image: RgbaImage, heightM: number): RgbaImage {
  const trimmed = trimTransparent(keyOutBackground(image));
  if (!trimmed.width) return trimmed;
  const height = Math.max(1, Math.round(heightM * PIXEL_SPRITE_PX_PER_M));
  const width = Math.max(1, Math.round(height * trimmed.width / trimmed.height));
  return trimTransparent(resampleMajority(trimmed, width, height));
}

/** Generated screens are painted solid cyan so the animated screen area can be found automatically. */
export function findScreenRect(image: RgbaImage): { x: number; y: number; w: number; h: number } | undefined {
  let minX = image.width, minY = image.height, maxX = -1, maxY = -1;
  for (let y = 0; y < image.height; y += 1) for (let x = 0; x < image.width; x += 1) {
    const o = (y * image.width + x) * 4;
    if (!image.data[o + 3] || image.data[o]! > 110 || image.data[o + 1]! < 180 || image.data[o + 2]! < 180) continue;
    if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
  }
  return maxX < 0 ? undefined : { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
}
