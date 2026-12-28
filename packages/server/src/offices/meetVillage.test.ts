import assert from "node:assert/strict";
import test, { mock } from "node:test";
import { campusWorldFromConfig, generateVillage, isPositionWalkable, zoneAtWithExitMargin, type MeetNotice, type MeetOfferKind, type MeetOfferSnapshot, type Position, type RoomLayoutZone } from "@gammyverse/shared";
import { withWalkRoom, type WalkRoom } from "./walkRoomKit.js";

/** "Ask to come" and "Meet" in the village that Create office makes: from the press to where both people stand. */
const { layout } = generateVillage({ teamCount: 10, peoplePerTeam: 10, seed: 1 });
layout.zones.filter(zone => zone.kind === "private").slice(0, 3).forEach((zone, index) => { zone.ownerUsername = ["ann", "bob", "cid"][index]; });
const world = campusWorldFromConfig({ version: 1, layout });
const roomAt = (at: Position) => zoneAtWithExitMargin(at, layout.zones)?.id ?? null;
const distance = (a: Position, b: Position) => Math.hypot(a.x - b.x, a.z - b.z);
/** The free place nearest to the middle of a room. */
function freeIn(zone: RoomLayoutZone): Position {
  const places: Position[] = [];
  for (let x = zone.x - zone.width / 2 + 0.5; x <= zone.x + zone.width / 2 - 0.5; x += 0.25) for (let z = zone.z - zone.depth / 2 + 0.5; z <= zone.z + zone.depth / 2 - 0.5; z += 0.25) if (isPositionWalkable({ x, z }, world)) places.push({ x, z });
  return places.sort((a, b) => distance(a, zone) - distance(b, zone))[0]!;
}
/** The middle of each door on the edge of a room. */
const doorsOf = (room: RoomLayoutZone) => layout.doors.flatMap(door => {
  const wall = layout.walls.find(item => item.id === door.wallId)!, at = wall.axis === "horizontal" ? { x: wall.x + door.offset, z: wall.z } : { x: wall.x, z: wall.z + door.offset };
  return Math.abs(at.x - room.x) <= room.width / 2 + 0.3 && Math.abs(at.z - room.z) <= room.depth / 2 + 0.3 ? [at] : [];
});
const desks = layout.zones.filter(zone => zone.kind === "private"), meetingRooms = layout.zones.filter(zone => zone.kind === "meeting");
const deskOf = (name: string) => freeIn(desks.find(zone => zone.ownerUsername === name)!);
/** Free ground on the square, where also the called person finds room on the left. */
const outdoors: Position = [0, 1, 2, 3, 4, 5, 6].map(south => ({ x: layout.spawnPoint!.x + 4, z: layout.spawnPoint!.z - south })).find(at => isPositionWalkable(at, world) && isPositionWalkable({ x: at.x - 8, z: at.z }, world))!;
const place = (kit: WalkRoom, id: string, at: Position) => { Object.assign(kit.player(id), { x: at.x, z: at.z }); };

let request = 0;
const offers = (kit: WalkRoom, id: string) => (kit.sent(id, "meet-offers").at(-1) as MeetOfferSnapshot | undefined)?.offers ?? [];
const notices = (kit: WalkRoom, id: string) => kit.sent(id, "meet-notice").map(item => (item as MeetNotice).kind);
async function ask(kit: WalkRoom, kind: MeetOfferKind, from = "ann", to = "bob") { await kit.say(from, "meet-create", { requestId: `create-${++request}`, kind, targetSessionId: to }); return offers(kit, to).find(offer => offer.state === "pending"); }
async function accept(kit: WalkRoom, id = "bob") {
  const offer = offers(kit, id).find(item => item.state === "pending" && item.to.sessionId === id)!;
  await kit.say(id, "meet-action", { requestId: `accept-${++request}`, offerId: offer.id, expectedRevision: offer.revision, action: "accept" });
}
const people = { ann: deskOf("ann"), bob: deskOf("bob") };

test("when the database does not answer, nobody is called and nobody is said to be no member", () => withWalkRoom({ layout, people }, async kit => {
  (kit.internals.conversationActions.authorize as unknown as { mock: { restore(): void } }).mock.restore();
  mock.method(console, "error", () => {});
  Object.assign(kit.internals.conversationActions, { queries: { account: async () => { throw new Error("timeout exceeded when trying to connect"); } } });
  for (const id of ["ann", "bob"]) kit.internals.sessionSecurity.activate(id, id, "a".repeat(64));
  assert.equal(await ask(kit, "join-me"), undefined);
  assert.equal((kit.sent("ann", "meet-error").at(-1) as { error: string }).error, "This did not work. Please try again.");
}));

