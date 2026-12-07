import assert from "node:assert/strict";
import test from "node:test";
import { PROP_SETS, rotatedPropSetItems } from "./propSets.ts";
import { roomPropDefinition } from "./roomLayout.ts";
import { propPlacementIssue } from "./propPlacementRules.ts";
import type { RoomLayoutProp } from "./roomLayout.ts";

test("every ready-made set uses catalog props and fits in an open room without breaking the placement rules", () => {
  const room = { id: "r", name: "R", kind: "meeting" as const, x: 0, z: 0, width: 12, depth: 12, color: "#fff" };
  for (const set of PROP_SETS) {
    const props: RoomLayoutProp[] = set.items.filter((item) => !item.onSurface).map((item, i) => {
      const definition = roomPropDefinition(item.asset);
      assert.ok(definition, `${set.id}: ${item.asset} is in the catalog`);
      return { id: `${set.id}-${i}`, asset: item.asset, x: item.dx, z: item.dz, rotation: item.rotation ?? 0, width: definition.width, depth: definition.depth, collision: definition.collision };
    });
    for (const prop of props) assert.equal(propPlacementIssue(prop, { props, walls: [], doors: [], zones: [room] }), null, `${set.id}: ${prop.asset}`);
  }
});

test("a set turned a quarter keeps its chairs facing the table", () => {
  const meeting = PROP_SETS.find((set) => set.id === "meeting-6")!;
  const turned = rotatedPropSetItems(meeting, 1);
  const eastRow = turned.filter((item) => item.asset === "vx-chair-compact-fabric-navy" && item.rotation === Math.PI / 2);
  assert.equal(eastRow.length, 3);
  assert.ok(eastRow.every((item) => item.dx === 1.5), "the south row now sits east of the table, facing west (-x) toward it");
  assert.equal(turned.find((item) => item.asset === "vx-meeting-table-eight-oak")!.rotation, Math.PI / 2, "the table turns too");
});
