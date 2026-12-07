import assert from "node:assert/strict";
import { test } from "node:test";
import { CAMERA_DEGRADATION_PREFERENCE, mediaPublishDefaults, SCREEN_DEGRADATION_PREFERENCE } from "./mediaPublishDefaults";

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
