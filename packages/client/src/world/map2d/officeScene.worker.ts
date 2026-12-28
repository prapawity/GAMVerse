import type { RoomLayout } from "@gammyverse/shared";
import { encodePicture } from "./pictureSize";
import { paintOfficeScene } from "./officeScene";
import type { Map2dProjection } from "./map2dProjection";

type Request = { layout: RoomLayout; projection: Map2dProjection } | { paused: boolean };
const thread = self as unknown as { onmessage(event: MessageEvent<Request>): void; postMessage(blob: Blob | null): void };
const TURN_MS = 5;
let paused = false, painting: Generator | undefined, canvas: OffscreenCanvas;
const { port1, port2 } = new MessageChannel();
port1.onmessage = () => {
  if (paused || !painting) return;
  try {
    const end = performance.now() + TURN_MS;
    do {
      if (painting.next().done) {
        painting = undefined;
        void encodePicture(canvas).then(blob => thread.postMessage(blob), () => thread.postMessage(null));
        return;
      }
    } while (performance.now() < end);
    port2.postMessage(null);
  } catch { thread.postMessage(null); }
};

thread.onmessage = ({ data }) => {
  if ("paused" in data) {
    paused = data.paused;
  } else {
    const { layout, projection } = data;
    canvas = new OffscreenCanvas(projection.widthPx, projection.heightPx);
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return thread.postMessage(null);
    painting = paintOfficeScene(ctx as unknown as CanvasRenderingContext2D, projection, layout);
  }
  if (!paused) port2.postMessage(null);
};
