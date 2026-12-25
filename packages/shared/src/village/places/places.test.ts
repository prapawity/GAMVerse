import assert from "node:assert/strict";
import test from "node:test";
import { artModelDef } from "../../artLibrary/index.js";
import type { RoomLayoutProp } from "../../roomLayout.js";
import { ART_VOXELS_PER_M } from "../../voxelArt/artGrid.js";
import { MapPen } from "../mapPen.js";
import { RoomPen } from "../roomPen.js";
import { seededPick } from "../seededPick.js";
import { villageProblems } from "../villageRules.js";
import { PLACE_NEEDS } from "./index.js";

const ROOM_M = 9, WALL_M = 0.2, GARDEN_M = 2.4, DOOR_M = 2, WIDTH_STEP_M = 0.5;
const DESIGNS = PLACE_NEEDS.map(({ design }) => design);

/** One shared room alone on grass, with its garden and a lane in front of it. */
function roomAlone(design: (typeof DESIGNS)[number], look: number, width: number) {
  const map = new MapPen(), doorX = width / 2, room = new RoomPen(map, "room", { x: 0, z: 0, width, depth: ROOM_M }, seededPick(look + 1));
  room.build({ ...design.looks[look]!, doors: [{ side: "south", at: doorX, width: DOOR_M, kind: "opening" }] });
  room.zone("room", design.name.en, design.kind, design.colour);
  design.draw(room, { doorX, look });
  design.front?.(new RoomPen(map, "garden", { x: 0, z: ROOM_M / 2 + WALL_M + GARDEN_M / 2, width, depth: GARDEN_M }, seededPick(1)), doorX);
  const layout = map.layout({ width: Math.ceil(width) + 12, depth: 30 }, ["grass"], { x: 0, z: ROOM_M });
  return { layout, issues: map.issues, props: layout.props };
}
const eachLook = (check: (name: string, room: ReturnType<typeof roomAlone>, design: (typeof DESIGNS)[number], look: number) => void) => {
  for (const design of DESIGNS) design.looks.forEach((_, look) => { for (let width = design.minWidth; width <= design.maxWidth; width += WIDTH_STEP_M) check(`${design.id}, look ${look}, ${width.toFixed(1)} m`, roomAlone(design, look, width), design, look); });
};
const count = (props: readonly RoomLayoutProp[], asset: RegExp) => props.filter((prop) => asset.test(prop.asset)).length;

test("every look of every shared room works at every width", () => {
  const wrong: string[] = [];
  eachLook((name, { layout, issues }) => { for (const problem of [...issues, ...villageProblems(layout)]) wrong.push(`${name}: ${problem}`); });
  assert.deepEqual(wrong, []);
});

test("nobody sits hidden behind a tall thing", () => {
  // The 2D map looks from the south: a thing hides 0.75 m of ground behind it for each metre of its height. A sitter is 1.2 m high.
  const TALL_M = 1, HIDES_M_PER_M = 0.75, SITTER_M = 1.2 * HIDES_M_PER_M, MOST_HIDDEN = 0.4, wrong = new Set<string>(), metres = (cubes: number) => cubes / ART_VOXELS_PER_M;
  eachLook((name, { props }) => {
    const standing = props.filter((prop) => !prop.elevation).map((prop) => { const def = artModelDef(prop.asset)!, turned = Math.round(prop.rotation / (Math.PI / 2)) % 2 !== 0; return { ...prop, def, width: metres(def.size[turned ? 2 : 0]), depth: metres(def.size[turned ? 0 : 2]), height: metres(def.size[1]) }; });
    // People sit at tables and desks, and one chair behind another is a row: those belong together.
    const tall = standing.filter(({ def, height }) => height > TALL_M && def.seat === undefined && def.top === undefined && def.wall === undefined && !/-desk-|-table(-|$)/.test(def.asset));
    for (const seat of standing) if (seat.def.seat !== undefined) for (const thing of tall) {
      const hidden = seat.z - Math.max(seat.z - SITTER_M, thing.z - thing.depth / 2 - thing.height * HIDES_M_PER_M), beside = Math.abs(thing.x - seat.x);
      if (thing.z > seat.z && hidden > SITTER_M * MOST_HIDDEN && beside < Math.max(thing.width, seat.width) / 2) wrong.add(`${name}: ${thing.def.asset} hides ${seat.def.asset}`);
    }
  });
  assert.deepEqual([...wrong], []);
});

test("a picture beside each door tells what the room is for, and the mat below it is plain", () => {
  const PICTURES: Readonly<Record<string, string>> = { cafe: "cup", library: "book", restroom: "toilet", music: "note", "meeting-small": "table", "meeting-large": "table", post: "letter", "talk-room": "talk", lounge: "sofa", games: "dice", hall: "stage" };
  eachLook((name, { props }, { id }) => {
    assert.equal(count(props, new RegExp(`^gv-door-sign-${PICTURES[id]}-`)), 1, name);
    assert.equal(count(props, /^gv-doormat-plain-/), 1, name);
    assert.equal(count(props, /^gv-doormat-(?!plain)/), 0, `${name}: a word or a paw on the mat says nothing about the room`);
  });
});

test("a restroom has toilets behind doors with a figure, and a mirror above each basin", () => {
  eachLook((name, { props }, { id }) => {
    const toilets = count(props, /^gv-toilet-(?!door)/), basins = props.filter(({ asset }) => asset.startsWith("gv-wash-basin-")), mirrors = props.filter(({ asset }) => asset.startsWith("gv-mirror-"));
    if (id !== "restroom") return assert.equal(toilets + basins.length, 0, name);
    assert.ok(toilets >= 3 && basins.length >= 2, `${name}: ${toilets} toilets, ${basins.length} basins`);
    assert.equal(count(props, /^gv-toilet-door-(man|woman|wheelchair)-/), toilets, name);
    for (const { x } of basins) assert.ok(mirrors.some((mirror) => Math.abs(mirror.x - x) < 0.2), `${name}: a basin without a mirror`);
    assert.equal(count(props, /^gv-sign-restroom-/), 1, name);
  });
});

test("only the lounge has an open fire and a sleeping dog, so that no talk room looks like it", () => {
  eachLook((name, { props }, { id }) => { if (id === "talk-room") assert.equal(count(props, /fireplace|^gv-dog-/), 0, name); });
});

test("a second hall, game room and music room do not repeat the first", () => {
  const MOST_SHARED = 0.5;
  for (const id of ["hall", "games", "music"]) {
    const design = DESIGNS.find((option) => option.id === id)!, [first, second] = [0, 1].map((look) => new Set(roomAlone({ ...design, front: undefined } as typeof design, look, design.maxWidth).props.map(({ asset }) => asset)));
    const same = [...first!].filter((asset) => second!.has(asset)).length;
    assert.ok(same / Math.min(first!.size, second!.size) < MOST_SHARED, `${id}: ${same} of ${first!.size} and ${second!.size} things are the same`);
  }
});
