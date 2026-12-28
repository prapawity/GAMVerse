/** The sprite, wall and light painters need only the 2D canvas API. A worker has no DOM. */
export function artCanvas(): HTMLCanvasElement {
  return typeof document === "undefined"
    ? new OffscreenCanvas(1, 1) as unknown as HTMLCanvasElement
    : document.createElement("canvas");
}
