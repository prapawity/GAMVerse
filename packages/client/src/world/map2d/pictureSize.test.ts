import assert from "node:assert/strict";
import test from "node:test";
import { encodePicture } from "./pictureSize";

test("the encoded URL and its decoded pixels share a 16 MB limit, even for noisy art", async () => {
  const calls: string[] = [];
  const canvas = (first: number, second: number) => ({
    width: 1600, height: 1750,
    async convertToBlob({ type }: ImageEncodeOptions) {
      calls.push(type!);
      return { size: type === "image/png" ? first : second };
    },
  }) as unknown as OffscreenCanvas;
  assert.equal((await encodePicture(canvas(4_800_000, 3)))?.size, 4_800_000);
  assert.deepEqual(calls, ["image/png"]);
  assert.equal((await encodePicture(canvas(4_800_001, 900_000)))?.size, 900_000);
  assert.deepEqual(calls.slice(1), ["image/png", "image/webp"]);
  assert.equal(await encodePicture(canvas(6_000_000, 5_000_000)), null);
});
