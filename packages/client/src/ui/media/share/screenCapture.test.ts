import assert from "node:assert/strict";
import test from "node:test";
import { SCREEN_PUBLISH_OPTIONS } from "../localMediaControls";
import { captureScreen, fullScreenEncoding } from "./screenCapture";

function screen(width: number, refuses = false) {
  const asked: MediaTrackConstraints[] = []; const media = { contentHint: "", getSettings: () => ({ width }), getConstraints: () => ({ width: 2560, height: 1440 }), applyConstraints: async (next: MediaTrackConstraints) => { asked.push(next); if (refuses) throw new Error("no"); } };
  return { media, asked, track: { mediaStreamTrack: media } as never };
}
test("a large screen is asked for in its size and taken 15 times a second; a normal one stays as it was", async () => {
  const large = screen(2560); let options!: { resolution: object; contentHint: string; selfBrowserSurface: string }; await captureScreen(async asked => { options = asked; return [large.track]; });
  assert.deepEqual(options.resolution, { width: 2560, height: 1440, frameRate: 30 }); assert.deepEqual([options.selfBrowserSurface, large.media.contentHint], ["exclude", "detail"]);
  assert.deepEqual(large.asked, [{ width: 2560, height: 1440, frameRate: 15 }], "the size stays limited"); assert.deepEqual(fullScreenEncoding(large.track), { maxBitrate: 6_000_000, maxFramerate: 15 });
  const normal = screen(1920); await captureScreen(async () => [normal.track]); assert.deepEqual(normal.asked, []); assert.deepEqual(fullScreenEncoding(normal.track), SCREEN_PUBLISH_OPTIONS.screenShareEncoding);
});
test("a browser that cannot lower the number of pictures shares all the same", async () => { const large = screen(2560, true); assert.deepEqual(await captureScreen(async () => [large.track]), [large.track]); });
