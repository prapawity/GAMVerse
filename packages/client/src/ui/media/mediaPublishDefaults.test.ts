import assert from "node:assert/strict";
import { test } from "node:test";
import { SCREEN_CAPTURE_1080P30, SCREEN_PUBLISH_OPTIONS } from "./localMediaControls";
import { CAMERA_DEGRADATION_PREFERENCE, mediaPublishDefaults, pictureDensity, SCREEN_DEGRADATION_PREFERENCE, SCREEN_VIDEO_CODEC } from "./mediaPublishDefaults";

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

test("the sound of a shared tab is sent as music in stereo, and voices keep their own settings", () => {
  assert.equal(SCREEN_CAPTURE_1080P30.audio.channelCount, 2);
  const sent = { ...mediaPublishDefaults(FakePreset), ...SCREEN_PUBLISH_OPTIONS };
  assert.deepEqual([sent.audioPreset, sent.dtx, sent.red], [{ maxBitrate: 128_000 }, false, false]);
  assert.equal("audioPreset" in mediaPublishDefaults(FakePreset), false);
});

test("a screen with two pixels for each CSS pixel asks for pictures that fill them, and never for more", () => {
  assert.deepEqual([undefined, 0, 0.8, 1, 1.5, 2, 3].map(pictureDensity), [1, 1, 1, 1, 1.5, 2, 2]);
});
