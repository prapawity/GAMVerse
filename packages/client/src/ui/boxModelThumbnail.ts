import { boxModelBoxes } from "../assets/boxModels/boxModels";
import { drawBoxModel } from "../world/map2d/boxModelSprite";

/** Card image size; the model is scaled to fill most of it. */
const THUMBNAIL_PX = 96;
const FILL_RATIO = 0.8;
const cache = new Map<string, string | null>();

/**
 * A catalog card image drawn from the prop's box model, the same model the 2D map and 3D world draw, so a card looks
 * like the prop it places. Null when the prop has no box model. Rendered once per asset on a 2D canvas (no WebGL).
 */
export function boxModelThumbnailUrl(asset: string): string | null {
  if (cache.has(asset)) return cache.get(asset)!;
  const boxes = boxModelBoxes(asset);
  let url: string | null = null;
  if (boxes && typeof document !== "undefined") {
    // Fit the model: its widest extent across x/z plus its height sets the scale.
    let extent = 0.5;
    for (const [x, y, z, w, h, d] of boxes) extent = Math.max(extent, Math.abs(x) + w / 2, Math.abs(z) + d / 2, (y + h) / 2);
    const pxPerM = (THUMBNAIL_PX * FILL_RATIO) / (extent * 2);
    const canvas = document.createElement("canvas");
    canvas.width = THUMBNAIL_PX; canvas.height = THUMBNAIL_PX;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      const height = Math.max(...boxes.map(([, y, , , h]) => y + h));
      drawBoxModel(ctx, asset, boxes, 0, THUMBNAIL_PX / 2, THUMBNAIL_PX / 2 + (height * pxPerM) / 2, pxPerM);
      url = canvas.toDataURL();
    }
  }
  cache.set(asset, url);
  return url;
}
