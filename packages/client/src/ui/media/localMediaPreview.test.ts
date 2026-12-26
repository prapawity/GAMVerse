import assert from "node:assert/strict";
import test from "node:test";
import type { LocalVideoTrack } from "livekit-client";
import { keepLocalPreviewTiles, localMediaPreview } from "./localMediaPreview.js";

const track = (id: string, source = "camera") => ({ id, source }) as unknown as LocalVideoTrack;
const room = (publications: { source?: unknown; track?: LocalVideoTrack; isMuted?: boolean }[]) => ({ localParticipant: { videoTrackPublications: new Map(publications.map((value, index) => [String(index), value])) } }) as unknown as Parameters<typeof localMediaPreview>[0];
test("local previews ignore muted and missing tracks, deduplicate by identity and preserve source order", () => {
  const first = track("one"), second = track("two"), muted = track("muted"), screen = track("screen", "screen_share");
  const shown = localMediaPreview(room([{ source: "camera", track: first }, { source: "camera", track: first }, { source: "screen_share", track: screen }, { source: "camera", track: muted, isMuted: true }, { source: "camera" }, { source: "camera", track: second }]));
  assert.equal(shown.cameraEnabled, true); assert.deepEqual(shown.previews.map(tile => tile.track), [first, second]);
});
test("camera enabled detection keeps its source fallback while previews require the exact publication source", () => {
  const camera = track("one"), inferred = localMediaPreview(room([{ track: camera }]));
  assert.equal(inferred.cameraEnabled, true); assert.deepEqual(inferred.previews, []);
  assert.equal(localMediaPreview(room([{ source: "camera", track: camera, isMuted: true }])).cameraEnabled, false);
});
test("unchanged previews retain the current array and tile objects; changed ordering creates the new array", () => {
  const first = track("one"), second = track("two"), current = [{ source: "camera" as const, track: first }];
  assert.equal(keepLocalPreviewTiles(current, [{ source: "camera", track: first }]), current);
  const changed = [{ source: "camera" as const, track: second }, { source: "camera" as const, track: first }];
  assert.equal(keepLocalPreviewTiles(current, changed), changed);
});
