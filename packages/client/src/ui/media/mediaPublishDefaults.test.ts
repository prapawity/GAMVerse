import assert from "node:assert/strict";
import { test } from "node:test";
import { CAMERA_DEGRADATION_PREFERENCE, mediaPublishDefaults, SCREEN_DEGRADATION_PREFERENCE, SCREEN_VIDEO_CODEC } from "./mediaPublishDefaults";

class FakePreset { constructor(readonly width: number, readonly height: number, readonly maxBitrate: number, readonly maxFramerate: number) {} }

test("publishing prefers VP9 with a VP8 backup, small camera layers, and loss-tolerant audio", () => {
  const defaults = mediaPublishDefaults(FakePreset);
  assert.equal(defaults.videoCodec, "vp9");
  assert.deepEqual(defaults.backupCodec, { codec: "vp8" });
  assert.deepEqual((defaults.videoSimulcastLayers as FakePreset[]).map((layer) => layer.height), [180, 360]);
  assert.equal(defaults.red, true);
  assert.equal(defaults.dtx, true);
});

test("cameras trade sharpness for smoothness; screen shares keep sharpness", () => {
  assert.equal(CAMERA_DEGRADATION_PREFERENCE, "balanced");
  assert.equal(SCREEN_DEGRADATION_PREFERENCE, "maintain-resolution");
});

test("a shared screen goes out in full size, with one cheap small picture beside it", () => {
  // With VP9 the SDK turns the hint "detail" into "motion", and text arrives in half the size.
  assert.equal(SCREEN_VIDEO_CODEC, "vp8");
  const small = mediaPublishDefaults(FakePreset).screenShareSimulcastLayers as FakePreset[];
  assert.deepEqual(small.map(({ width, height }) => [width, height]), [[640, 360]]);
  assert.ok(small[0]!.maxBitrate <= 200_000 && small[0]!.maxFramerate <= 5);
});
