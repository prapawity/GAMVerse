// Gives 2D avatar sprites the same dark outline as the box-model props (G1), so people and furniture read as one
// pixel set. Each sprite frame is outlined once into a cached canvas: the frame's silhouette, darkened to the palette's
// outline tone, is stamped one outline-width out in eight directions under the original pixels.
const OUTLINE_RGB = "24, 20, 40";
const cache = new WeakMap<CanvasImageSource, Map<string, HTMLCanvasElement>>();

export type SourceRect = { x: number; y: number; width: number; height: number };

/** Outline width in source pixels so it lands near `targetPx` screen pixels after scaling the frame to `targetWidth`. */
export function outlineSourcePx(sourceWidth: number, targetWidth: number, targetPx = 2) {
  return Math.max(1, Math.round(targetPx * sourceWidth / Math.max(1, targetWidth)));
}

export function outlinedAvatarFrame(sprite: CanvasImageSource, source: SourceRect, outlinePx: number): HTMLCanvasElement {
  let frames = cache.get(sprite);
  if (!frames) cache.set(sprite, frames = new Map());
  const key = `${source.x},${source.y},${source.width},${source.height},${outlinePx}`;
  let frame = frames.get(key);
  if (frame) return frame;
  const pad = outlinePx;
  const silhouette = document.createElement("canvas");
  silhouette.width = source.width;
  silhouette.height = source.height;
  const s = silhouette.getContext("2d")!;
  s.drawImage(sprite, source.x, source.y, source.width, source.height, 0, 0, source.width, source.height);
  s.globalCompositeOperation = "source-in";
  s.fillStyle = `rgb(${OUTLINE_RGB})`;
  s.fillRect(0, 0, source.width, source.height);
  frame = document.createElement("canvas");
  frame.width = source.width + pad * 2;
  frame.height = source.height + pad * 2;
  const f = frame.getContext("2d")!;
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]] as const) f.drawImage(silhouette, pad + dx * outlinePx, pad + dy * outlinePx);
  f.drawImage(sprite, source.x, source.y, source.width, source.height, pad, pad, source.width, source.height);
  if (frames.size > 256) frames.clear();
  frames.set(key, frame);
  return frame;
}
