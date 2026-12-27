import assert from "node:assert/strict";
import test from "node:test";
import { generateVillage, groundHeight, type RoomLayout } from "@gammyverse/shared";
import { buildingAt, findHouses, houseDoors } from "./houses";
import { ceilingFaces, ROOF, roofFaces, SIGN, signFace, type Face, type Vec } from "./roofShapes";
import { crossesWall, SightLines, sightWalls } from "./sightLines";

const { layout } = generateVillage({ teamCount: 5, peoplePerTeam: 8, teamNames: ["Design", "Sales", "Finance", "Support", "Research"], seed: 11 }), houses = findHouses(layout), doors = houseDoors(layout, houses);
const cross = (a: Vec, b: Vec, c: Vec): Vec => { const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], [vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; };

const buildingsOf = (list: typeof houses) => new Set(list.map((house) => house.building)).size;

test("every house of the village is roofed, with its wings and its bay as one building", () => {
  const teamFloors = layout.floors!.filter((floor) => /^team-\d+-floor\d*$/.test(floor.id)), team = (id: string) => id.match(/^team-\d+/)![0], found = new Map<string, Set<number>>();
  for (const floor of teamFloors) found.set(team(floor.id), (found.get(team(floor.id)) ?? new Set()).add(buildingAt(houses, floor)));
  assert.equal(found.size, 5);
  assert.ok(teamFloors.length > 5, "some houses have wings or a bay");
  for (const [id, numbers] of found) assert.ok(numbers.size === 1 && !numbers.has(-1), `${id}: ${[...numbers]}`);
  assert.equal(new Set([...found.values()].map((numbers) => [...numbers][0])).size, 5, "teams have a building each");
  const shared = houses.filter((house) => house.shared);
  assert.ok(shared.length > 0 && shared.some((house) => house.rooms > 1), "meeting rooms side by side share a roof");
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
  assert.equal(buildingsOf(findHouses(open)), buildingsOf(houses) - 1, "a floor with two walls is a terrace");
  assert.deepEqual(findHouses({ ...layout, walls: [] }), []);
});

test("each door leads out and names the place behind it", () => {
  assert.equal(doors.length, layout.doors.length);
  for (const name of ["Design", "Research", "Whale room", "Library"]) assert.ok(doors.some((door) => door.label === name), name);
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
    assert.ok(Math.min(...ys) >= house.topY && Math.max(...ys) > house.topY + (Math.min(house.width, house.depth) > 5 ? 1.5 : 0.5) && Math.max(...ys) < house.topY + 4.5);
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

for (const teamName of ["Customer experience HQ", "ฝ่ายบัญชีและการเงินกลาง"]) test(`paired entrances keep short bilingual meeting numbers beside ${teamName}`, async () => {
  const { layout } = generateVillage({ teamCount: 10, peoplePerTeam: 14, variant: "ten-teams-fourteen", seed: 7, teamNames: Array(10).fill(teamName) });
  const doors = houseDoors(layout, findHouses(layout));
  for (let i = 1; i <= 10; i += 1) for (const [suffix, role] of [["-door-front", "Team"], ["-table-door-s", "Meeting room"]] as const) {
    const saved = layout.doors.find(d => d.id === `team-${i}${suffix}`)!, wall = layout.walls.find(w => w.id === saved.wallId)!;
    const door = doors.find(d => d.x === wall.x + saved.offset && d.z === wall.z)!;
    assert(door, `${i}${suffix}`);
    assert.equal(door.labels?.en, role === "Team" ? `Team ${String(i).padStart(2, "0")} · ${teamName}` : `Meeting ${String(i).padStart(2, "0")}`);
    assert.equal(door.labels?.th, role === "Team" ? `ทีม ${String(i).padStart(2, "0")} · ${teamName}` : `ประชุม ${String(i).padStart(2, "0")}`);
  }
});
