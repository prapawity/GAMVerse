import assert from "node:assert/strict";
import test from "node:test";
import { generateVillage, groundHeight, type RoomLayout } from "@gammyverse/shared";
import { findHouses, houseDoors } from "./houses";
import { ceilingFaces, ROOF, roofFaces, SIGN, signFace, type Face, type Vec } from "./roofShapes";
import { crossesWall, SightLines, sightWalls } from "./sightLines";

const { layout } = generateVillage({ teamCount: 5, peoplePerTeam: 8, teamNames: ["Design", "Sales", "Finance", "Support", "Research"], seed: 11 }), houses = findHouses(layout), doors = houseDoors(layout, houses);
const cross = (a: Vec, b: Vec, c: Vec): Vec => { const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], [vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; };

test("every house of the village gets one roof: teams each their own, meeting rooms side by side share one", () => {
  assert.equal(houses.filter((house) => !house.shared).length, 5);
  const shared = houses.filter((house) => house.shared), rooms = layout.zones.filter((zone) => zone.id.startsWith("meeting-small")).length;
  assert.equal(shared.reduce((sum, house) => sum + house.rooms, 0), rooms);
  assert.ok(shared.length < rooms);
});

test("roofs stand on the walls, also on the hill", () => {
  const heightAt = groundHeight(layout), levels = new Set(houses.map((house) => house.baseY.toFixed(1)));
  assert.ok(levels.size > 1, "this village has terraces");
  for (const house of houses) assert.ok(Math.abs(house.topY - heightAt(house.x, house.z) - 2.6) < 0.1);
});

test("ponds, lawns, rugs and open places get no roof", () => {
  const indoor = houses.reduce((sum, house) => sum + house.width * house.depth, 0);
  assert.ok(indoor < 0.4 * layout.dimensions!.width * layout.dimensions!.depth);
  const open: RoomLayout = { ...layout, walls: layout.walls.filter((wall) => !/^team-1-wall-(n|e)/.test(wall.id)) };
  assert.equal(findHouses(open).length, houses.length - 1, "a floor with two walls is a terrace");
  assert.deepEqual(findHouses({ ...layout, walls: [] }), []);
});

test("each door leads out and names the place behind it", () => {
  assert.equal(doors.length, layout.doors.length);
  for (const name of ["Design", "Research", "Meeting room 1", "Meeting room 6"]) assert.ok(doors.some((door) => door.label === name), name);
  for (const door of doors) {
    const [x, z] = [door.x + door.out[0], door.z + door.out[1]];
    assert.ok(!houses.some((house) => Math.abs(x - house.x) < house.width / 2 && Math.abs(z - house.z) < house.depth / 2), `${door.label} opens to the outside`);
  }
});

const facesOf = (index: number) => { const { tiles, edge } = roofFaces(houses[index]!), { boards, beams } = ceilingFaces(houses[index]!); return { tiles, edge, boards, beams, all: [...tiles, ...edge, ...boards, ...beams] }; };

test("every face shows its painted side", () => {
  for (const [name, faces] of [...houses.map((_, i) => [`house ${i}`, facesOf(i).all] as const), ["signs", doors.map((door) => signFace(door, 2))] as const]) for (const face of faces as Face[]) {
    const normal = cross(face.corners[0], face.corners[1], face.corners[2]), dot = normal[0] * face.normal[0] + normal[1] * face.normal[1] + normal[2] * face.normal[2];
    assert.ok(dot > 0, `${name} ${face.normal}`);
  }
});

test("a roof covers the walls with eaves, rises to a ridge and stays cheap; the ceiling hides it from inside", () => {
  houses.forEach((house, i) => {
    const { tiles, all, boards } = facesOf(i), xs = tiles.flatMap((face) => face.corners.map((corner) => corner[0])), ys = tiles.flatMap((face) => face.corners.map((corner) => corner[1]));
    assert.ok(Math.abs(Math.max(...xs) - (house.x + house.width / 2 + ROOF.overhangM)) < 1e-6);
    assert.ok(Math.min(...ys) >= house.topY && Math.max(...ys) > house.topY + 1.5 && Math.max(...ys) < house.topY + 4.5);
    assert.ok(all.length < 260, `${all.length} faces`);
    assert.ok(boards[0]!.normal[1] === -1 && boards[0]!.corners[0][1] <= house.topY && boards[0]!.corners[0][1] > house.topY - 0.1);
  });
});

test("signs hang under the eaves in front of the door", () => {
  for (const door of doors) { const { corners } = signFace(door, 9); assert.ok(Math.max(...corners.map((corner) => corner[1])) <= door.topY); assert.ok(Math.hypot(corners[0][0] - corners[1][0], corners[0][2] - corners[1][2]) <= SIGN.maxWidthM + 1e-9); }
});

test("a name is hidden by walls but not by a doorway", () => {
  const walls = sightWalls(layout), room = layout.zones.find((zone) => zone.id === "meeting-small-1")!, door = doors.find((candidate) => candidate.label === room.name)!;
  const inside = { x: door.x, z: door.z - door.out[1] * 2 }, infront = { x: door.x, z: door.z + door.out[1] * 3 };
  assert.equal(crossesWall(infront, inside, walls), false, "through the open door");
  assert.equal(crossesWall({ x: door.x + 4, z: infront.z }, { x: door.x + 3, z: inside.z }, walls), true, "through the wall beside it");
  const sight = new SightLines(layout), eye = { x: door.x + 4, z: infront.z };
  assert.equal(sight.hidden("a", eye, { x: door.x + 3, z: inside.z }, 0), true);
  assert.equal(sight.hidden("a", eye, eye, 50), true, "asked again only after a moment");
  assert.equal(sight.hidden("a", eye, eye, 1000), false);
});
