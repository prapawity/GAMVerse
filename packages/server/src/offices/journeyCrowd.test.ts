import assert from "node:assert/strict";
import test from "node:test";
import { generateVillage, zoneAtWithExitMargin, type Position } from "@gammyverse/shared";
import { withWalkRoom } from "./walkRoomKit.js";

const distance = (a: Position, b: Position) => Math.hypot(a.x - b.x, a.z - b.z);
const LONGEST_S = 60;

test("99 people who go to one person on the square all arrive within hearing, each on a place of their own", async () => {
  const { layout } = generateVillage({ teamCount: 10, peoplePerTeam: 10, seed: 1 }), square = layout.spawnPoint!;
  const desks = layout.zones.filter(zone => zone.kind === "private"), guests = desks.slice(0, 99).map((_, index) => `guest${index}`);
  const people = Object.fromEntries([["host", square], ...guests.map((id, index) => [id, { x: square.x + (index % 11 - 5) * 1.5, z: square.z + 14 + Math.floor(index / 11) * 1.5 }])]);
  await withWalkRoom({ layout, people }, async kit => {
    await kit.tick(1); // Whoever begins inside furniture is freed first.
    for (const id of guests) await kit.say(id, "auto-move-to-player", { targetSessionId: "host" });
    for (let passedS = 0; passedS < LONGEST_S && guests.some(id => kit.internals.journeys.has(id)); passedS += 0.05) await kit.tick();
    const ends: Record<string, number> = {};
    for (const id of guests) { const last = kit.journey(id).at(-1), end = `${last?.status} ${last?.reason ?? ""}`.trim(); ends[end] = (ends[end] ?? 0) + 1; }
    assert.deepEqual(ends, { arrived: 99 });
    const host = kit.player("host"), farthestM = Math.max(...guests.map(id => distance(kit.player(id), host)));
    assert.ok(farthestM > 5.5, `${farthestM} m: this crowd is meant to be larger than the nearest ring`);
    assert.ok(farthestM <= kit.internals.world.proximityRadius - 1 + 0.05, `${farthestM} m is too far to hear`);
    assert.ok(guests.every(id => zoneAtWithExitMargin(kit.player(id), layout.zones) === null), "all of them outdoors like the host");
    for (const [index, id] of guests.entries()) for (const other of guests.slice(index + 1)) assert.ok(distance(kit.player(id), kit.player(other)) > 0.8, `${id} stands on ${other}`);
    assert.ok(kit.requests.length < 99 * 3, `${kit.requests.length} searches`);
  });
});

test("whoever finds no place left within hearing is told so", () => withWalkRoom({
  layout: { dimensions: { width: 60, depth: 60 } },
  people: { ann: { x: -25, z: 0 }, bob: { x: 0, z: 0 }, ...Object.fromEntries(Array.from({ length: 23 * 23 }, (_, index) => [`p${index}`, { x: (index % 23 - 11) * 0.95, z: (Math.floor(index / 23) - 11) * 0.95 }] as const).filter(([, at]) => distance(at, { x: 0, z: 0 }) > 0.5)) },
}, async kit => {
  await kit.say("ann", "auto-move-to-player", { targetSessionId: "bob" });
  await kit.walk("ann");
  assert.deepEqual([kit.journey("ann").at(-1)!.status, kit.journey("ann").at(-1)!.reason], ["unreachable", "no-space"]);
}));
