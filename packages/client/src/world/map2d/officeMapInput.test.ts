import assert from "node:assert/strict";
import test from "node:test";
import { roomPropDefinition, type RoomLayout, type RoomLayoutProp } from "@gammyverse/shared";
import type { WorldView } from "../controls/useWorldView";
import { placementGrid } from "../props/snapPlacement";
import { mapPlacement, officeMapInput } from "./officeMapInput";

const crate: RoomLayoutProp = { id: "crate", asset: "vx-crate-big-oak", width: 1, depth: 1, x: 1, z: 0, collision: true, rotation: 0 };
const layout: RoomLayout = { version: 1, dimensions: { width: 100, depth: 90 }, props: [crate], walls: [], doors: [], zones: [] };
const point = { x: -1.2, z: 3.45 };

test("the 2D map snaps on the same grid as 3D and translates back from the north-west origin", () => {
  const definition = roomPropDefinition(crate.asset)!;
  const inScene = placementGrid(layout, layout.dimensions!)({ x: point.x + 50, z: point.z + 45 }, definition)!;
  assert.deepEqual(mapPlacement(layout, crate.asset, point), { x: inScene.x - 50, z: inScene.z - 45, elevation: 0 });
});

test("the cold map keeps auto travel separate from placing, moving and box-selecting props", () => {
  const calls: string[] = [];
  const props = {
    roomLayout: layout,
    buildMode: false,
    mapEditMode: false,
    selectedMapItemIds: [crate.id],
    selectedAsset: crate.asset,
    onPlaceProp: () => calls.push("place"),
    onPlacementComplete: () => calls.push("done"),
    onSelectMapItem: () => calls.push("pick"),
    onSelectMapItems: () => calls.push("box"),
    onMoveProp: () => calls.push("move"),
    onAutoMove: () => calls.push("walk"),
  };
  const input = officeMapInput({ current: { current: props } } as unknown as WorldView, () => {});
  const click = () => input.editClick!(point, null, false, { x: 0, y: 0 });
  input.walk(point);
  click();
  props.buildMode = true;
  input.walk(point);
  click();
  input.editMove!(crate.id, point, { x: 1, y: 2 });
  input.editSelectBox!([crate.id]);
  props.mapEditMode = true;
  input.walk(point);
  click();
  assert.deepEqual(calls, ["walk", "place", "done", "move", "box"]);
});
