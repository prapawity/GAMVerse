import assert from "node:assert/strict";
import test from "node:test";
import { buildMapPropsPatch, readRoomLayout, ROOM_PROP_CATALOG, type OfficeDesk, type RoomLayout } from "@gammyverse/shared";
import { afterFurnitureSave, afterMapSave, applyDeskOwners, createLeadingTrailingScheduler, missedMapChange, readOfficeMapMessage, resolvePropsPatch, sameRoomLayout, takeDeskOwners } from "./officeMapUpdates.js";

const layout = (x = 0): RoomLayout => ({ version: 1, props: [{ id: "p", asset: "a", x, z: 0, width: 1, depth: 1, rotation: 0, collision: false }] as never, zones: [], walls: [], doors: [] });

function fakeTimers() {
  const queue: Array<{ id: number; callback: () => void }> = [];
  let next = 1;
  return {
    timers: { set: (callback: () => void) => { const id = next++; queue.push({ id, callback }); return id; }, clear: (handle: unknown) => { const index = queue.findIndex(entry => entry.id === handle); if (index >= 0) queue.splice(index, 1); } },
    fire() { queue.shift()?.callback(); },
    get waiting() { return queue.length; },
  };
}

test("identical layouts keep the old object so the scene is not rebuilt", () => {
  assert.equal(sameRoomLayout(layout(), layout()), true);
  assert.equal(sameRoomLayout(layout(0), layout(1)), false);
  assert.equal(sameRoomLayout(null, layout()), false);
  assert.equal(sameRoomLayout(null, null), true);
});

test("a single update applies immediately with no added delay", () => {
  const clock = fakeTimers(); const applied: number[] = [];
  const scheduler = createLeadingTrailingScheduler<number>(value => applied.push(value), 300, clock.timers);
  scheduler.push(1);
  assert.deepEqual(applied, [1]);
  clock.fire();
  scheduler.push(2);
  assert.deepEqual(applied, [1, 2], "an idle window starts again immediately");
});

test("a burst collapses to the first and the latest update", () => {
  const clock = fakeTimers(); const applied: number[] = [];
  const scheduler = createLeadingTrailingScheduler<number>(value => applied.push(value), 300, clock.timers);
  for (const value of [1, 2, 3, 4, 5]) scheduler.push(value);
  assert.deepEqual(applied, [1]);
  clock.fire();
  assert.deepEqual(applied, [1, 5], "100 saves inside one window cost two rebuilds, not 100");
  clock.fire();
  assert.equal(clock.waiting, 0, "no timer is left running when the burst ends");
});

test("cancel drops pending updates and stops the timer", () => {
  const clock = fakeTimers(); const applied: number[] = [];
  const scheduler = createLeadingTrailingScheduler<number>(value => applied.push(value), 300, clock.timers);
  scheduler.push(1); scheduler.push(2);
  scheduler.cancel();
  assert.equal(clock.waiting, 0);
  assert.deepEqual(applied, [1]);
  scheduler.push(3);
  assert.deepEqual(applied, [1, 3]);
});

const mapOf = (...ids: string[]) => ({ version: 1, layout: { props: ids.map((id) => ({ id, asset: "vx-chair-compact-wood-oak", x: 0, z: 0, rotation: 0 })), zones: [], walls: [] } });

test("props patches apply in revision order even though the map configVersion never changes", () => {
  // Regression: saved props did not appear until a refresh because patches with an unchanged configVersion were dropped.
  const base = { config: mapOf("a"), configVersion: 7, revision: 1 };
  const patch1 = buildMapPropsPatch(mapOf("a"), mapOf("a", "b"), 1, 2, 7);
  const patch2 = buildMapPropsPatch(mapOf("a", "b"), mapOf("a", "b", "c"), 2, 3, 7);
  const first = resolvePropsPatch(base, patch1);
  assert.equal(first.kind, "apply");
  const second = resolvePropsPatch(first.kind === "apply" ? first.next : null, patch2);
  assert.equal(second.kind, "apply");
  if (second.kind === "apply") assert.deepEqual(second.next.config, mapOf("a", "b", "c"));
});

test("an old patch is ignored, and a gap or unknown base asks for the full map", () => {
  const base = { config: mapOf("a", "b"), configVersion: 7, revision: 5 };
  assert.equal(resolvePropsPatch(base, buildMapPropsPatch(mapOf("a"), mapOf("a", "b"), 4, 5, 7)).kind, "stale");
  assert.equal(resolvePropsPatch(base, buildMapPropsPatch(mapOf("a", "b"), mapOf("a", "b", "c"), 6, 7, 7)).kind, "resync");
  assert.equal(resolvePropsPatch(null, buildMapPropsPatch(mapOf("a"), mapOf("a", "b"), 1, 2, 7)).kind, "resync");
  assert.equal(resolvePropsPatch({ config: mapOf("a"), configVersion: 7 }, buildMapPropsPatch(mapOf("a"), mapOf("a", "b"), 1, 2, 7)).kind, "resync");
  assert.equal(resolvePropsPatch(base, { nonsense: true }).kind, "resync");
});

