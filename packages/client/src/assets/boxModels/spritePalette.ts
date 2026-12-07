/**
 * Picks a ship prop's three box-model colours (main, second, accent) from its pixel sprite, so the 3D box model wears
 * the same colours Codex drew. Pure: takes RGBA pixels, returns #rrggbb strings.
 */
type Rgba = { width: number; height: number; data: Uint8Array | Uint8ClampedArray };

/** Colours closer than this (RGB distance) count as the same shade. */
const SAME_SHADE_DISTANCE = 48;
/** Outline pixels (very dark) are ignored, or every prop would come out near black. */
const OUTLINE_LUMA = 38;
const BUCKET = 16;

const hex = ([r, g, b]: readonly number[]) => `#${[r, g, b].map((v) => Math.round(v!).toString(16).padStart(2, "0")).join("")}`;
const distance = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!);
const saturation = ([r, g, b]: readonly number[]) => Math.max(r!, g!, b!) - Math.min(r!, g!, b!);

export function spritePalette(image: Rgba): [string, string, string] | undefined {
  const buckets = new Map<number, { n: number; sum: [number, number, number] }>();
  for (let i = 0; i < image.data.length; i += 4) {
    if (image.data[i + 3]! < 128) continue;
    const r = image.data[i]!, g = image.data[i + 1]!, b = image.data[i + 2]!;
    if (0.299 * r + 0.587 * g + 0.114 * b < OUTLINE_LUMA) continue;
    const key = ((r / BUCKET) | 0) << 16 | ((g / BUCKET) | 0) << 8 | ((b / BUCKET) | 0);
    const bucket = buckets.get(key) ?? { n: 0, sum: [0, 0, 0] };
    bucket.n += 1; bucket.sum[0] += r; bucket.sum[1] += g; bucket.sum[2] += b;
    buckets.set(key, bucket);
  }
  // Merge buckets into distinct shades, most common first.
  const shades: Array<{ n: number; rgb: number[] }> = [];
  for (const { n, sum } of [...buckets.values()].sort((a, b) => b.n - a.n)) {
    const rgb = sum.map((v) => v / n);
    const same = shades.find((shade) => distance(shade.rgb, rgb) < SAME_SHADE_DISTANCE);
    if (same) same.n += n; else shades.push({ n, rgb });
  }
  if (!shades.length) return undefined;
  shades.sort((a, b) => b.n - a.n);
  const main = shades[0]!.rgb;
  const second = shades[1]?.rgb ?? main;
  // The accent is the most saturated shade among the common ones that is not main or second.
  const rest = shades.slice(2, 8);
  const accent = rest.length ? rest.reduce((best, shade) => saturation(shade.rgb) > saturation(best.rgb) ? shade : best).rgb : second;
  return [hex(main), hex(second), hex(accent)];
}
