import assert from "node:assert/strict";
import test from "node:test";
import { CAMPUS_WORLD, campusWorldFromConfig, groundHeight, isPositionWalkable, makeBlockerGrid, type Position, type RoomLayout, type RoomLayoutFloor, type RoomLayoutZone, type WorldConfig } from "@gammyverse/shared";
import { findAccessibleSpawn, restrictedZoneWorld } from "./privateMovement.js";

const PRIVATE_ZONE: RoomLayoutZone = { id: "private", name: "Private", kind: "private", x: 0, z: 0, width: 4, depth: 4, color: "#ffffff" };
const BASE_WORLD: WorldConfig = { ...CAMPUS_WORLD, width: 20, depth: 20, walls: [], obstacles: [], collisionGrid: undefined, spawnPoints: [{ x: 0, z: 0 }, { x: 6, z: 0 }] };

test("restricted worlds retain static collision cache and layer denied zones without copying its grid", () => {
  const cached = campusWorldFromConfig({ version: 1, layout: {
    version: 1, props: [], zones: [], walls: [], doors: [],
    dimensions: { width: BASE_WORLD.width, depth: BASE_WORLD.depth },
  } });
  assert.ok(cached.collisionGrid);
  assert.equal(isPositionWalkable({ x: 0, z: 0 }, cached), true);
  const world = restrictedZoneWorld(cached, [PRIVATE_ZONE]);
  assert.equal(world.collisionGrid, cached.collisionGrid);
  assert.equal(world.collisionGrid?.cellSize, cached.collisionGrid.cellSize);
  assert.deepEqual(world.accessOverlay, [PRIVATE_ZONE]);
  assert.equal(isPositionWalkable({ x: 0, z: 0 }, world), false);
  assert.equal(isPositionWalkable({ x: 6, z: 0 }, world), true);
  assert.equal(world.walls, cached.walls);
  assert.equal(BASE_WORLD.obstacles.length, 0);
});
test("spawn selection skips denied and occupied points and keeps a walkable public candidate", () => {
  const world = restrictedZoneWorld(BASE_WORLD, [PRIVATE_ZONE]);
  const spawn = findAccessibleSpawn([{ x: 6, z: 0 }], world);
  assert.ok(spawn);
  assert.ok(isPositionWalkable(spawn, world));
  assert.ok(Math.hypot(spawn.x - 6, spawn.z) >= 0.9);
});
test("no accessible spawn returns null rather than an unsafe configured spawn", () => {
  const world = restrictedZoneWorld(BASE_WORLD, [{ ...PRIVATE_ZONE, width: BASE_WORLD.width, depth: BASE_WORLD.depth }]);
  assert.equal(findAccessibleSpawn([], world), null);
});


const park = (floors: RoomLayoutFloor[], more: Partial<RoomLayout> = {}): RoomLayout => ({ version: 1, dimensions: { width: 60, depth: 60 }, ground: { look: "grass" }, props: [], zones: [], walls: [], doors: [], floors, ...more });
const terrace = (id: string, x: number, z: number, sizeM = 3, rise = 1): RoomLayoutFloor => ({ id, x, z, width: sizeM, depth: sizeM, look: "slabs", rise });

test("nobody arrives on a closed terrace or an island beside the spawn point, however many people are there already", () => {
  const spawnPoint = { x: 10, z: 10 }, lake: RoomLayoutFloor = { id: "lake", x: 14, z: 10, width: 6, depth: 6, look: "water" };
  for (const [name, layout, isClosed] of [
    ["terrace beside the default places", park([terrace("t", -3, 0)]), (x: number, z: number) => Math.abs(x + 3) < 1.5 && Math.abs(z) < 1.5],
    ["terrace beside the spawn point", park([terrace("t", 12, 10)], { spawnPoint }), (x: number, z: number) => Math.abs(x - 12) < 1.5 && Math.abs(z - 10) < 1.5],
    ["island beside the spawn point", park([lake, { ...lake, id: "island", width: 3, depth: 3, look: "grass" }], { spawnPoint }), (x: number, z: number) => Math.abs(x - 14) < 1.5 && Math.abs(z - 10) < 1.5],
  ] as const) {
    const world = campusWorldFromConfig({ version: 1, layout }), here: Position[] = [];
    assert.ok(world.spawnPoints.some(({ x, z }) => isClosed(x, z) && isPositionWalkable({ x, z }, world)), `${name}: one could stand there`);
    for (let i = 0; i < 30; i += 1) here.push(findAccessibleSpawn(here, world)!);
    assert.deepEqual(here.filter(({ x, z }) => isClosed(x, z)), [], name);
  }
});

