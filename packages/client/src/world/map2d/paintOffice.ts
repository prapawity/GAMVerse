import { waitingForArt } from "./artSprites";
import { pictureBases } from "./mapPictureBase";
import { paintOfficeScene } from "./officeScene";
import type { PaintOffice } from "./officePicture";
import { idleSlice } from "./pictureIdle";
import { encodePicture, pictureSize } from "./pictureSize";

const PHONE_SHORT_EDGE_PX = 800;

/** Only expose a decoded image. In particular a cancelled toBlob or decode must never
 * replace the next office's picture, or leave a blob URL behind. */
export const paintOffice: PaintOffice = (layout, done) => {
  const phone = window.innerWidth <= PHONE_SHORT_EDGE_PX ||
    (window.innerHeight <= PHONE_SHORT_EDGE_PX && window.matchMedia("(pointer: coarse)").matches);
  const { projection, widthM, depthM } = pictureSize(layout, phone);
  let paused = false, cancelled = false, encoding = false;
  let cancelSlice: (() => void) | undefined, worker: Worker | undefined, triedWorker = false;
  let canvas: HTMLCanvasElement | undefined, scene: ReturnType<typeof paintOfficeScene> | undefined;
  let decoding: string | undefined;

  function releaseCanvas() {
    if (canvas) canvas.width = canvas.height = 0;
    canvas = undefined;
    scene = undefined;
  }
  function stop() {
    cancelled = true;
    cancelSlice?.();
    worker?.terminate();
    releaseCanvas();
    if (decoding) URL.revokeObjectURL(decoding);
  }
  function fail() {
    if (cancelled) return;
    stop();
    done(null);
  }
  async function publish(blob: Blob | null) {
    if (cancelled) return;
    releaseCanvas();
    if (!blob) return fail();
    try {
      const image = new Image();
      image.src = decoding = URL.createObjectURL(blob);
      await image.decode();
      if (cancelled) return;
      const url = decoding;
      decoding = undefined;
      done({ url, widthM, depthM });
    } catch { fail(); }
  }

  // Cold 3D visits have no scene or sprites to borrow. A short-lived worker owns all
  // its temporary sheets, leaving the world's threads and frame budgets alone.
  function startWorker() {
    triedWorker = true;
    try {
      worker = new Worker(new URL("./officeScene.worker.ts", import.meta.url), { type: "module" });
      worker.onerror = () => {
        worker?.terminate();
        worker = undefined;
        schedule();
      };
      worker.onmessage = ({ data }: MessageEvent<Blob | null>) => {
        worker?.terminate();
        worker = undefined;
        encoding = true;
        void publish(data);
      };
      worker.postMessage({ layout, projection });
      return true;
    } catch {
      worker?.terminate();
      worker = undefined;
      return false;
    }
  }

  function schedule() {
    if (!paused && !cancelled && !encoding && !worker && !cancelSlice) cancelSlice = idleSlice(draw);
  }
  function draw(endMs: number) {
    cancelSlice = undefined;
    if (cancelled || paused) return;
    if (performance.now() >= endMs) return schedule();
    try {
      const base = pictureBases.get(layout);
      if (base?.foregroundPending?.()) return schedule();
      if (!scene) {
        if (base && ((layout.ground && !base.ground.completedOverview) || waitingForArt(base.sprites))) return schedule();
        if (!base && layout.ground && !triedWorker && typeof Worker !== "undefined" && typeof OffscreenCanvas !== "undefined" && startWorker()) return;
        canvas = document.createElement("canvas");
        canvas.width = projection.widthPx;
        canvas.height = projection.heightPx;
        const ctx = canvas.getContext("2d", { alpha: false, willReadFrequently: true });
        if (!ctx) return fail();
        scene = paintOfficeScene(ctx, projection, layout, base);
      }
      while (performance.now() < endMs) {
        const step = scene.next();
        if (step.done) {
          encoding = true;
          void encodePicture(canvas!).then(publish, fail);
          return;
        }
      }
      schedule();
    } catch { fail(); }
  }
  schedule();
  return {
    cancel: stop,
    pause(value) {
      if (paused === value || cancelled) return;
      paused = value;
      worker?.postMessage({ paused });
      if (paused) { cancelSlice?.(); cancelSlice = undefined; }
      else schedule();
    },
  };
};
