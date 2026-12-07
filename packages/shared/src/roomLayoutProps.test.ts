import assert from "node:assert/strict";
import test from "node:test";
import { readRoomLayout, ROOM_PROP_CATALOG } from "./roomLayout.js";

test("read layout preserves normalized interaction without trusting extra metadata", () => {
  const asset = ROOM_PROP_CATALOG[0].asset;
  const layout = readRoomLayout({
    layout: {
      props: [
        {
          id: "p",
          asset,
          x: 0,
          z: 0,
          interaction: {
            kind: "embed",
            title: " link ",
            url: "https://example.com",
          },
        },
      ],
    },
  });
  assert.deepEqual(layout.props[0].interaction, {
    kind: "link",
    title: "link",
    url: "https://example.com/",
  });
});

test("voxel props keep their drawn size in the catalog, so a shower stands full height", () => {
  const shower = ROOM_PROP_CATALOG.find((item) => item.asset === "vx-bathroom-shower-white");
  assert.ok(shower);
  assert.equal(shower.height, 34 / 16);
  assert.equal(shower.width, 1);
});
