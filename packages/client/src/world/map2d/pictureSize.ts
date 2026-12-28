import { DEFAULT_MAP_SIZE_M, type RoomLayout } from "@gammyverse/shared";
import { SURROUNDINGS_M } from "./groundBeyond";
import { restingScale } from "./map2dPixels";
import type { Map2dProjection } from "./map2dProjection";

// Leave room for the encoded image behind the shared URL as well as the decoded RGBA pixels.
const DESKTOP_PIXELS = 2_800_000, PHONE_PIXELS = 1_100_000;
const MAX_EDGE_PX = 4096, MAX_PX_PER_M = 16;

export function pictureSize(layout: Pick<RoomLayout, "dimensions" | "ground">, phone: boolean) {
  const { width, depth } = layout.dimensions ?? DEFAULT_MAP_SIZE_M;
  const borderM = layout.ground ? SURROUNDINGS_M : 0;
  const wide = width + 2 * borderM, high = depth + 2 * borderM;
  const limit = Math.min(MAX_PX_PER_M, MAX_EDGE_PX / Math.max(wide, high), Math.sqrt((phone ? PHONE_PIXELS : DESKTOP_PIXELS) / (wide * high)));
  const pxPerM = restingScale({ pxPerM: limit, dpr: 1 });
  const widthPx = Math.max(1, Math.floor(wide * pxPerM)), heightPx = Math.max(1, Math.floor(high * pxPerM));
  const projection: Map2dProjection = { center: { x: 0, z: 0 }, widthPx, heightPx, pxPerM, dpr: 1 };
  // The two rounded pixel counts can have slightly different aspect ratios. Preserve one metre
  // per world unit on both axes, even for a prop on the last half-pixel of the map.
  return { widthM: widthPx / pxPerM, depthM: heightPx / pxPerM, projection };
}

const PICTURE_LIMIT_BYTES = 16_000_000, RGBA_BYTES_PER_PIXEL = 4;
const WEBP_QUALITY = 0.98;

/** Keep the PNG when possible. Unusually noisy ground may need a more compact encoding.
 * Neither route paints the scene again. */
export async function encodePicture(canvas: HTMLCanvasElement | OffscreenCanvas): Promise<Blob | null> {
  const availableBytes = PICTURE_LIMIT_BYTES - RGBA_BYTES_PER_PIXEL * canvas.width * canvas.height;
  const encode = (type: string, quality?: number) => "convertToBlob" in canvas
    ? canvas.convertToBlob({ type, quality })
    : new Promise<Blob | null>(resolve => canvas.toBlob(resolve, type, quality));
  const png = await encode("image/png");
  if (!png || png.size <= availableBytes) return png;
  const smaller = await encode("image/webp", WEBP_QUALITY);
  return smaller && smaller.size <= availableBytes ? smaller : null;
}