test("ask to come brings the called person beside the caller, from and to a desk, a meeting room and outdoors", () => withWalkRoom({ layout, people }, async kit => {
  const spots = { desk: people.ann, "meeting room": freeIn(meetingRooms[3]!), outdoors }, starts = { desk: people.bob, "meeting room": freeIn(meetingRooms[9]!), outdoors: { x: outdoors.x - 8, z: outdoors.z } };
  for (const [from, callerAt] of Object.entries(spots)) for (const [to, calledAt] of Object.entries(starts)) {
    const where = `${from} calls ${to}`;
    place(kit, "ann", callerAt); place(kit, "bob", calledAt); await kit.tick(1.1);
    assert.ok(await ask(kit, "join-me"), `${where}: ${JSON.stringify(kit.sent("ann", "meet-error").at(-1))}`);
    await accept(kit); await kit.walk("bob");
    assert.deepEqual([kit.player("ann").x, kit.player("ann").z], [callerAt.x, callerAt.z], `${where}: the caller stays`);
    const apartM = distance(kit.player("ann"), kit.player("bob"));
    assert.ok(apartM >= 0.85 && apartM <= 3, `${where}: ${apartM} m apart`);
    assert.equal(roomAt(kit.player("bob")), roomAt(callerAt), `${where}: both hear each other`);
    assert.deepEqual(notices(kit, "ann").slice(-2), ["coming", "here"], where);
    assert.equal(kit.player("bob").vehicleId, "");
  }
}));

test("ask to come works in every meeting room of the village", () => withWalkRoom({ layout, people }, async kit => {
  for (const room of meetingRooms) {
    place(kit, "ann", freeIn(room)); place(kit, "bob", people.bob); await kit.tick(1.1);
    assert.ok(await ask(kit, "join-me"), room.name);
    await accept(kit); await kit.walk("bob");
    assert.equal(roomAt(kit.player("bob")), room.id, `${room.id}: ${JSON.stringify(kit.journey("bob").at(-1))}`);
    assert.equal(kit.journey("bob").at(-1)!.status, "arrived", room.id);
  }
}));

test("the test knows the doors of the meeting rooms; only the tables in the team houses have none of their own", () => {
  assert.deepEqual(meetingRooms.filter(room => !doorsOf(room).length).map(room => room.id).filter(id => !/^team-\d+-table$/.test(id)), []);
});

test("meet brings both into one free meeting room, whichever of the rooms is the free one", () => withWalkRoom({ layout, people }, async kit => {
  // Everybody else sits in all rooms but one, so each room has its turn.
  for (const [index, room] of meetingRooms.entries()) if (index) kit.enter(`guest-${index}`, freeIn(room));
  for (const [index, room] of meetingRooms.entries()) {
    if (index) place(kit, `guest-${index}`, freeIn(meetingRooms[index - 1]!));
    place(kit, "ann", people.ann); place(kit, "bob", index % 2 ? people.bob : outdoors); await kit.tick(1.1);
    assert.ok(await ask(kit, "meet"), `${room.id}: ${JSON.stringify(kit.sent("ann", "meet-error").at(-1))}`);
    await accept(kit); await kit.walk("ann"); await kit.walk("bob");
    assert.deepEqual([roomAt(kit.player("ann")), roomAt(kit.player("bob"))], [room.id, room.id], `${room.id}: ${JSON.stringify(kit.sent("bob", "meet-error").at(-1))}`);
    const apartM = distance(kit.player("ann"), kit.player("bob"));
    assert.ok(apartM >= 0.85, `${room.id}: ${apartM} m apart`);
    for (const id of ["ann", "bob"]) for (const door of doorsOf(room)) assert.ok(distance(kit.player(id), door) >= 1.5, `${room.id}: ${id} stands in the doorway`);
    assert.ok(kit.internals.zoneAccess.locks.has(room.id), "the two have the room to themselves");
  }
}));

test("a locked room lets nobody in, and both hear what they can do instead", () => withWalkRoom({ layout, people: { ...people, cid: outdoors } }, async kit => {
  await kit.tick(0.2);
  kit.lock(roomAt(people.ann)!, "ann");
  assert.equal(await ask(kit, "join-me"), undefined);
  assert.match(JSON.stringify(kit.sent("ann", "meet-error").at(-1)), /Your room is locked, so Bob cannot come in\. Unlock it, or meet in a free room\./);
  await kit.tick(1.1);
  assert.ok(await ask(kit, "meet"), "a free room still works");
  await accept(kit); await kit.walk("ann"); await kit.walk("bob");
  assert.equal(roomAt(kit.player("ann")), roomAt(kit.player("bob")));
}));

test("only members move: nobody walks when the membership of one of them ended", () => withWalkRoom({ layout, people }, async kit => {
  await ask(kit, "join-me");
  kit.members.are = false;
  await accept(kit); await kit.tick(1);
  assert.deepEqual([kit.player("bob").x, kit.player("bob").z], [people.bob.x, people.bob.z]);
  assert.match(JSON.stringify(kit.sent("bob", "meet-error").at(-1)), /Only members of this office/);
}));

test("whoever is called can stop on the way, and the caller hears it", () => withWalkRoom({ layout, people: { ...people, bob: freeIn(meetingRooms.at(-1)!) } }, async kit => {
  await ask(kit, "join-me"); await accept(kit); await kit.tick(0.5);
  await kit.say("bob", "auto-move-cancel");
  const at = { x: kit.player("bob").x, z: kit.player("bob").z };
  await kit.tick(1);
  assert.ok(distance(at, kit.player("bob")) < 0.05);
  assert.deepEqual(notices(kit, "ann"), ["coming", "stopped"]);
}));
