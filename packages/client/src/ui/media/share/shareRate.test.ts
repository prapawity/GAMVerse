import assert from "node:assert/strict";
import test from "node:test";
import { SCREEN_PUBLISH_OPTIONS } from "../localMediaControls";
import { SCREEN_FIRST_BITRATE_BPS, SCREEN_RATE_CHECK_MS, screenStartOptions, ShareRate } from "./shareRate";

const picture = (sender?: never, width = 1920) => ({ mediaStreamTrack: { getSettings: () => ({ width }) } as never, sender });
const FULL = SCREEN_PUBLISH_OPTIONS.screenShareEncoding!.maxBitrate;
const flush = async () => { for (let turn = 0; turn < 5; turn++) await Promise.resolve(); };
function fixture() {
  const timers: { run(): void; delayMs: number }[] = []; let fails = 0, sets = 0; const layers = [{ rid: "q", maxBitrate: 300_000 }, { rid: "h", maxBitrate: screenStartOptions(picture()).screenShareEncoding!.maxBitrate }];
  const sender = { getParameters: () => ({ encodings: layers.map(layer => ({ ...layer })) }), setParameters: async (next: { encodings: typeof layers }) => { sets++; if (fails-- > 0) throw new Error("changed meanwhile"); layers.splice(0, 2, ...next.encodings); } } as never;
  const rate = new ShareRate((run, delayMs) => { const timer = { run, delayMs }; timers.push(timer); return () => { const at = timers.indexOf(timer); if (at >= 0) timers.splice(at, 1); }; });
  return { rate, sender, layers, timers, sets: () => sets, fail: () => { fails = 1; }, tick: async () => { timers.shift()!.run(); await flush(); } };
}
test("a screen starts with a modest rate and gets the full one after 2.5 s; the small picture stays as cheap as it was", async () => {
  const f = fixture(); assert.ok(SCREEN_FIRST_BITRATE_BPS <= 1_000_000); assert.equal(f.layers[1]!.maxBitrate, SCREEN_FIRST_BITRATE_BPS); f.rate.published(picture(f.sender)); assert.equal(f.timers[0]!.delayMs, SCREEN_RATE_CHECK_MS);
  await f.tick(); assert.deepEqual(f.layers.map(layer => layer.maxBitrate), [300_000, FULL]); await f.tick(); assert.equal(f.sets(), 1, "nothing is set twice");
});
test("a rate that could not be raised, or that LiveKit has put back, is raised the next time", async () => {
  const f = fixture(); f.fail(); f.rate.published(picture(f.sender)); await f.tick(); assert.equal(f.layers[1]!.maxBitrate, SCREEN_FIRST_BITRATE_BPS); await f.tick(); assert.equal(f.layers[1]!.maxBitrate, FULL);
  f.layers[1]!.maxBitrate = SCREEN_FIRST_BITRATE_BPS; await f.tick(); assert.equal(f.layers[1]!.maxBitrate, FULL);
});
test("one clock at a time, none after the end, and a picture without a sender is no problem", async () => {
  const f = fixture(); f.rate.published(picture()); f.rate.published(picture()); assert.equal(f.timers.length, 1); await f.tick(); f.rate.stop(); assert.equal(f.timers.length, 0);
});
test("a large screen gets more in the end, but starts just as modestly", async () => {
  const f = fixture(); assert.deepEqual(screenStartOptions(picture(undefined, 2560)).screenShareEncoding, { maxBitrate: SCREEN_FIRST_BITRATE_BPS, maxFramerate: 15 }); f.rate.published(picture(f.sender, 2560)); await f.tick(); assert.equal(f.layers[1]!.maxBitrate, 6_000_000);
});
