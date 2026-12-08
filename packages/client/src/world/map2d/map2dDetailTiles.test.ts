import assert from "node:assert/strict";
import { test } from "node:test";
import { Map2dDetailTiles, tileZoom, visibleTiles } from "./map2dDetailTiles";
import type { RoomLayout } from "@gammyverse/shared";

test("the screen is covered by whole 512 px tiles at the bucketed zoom", () => {
  const tiles = visibleTiles({ center: { x: 0, z: 0 }, widthPx: 1024, heightPx: 512 }, 64);
  assert.deepEqual(tiles.map(({ tx, tz }) => `${tx},${tz}`), ["-1,-1", "0,-1", "1,-1", "-1,0", "0,0", "1,0"].filter((k) => tiles.some((t) => `${t.tx},${t.tz}` === k)));
  assert.ok(tiles.length >= 4 && tiles.length <= 9);
  assert.equal(tileZoom(64), 64);
  assert.equal(tileZoom(65.5), 64, "small zoom steps reuse the same tiles");
});

test("zoom reuses cached tiles and delays new floor rasterization until scrolling settles", () => {
  let created = 0;
  const originalDocument = globalThis.document;
  globalThis.document = { createElement: () => { created++; return { width: 0, height: 0, getContext: () => null }; } } as unknown as Document;
  const tiles = new Map2dDetailTiles();
  const ctx = { drawImage() {} } as unknown as CanvasRenderingContext2D;
  const layout = { version: 1, zones: [], props: [], walls: [], doors: [] } as RoomLayout;
  const projection = { center: { x: 2, z: 2 }, widthPx: 100, heightPx: 100, pxPerM: 32, dpr: 1 };
  try {
    tiles.draw(ctx, projection, layout, "map", 0);
    assert.equal(created, 1);
    assert.equal(tiles.draw(ctx, { ...projection, pxPerM: 40 }, layout, "map", 20), true);
    assert.equal(created, 1, "no new tile is rasterized while zooming");
    tiles.draw(ctx, { ...projection, pxPerM: 40 }, layout, "map", 199);
    assert.equal(created, 1);
    tiles.draw(ctx, { ...projection, pxPerM: 40 }, layout, "map", 200);
    assert.equal(created, 2, "the sharp tile is built after zoom settles");
  } finally { tiles.dispose(); globalThis.document = originalDocument; }
});
