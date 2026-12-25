import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { createCampusOfficeDraft, generateVillage, roomPropDefinition, type RoomLayout, type RoomLayoutProp } from "@gammyverse/shared";
import { boxModelFor } from "../../assets/boxModels/boxModels";
import { spritesOfMap } from "./map2dPropDrawing";
import { drawMap2dSceneOverlay } from "./map2dSceneOverlay";
import { wallThings } from "./map2dWallThings";

const realDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
beforeEach(() => Object.defineProperty(globalThis, "document", { configurable: true, value: { createElement: () => ({ width: 0, height: 0, getContext: () => ({ createImageData: (width: number, height: number) => ({ data: new Uint8ClampedArray(width * height * 4) }), putImageData() {} }) }) } }));
afterEach(() => { if (realDocument) Object.defineProperty(globalThis, "document", realDocument); else Reflect.deleteProperty(globalThis, "document"); });

const looksAlong = ({ rotation }: RoomLayoutProp) => Math.abs(Math.cos(rotation)) > 0.7;

test("in the older office a picture on the far wall is seen and one on the near wall is not, however they are turned", () => {
  for (const size of [{ totalPeople: 60, peoplePerTeam: 6, teamCount: 10, seed: 3 }, { totalPeople: 150, peoplePerTeam: 15, teamCount: 10, seed: 12345 }]) {
    const { layout } = createCampusOfficeDraft(size, "furnished"), things = wallThings(layout), pictures = layout.props.filter((prop) => prop.asset === "office-wall-picture"), seen = { far: 0, near: 0 };
    for (const picture of pictures.filter(looksAlong)) {
      const room = layout.zones.find((zone) => Math.abs(zone.x - picture.x) <= zone.width / 2 && Math.abs(zone.z - picture.z) <= zone.depth / 2)!, far = picture.z < room.z, { inSight, shown } = things.get(picture.id)!;
      assert.equal(inSight, far, `${picture.id} in ${room.name}`);
      seen[far ? "far" : "near"] += 1;
      // It has a painted picture instead of a grey box, and one sees its front.
      if (far) assert.ok(boxModelFor(shown.asset) && shown.rotation === 0 && shown.x === picture.x && shown.z === picture.z);
    }
    assert.ok(seen.far >= 5 && seen.near >= 3, JSON.stringify(seen));
    assert.ok(pictures.filter((picture) => !looksAlong(picture)).every(({ id }) => !things.get(id)!.inSight), "on side walls one would see only the edge");
  }
});

test("in a village everything on a far wall is drawn as it is, and nothing on a side wall", () => {
  for (const [teamCount, peoplePerTeam] of [[1, 5], [8, 8], [20, 10]] as const) {
    const { layout } = generateVillage({ teamCount, peoplePerTeam, seed: 1 }), things = wallThings(layout), hung = layout.props.filter(({ asset }) => roomPropDefinition(asset)?.wallMounted);
    assert.ok(hung.length > 8 && hung.length === things.size);
    for (const prop of hung) { const { inSight, shown } = things.get(prop.id)!; assert.equal(inSight, looksAlong(prop), prop.id); assert.equal(shown, prop); }
  }
});

/** A room with a picture 0.3 m from its far or its near wall. */
const room = (wall: "far" | "near" | "none", quarters = 0): RoomLayout => ({
  version: 1, dimensions: { width: 20, depth: 20 }, zones: [], doors: [],
  walls: wall === "none" ? [] : [{ id: "far", axis: "horizontal", x: 0, z: -3, length: 8, thickness: 0.2, height: 2.6 }, { id: "near", axis: "horizontal", x: 0, z: 3, length: 8, thickness: 0.2, height: 2.6 }],
  props: [{ id: "picture", asset: "office-wall-picture", x: 1, z: wall === "near" ? 2.7 : -2.7, width: 1.5, depth: 0.5, rotation: (quarters * Math.PI) / 2, collision: false, elevation: 1.5 }],
});
/** How many pictures the thing adds to the map, and how strong they are. */
function drawn(layout: RoomLayout, editProps = false): number[] {
  const alphas: number[] = [], state: Record<string, unknown> = { globalAlpha: 1 }, saved: unknown[] = [];
  const ctx = new Proxy(state, { get: (target, key: string) => (key in target ? target[key] : () => { if (key === "save") saved.push(target.globalAlpha); if (key === "restore") target.globalAlpha = saved.pop(); if (key === "drawImage" || key === "roundRect") alphas.push(Number(target.globalAlpha)); }), set: (target, key: string, value) => Reflect.set(target, key, value) }) as unknown as CanvasRenderingContext2D;
  const draw = (props: readonly RoomLayoutProp[]) => { alphas.length = 0; drawMap2dSceneOverlay(ctx, { center: { x: 0, z: 0 }, pxPerM: 48, widthPx: 960, heightPx: 720, dpr: 1 }, props, layout, [], [], 0, { editing: false, editProps }); return [...alphas]; };
  return draw(layout.props).slice(draw([]).length);
}

test("nothing is drawn through the near wall, except faintly while decorating, so that one can take hold of it", () => {
  for (const quarters of [0, 2]) {
    assert.deepEqual(drawn(room("far", quarters)), [1]);
    assert.deepEqual(drawn(room("near", quarters)), []);
    assert.equal(drawn(room("near", quarters), true).length, 1);
    assert.equal(spritesOfMap(room("far", quarters), { x: 0, z: 0 }).length, 1);
    assert.deepEqual(spritesOfMap(room("near", quarters), { x: 0, z: 0 }), [], "and no picture is painted for it");
  }
  assert.ok(!wallThings(room("far", 1)).get("picture")!.inSight);
  // Without a wall the turn tells.
  assert.deepEqual([0, 2].map((quarters) => wallThings(room("none", quarters)).get("picture")!.inSight), [true, false]);
});
