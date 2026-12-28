import { bakeSprite, isCreatureMount } from "@gammyverse/shared";
import { boxModelFor, sculptedGrid } from "../../assets/boxModels/modelGrids";
import { spritePicture } from "./spritePixels";

const pictures = new Map<string, string>();

/** Trim the transparent sprite margins, leaving the browser to fit the whole figure into its tile. */
export function figureThumbnail(asset: string): string | null {
  const id = boxModelFor(asset);
  if (!id || typeof document === "undefined") return null;
  const cached = pictures.get(id);
  if (cached) return cached;
  const model = sculptedGrid(id);
  const grid = isCreatureMount(id) ? model.turned(1) : model;
  const { width, height, bytes } = spritePicture(grid, bakeSprite(grid));
  const bounds = visibleFigureBounds(width, height, bytes);
  if (!bounds) return null;
  const { left, top, right, bottom } = bounds;
  const canvas = document.createElement("canvas");
  canvas.width = right - left + 1;
  canvas.height = bottom - top + 1;
  const context = canvas.getContext("2d");
  if (!context) return null;
  context.putImageData(new ImageData(bytes, width, height), -left, -top);
  const url = canvas.toDataURL();
  pictures.set(id, url);
  return url;
}

/** Inclusive bounds in the sprite's original pixel coordinates. */
export function visibleFigureBounds(width: number, height: number, bytes: Uint8ClampedArray) {
  let left = width, top = height, right = -1, bottom = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!bytes[(y * width + x) * 4 + 3]) continue;
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x);
      bottom = Math.max(bottom, y);
    }
  }
  return right < left ? null : { left, top, right, bottom };
}