test("a map change that was saved during a network drop is noticed after the reconnect", () => {
  const known = { config: {}, configVersion: 4, revision: 7 };
  assert.equal(missedMapChange(known, { revision: 9 }), true);
  assert.equal(missedMapChange(known, { revision: 7 }), false, "nothing changed, so 100 people do not all load the map");
  assert.equal(missedMapChange(null, { revision: 9 }), false, "the first map is still on its way");
  assert.equal(missedMapChange(known, { revision: "9" }), false);
});

const deskOffice = (owner?: string) => readRoomLayout({ layout: {
  props: [{ id: "chair", asset: ROOM_PROP_CATALOG[0]!.asset, x: 1, z: 1 }],
  zones: [["d1", owner], ["d2", "bob"]].map(([id, ownerUsername]) => ({ id, name: "Desk", kind: "private", x: 0, z: 0, width: 4, depth: 4, color: "#ffb703", ownerUsername })),
} });
const desksOwnedBy = (owner: string | null): OfficeDesk[] => [["d1", owner], ["d2", "bob"]].map(([zoneId, ownerUsername]) => ({ id: `desk-${zoneId}`, officeId: "office", zoneId: zoneId!, ownerUsername: ownerUsername ?? null }));

test("claiming and releasing a desk changes its owner and keeps the furniture", () => {
  const claimed = applyDeskOwners(deskOffice(), desksOwnedBy("ann"));
  assert.deepEqual(claimed, deskOffice("ann"));
  assert.equal(claimed!.props.length, 1);
  assert.deepEqual(applyDeskOwners(claimed, desksOwnedBy(null)), deskOffice());
  assert.equal(applyDeskOwners(null, desksOwnedBy("ann")), null, "without a map there is nothing to change");
});

test("a claim answer and the map message about it rebuild the scene once, in either order", () => {
  const messageFirst = deskOffice("ann");
  assert.equal(applyDeskOwners(messageFirst, desksOwnedBy("ann")), messageFirst);
  assert.equal(sameRoomLayout(applyDeskOwners(deskOffice(), desksOwnedBy("ann")), deskOffice("ann")), true);
});

test("a map message from an older server counts its map version for the desks too", () => {
  assert.deepEqual(readOfficeMapMessage({ config: {}, configVersion: 4, desksVersion: 9, revision: 2 }), { config: {}, configVersion: 4, desksVersion: 9, revision: 2 });
  assert.equal(readOfficeMapMessage({ config: {}, configVersion: 4 })?.desksVersion, 4);
  for (const bad of [null, "map", { config: {} }, { config: {}, configVersion: "4" }]) assert.equal(readOfficeMapMessage(bad), null);
});

test("an unsaved map takes over new desk owners and keeps everything that was drawn", () => {
  const zone = (id: string, name: string, ownerUsername?: string) => ({ id, name, kind: "desk", x: 0, z: 0, width: 2, depth: 2, ...(ownerUsername ? { ownerUsername } : {}) });
  const draft = { ...layout(), zones: [zone("d1", "My new name"), zone("d2", "Two", "ben"), zone("mine", "Drawn now")] } as unknown as RoomLayout;
  const newest = { ...layout(), zones: [zone("d1", "Old name", "ann"), zone("d2", "Two")] } as unknown as RoomLayout;
  assert.deepEqual(takeDeskOwners(draft, newest).zones.map((item) => [item.name, item.ownerUsername]), [["My new name", "ann"], ["Two", undefined], ["Drawn now", undefined]]);
  assert.equal(takeDeskOwners(newest, newest), newest, "nothing new, no new object");
});

test("after my save the map on screen has my change and everything that colleagues did meanwhile", () => {
  const thing = (id: string, x = 0) => ({ id, asset: "office-townhall-stage", x, z: 0, rotation: 0, collision: false, width: 6, depth: 3 });
  const zone = (id: string, x: number) => ({ id, name: id, kind: "meeting" as const, x, z: 0, width: 6, depth: 6, color: "#8ecae6" });
  const office = (props: ReturnType<typeof thing>[], zones = [zone("one", 0)]): RoomLayout => ({ version: 1, props, zones, walls: [], doors: [] });
  const base = office([thing("a"), thing("b")]), places = (layout: RoomLayout | null) => layout?.props.map((prop) => `${prop.id} ${prop.x}`);
  // The colleague's thing arrives first, then the answer to my save, which was built on the older furniture.
  const shown = office([thing("a", 7), thing("b"), thing("theirs")]);
  assert.deepEqual(places(afterFurnitureSave(shown, base.props, [thing("a"), thing("b"), thing("mine")])), ["a 7", "b 0", "theirs 0", "mine 0"]);
  assert.deepEqual(places(afterFurnitureSave(shown, base.props, [thing("a")])), ["a 7", "theirs 0"], "what I removed is gone");
  const both = office([thing("a", 7), thing("b", 2), thing("theirs")]);
  assert.equal(afterFurnitureSave(both, base.props, [thing("a"), thing("b", 2)]), both, "the message of the room came first: nothing to draw again");
  const joined = afterMapSave(shown, base, office(base.props, [zone("one", 0), zone("mine", 20)]));
  assert.deepEqual([places(joined), joined.zones.map((item) => item.id)], [["a 7", "b 0", "theirs 0"], ["one", "mine"]]);
  assert.equal(afterMapSave(joined, base, office(base.props, [zone("one", 0), zone("mine", 20)])), joined);
});
