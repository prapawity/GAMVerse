import assert from "node:assert/strict";
import test from "node:test";
import { duplicatePosition, propPlacementIssue, rowPositions, seatFacingRotation, seatUnreachable } from "./propPlacementRules.ts";
import { roomPropSeatAnchors, type RoomLayoutProp, type RoomLayoutZone } from "./roomLayout.ts";

const room: RoomLayoutZone = { id: "r", name: "R", kind: "meeting", x: 0, z: 0, width: 10, depth: 10, color: "#fff" };
const wall = { id: "r-wall-s", axis: "horizontal" as const, x: 0, z: 4.91, length: 10, thickness: 0.18, height: 2.5 };
const eastWall = { id: "r-wall-e", axis: "vertical" as const, x: 4.91, z: 0, length: 10, thickness: 0.18, height: 2.5 };
const door = { id: "d", wallId: "r-wall-s", offset: 0, width: 1.6 };
const crate = (id: string, x: number, z: number): RoomLayoutProp => ({ id, asset: "vx-crate-big-oak", x, z, width: 1, depth: 1, rotation: 0, collision: true });
const rug = (id: string, x: number, z: number): RoomLayoutProp => ({ id, asset: "vx-rug-round-plum", x, z, width: 2, depth: 2, rotation: 0, collision: false });
const layout = (props: RoomLayoutProp[]) => ({ props, walls: [wall, eastWall], doors: [door], zones: [room] });

test("P1: blockers may not overlap; rugs may", () => {
  assert.equal(propPlacementIssue(crate("b", 0.5, 0), layout([crate("a", 0, 0)])), "overlap");
  assert.equal(propPlacementIssue(crate("b", 1, 0), layout([crate("a", 0, 0)])), null, "touching is fine");
  assert.equal(propPlacementIssue(rug("r", 0, 0), layout([crate("a", 0, 0)])), null);
  assert.equal(propPlacementIssue(crate("b", 0, 0), layout([rug("r", 0, 0)])), null, "a crate can stand on a rug");
});

test("P2: a doorway keeps 1 m clear on each side", () => {
  assert.equal(propPlacementIssue(crate("b", 0, 4), layout([])), "door");
  assert.equal(propPlacementIssue(crate("b", 2, 4), layout([])), null);
});

test("P3: no prop across a wall or out of its room", () => {
  assert.equal(propPlacementIssue(crate("b", 3, 4.8), layout([])), "wall");
  assert.equal(propPlacementIssue(crate("b", 4.8, 0), layout([])), "wall");
  assert.equal(propPlacementIssue(rug("b", 4.8, 0), layout([])), "outside", "a rug may not come out on the other side of a wall");
  assert.equal(propPlacementIssue(crate("b", -4.8, 0), layout([])), null, "an open side is no wall: flowers may grow over the edge of a garden");
});

test("every room the furnished templates lay out passes the placement rules, so its props stay editable", async () => {
  const { createCampusOfficeDraft } = await import("./campusFurnishing.ts");
  const { layout } = createCampusOfficeDraft({ totalPeople: 60, peoplePerTeam: 6, teamCount: 10, seed: 3 }, "furnished");
  const refused = layout.props.filter((prop) => propPlacementIssue(prop, layout)).map((prop) => prop.id);
  assert.deepEqual(refused, []);
});

test("a duplicate lands on the nearest free grid step", () => {
  assert.deepEqual(duplicatePosition(crate("a", 0, 0), layout([crate("a", 0, 0), crate("b", 1, 0)])), { x: 0, z: 1 });
});

test("a row of copies steps one footprint at a time and stops before a wall", () => {
  const row = rowPositions(crate("a", 0, 0), layout([crate("a", 0, 0)]), 10, 1, 0);
  assert.deepEqual(row.map((p) => p.x), [1, 2, 3, 4], "x 4 is the last whole crate inside the 10 m room");
});

const chair = (id: string, x: number, z: number): RoomLayoutProp => ({ id, asset: "vx-chair-compact-wood-oak", x, z, width: 1, depth: 1, rotation: 0, collision: true });
const table: RoomLayoutProp = { id: "t", asset: "vx-dining-table-four-oak", x: 0, z: 0, width: 2, depth: 1, rotation: 0, collision: true };

test("a chair placed beside a table turns to face it", () => {
  assert.equal(seatFacingRotation(chair("c", 0, 1.2), [table]), 0, "south of the table: faces north (-z)");
  assert.equal(Math.abs(seatFacingRotation(chair("c", 0, -1.2), [table])!), Math.PI, "north of the table: half turn");
  assert.equal(seatFacingRotation(chair("c", 6, 6), [table]), null, "nothing near");
});

test("a seat boxed in on every side is flagged unreachable", () => {
  const seat = chair("s", 0, 0);
  const box = [crate("n", 0, -1), crate("s2", 0, 1), crate("w", -1, 0), crate("e", 1, 0)];
  assert.equal(seatUnreachable(seat, layout([seat, ...box])), true);
  assert.equal(seatUnreachable(seat, layout([seat, ...box.slice(1)])), false);
});

test("whoever sits down beside a table looks at the table", () => {
  for (const [dx, dz] of [[0, 1.2], [0, -1.2], [1.2, 0], [-1.2, 0]] as const) {
    const seat = chair("c", dx, dz), placed = { ...seat, rotation: seatFacingRotation(seat, [table])! }, { facingRad } = roomPropSeatAnchors(placed)[0]!;
    assert.ok(Math.sin(facingRad) * -dx + Math.cos(facingRad) * -dz > 1.1, `from ${dx}, ${dz}`);
  }
});

test("people lie with their head on the pillow", () => {
  const bed = (asset: string, width: number, depth: number) => roomPropSeatAnchors({ ...chair("bed", 0, 0), asset, width, depth })[0]!.facingRad;
  assert.equal(bed("gv-bed-single-teal", 1.5, 2.5), 0, "head to the north");
  assert.equal(bed("gv-bed-bunk-teal", 2.9, 1.4), Math.PI / 2, "head to the west, where the pillow of a long bed is");
});

test("nothing that blocks may be put on a person, and it is decided as for walking", async () => {
  const { campusWorldFromConfig, isPositionWalkable } = await import("./index.ts");
  const on = (prop: RoomLayoutProp, x: number, z: number) => propPlacementIssue(prop, { ...layout([]), people: [{ x, z }] });
  assert.equal(on(crate("b", 0, 0), 0.5, 0), "person");
  assert.equal(on(crate("b", 0, 0), 1.5, 0), null);
  assert.equal(on(rug("r", 0, 0), 0, 0), null, "people stand on rugs");
  assert.equal(on({ ...crate("lamp", 0, 0), elevation: 1 }, 0, 0), null, "a thing on a table is not in the way");
  const world = campusWorldFromConfig({ version: 1, layout: { version: 1, dimensions: { width: 40, depth: 40 }, props: [crate("b", 0, 0)], zones: [], walls: [], doors: [] } });
  for (let x = -1.5; x <= 1.5; x += 0.1) for (let z = -1.5; z <= 1.5; z += 0.1) assert.equal(on(crate("b", 0, 0), x, z) === "person", !isPositionWalkable({ x, z }, world), `${x}, ${z}`);
});