test("a person comes back to where they were, unless a hill without steps has grown there", () => {
  const before = campusWorldFromConfig({ version: 1, layout: park([]) }), layout = park([terrace("hill", 12, 12, 6)]), after = campusWorldFromConfig({ version: 1, layout }), place = { x: 12, z: 12 };
  assert.deepEqual(findAccessibleSpawn([], before, place), place);
  assert.notDeepEqual(findAccessibleSpawn([place], before, place), place, "somebody else stands there");
  const { x, z } = findAccessibleSpawn([], after, place)!;
  assert.equal(groundHeight(layout)(x, z), 0);
});

test("a map of nothing but closed ground still gives a place, after a bounded search", () => {
  const terraces = Array.from({ length: 100 }, (_, i) => terrace(`t${i}`, (i % 10) * 10 - 45, Math.floor(i / 10) * 10 - 45, 10, 1 + (i + Math.floor(i / 10)) % 2));
  const { collisionGrid, ...world } = campusWorldFromConfig({ version: 1, layout: park(terraces, { dimensions: { width: 100, depth: 100 } }) });
  let looks = 0;
  const place = findAccessibleSpawn([], { ...world, get collisionGrid() { looks += 1; return collisionGrid; } } as WorldConfig);
  assert.ok(place && isPositionWalkable(place, { ...world, collisionGrid }));
  assert.ok(looks < 60_000, `${looks} places looked at`);
});

test("no denied zones preserve the original world identity and collision grid", () => {
  const cached = campusWorldFromConfig({ version: 1, layout: {
    version: 1, props: [], zones: [], walls: [], doors: [],
    dimensions: { width: BASE_WORLD.width, depth: BASE_WORLD.depth },
  } });
  assert.ok(cached.collisionGrid);
  const restricted = restrictedZoneWorld(cached, []);
  assert.equal(restricted, cached);
  assert.equal(restricted.collisionGrid, cached.collisionGrid);
});

test("restrictions preserve grid-only blockers, array geometry and the original grid cell size", () => {
  const gridOnly = { x: -6, z: 0, width: 1, depth: 1 };
  const wall = { x: 6, z: 0, width: 1, depth: 1 };
  const obstacle = { x: 0, z: 6, width: 1, depth: 1 };
  const cellSizeM = 4;
  const source: WorldConfig = { ...BASE_WORLD, walls: [wall], obstacles: [obstacle], collisionGrid: makeBlockerGrid([gridOnly, wall, obstacle], cellSizeM) };
  assert.equal(isPositionWalkable(gridOnly, source), false);
  const restricted = restrictedZoneWorld(source, [PRIVATE_ZONE]);
  for (const blocker of [gridOnly, wall, obstacle, PRIVATE_ZONE]) {
    assert.equal(isPositionWalkable(blocker, restricted), false);
  }
  assert.equal(isPositionWalkable({ x: 6, z: 6 }, restricted), true);
  assert.equal(restricted.collisionGrid?.cellSize, cellSizeM);
  assert.equal(source.collisionGrid?.cells.get("-2,0")?.includes(gridOnly), true);
  assert.equal(restricted.collisionGrid?.cells, source.collisionGrid?.cells);
  assert.equal(restricted.collisionGrid?.cells.get("-2,0"), source.collisionGrid?.cells.get("-2,0"));
  assert.equal(source.obstacles.length, 1);
});
