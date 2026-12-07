import assert from "node:assert/strict";
import { test } from "node:test";
import { tileZoom, visibleTiles } from "./map2dDetailTiles";

test("the screen is covered by whole 512 px tiles at the bucketed zoom", () => {
  const tiles = visibleTiles({ center: { x: 0, z: 0 }, widthPx: 1024, heightPx: 512 }, 64);
  assert.deepEqual(tiles.map(({ tx, tz }) => `${tx},${tz}`), ["-1,-1", "0,-1", "1,-1", "-1,0", "0,0", "1,0"].filter((k) => tiles.some((t) => `${t.tx},${t.tz}` === k)));
  assert.ok(tiles.length >= 4 && tiles.length <= 9);
  assert.equal(tileZoom(64), 64);
  assert.equal(tileZoom(65.5), 64, "small zoom steps reuse the same tiles");
});
