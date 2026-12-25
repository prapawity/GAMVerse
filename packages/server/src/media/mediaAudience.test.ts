import assert from "node:assert/strict";
import test from "node:test";
import { EMPTY_ROOM_WATCH_MS, MEDIA_AUDIENCE_CHECK_INTERVAL_MS, MediaAudience, REPEATED_RETURN_COUNT } from "./mediaAudience.js";

function fixture() {
  const rooms = new Map<string, Set<string>>(); let nowMs = 0; const asked: string[][] = []; const returns: string[] = [];
  const guard = new MediaAudience({
    occupancy: async names => { asked.push(names); return new Map(names.flatMap(name => rooms.has(name) ? [[name, rooms.get(name)!.size] as const] : [])); },
    identities: async name => [...rooms.get(name) ?? []],
    remove: async (name, identities) => { for (const identity of identities) rooms.get(name)?.delete(identity); },
    repeatedReturn: (name, identity) => returns.push(`${identity} in ${name}`),
    nowMs: () => nowMs,
  });
  return { rooms, guard, asked, returns, wait: (ms: number) => { nowMs += ms; } };
}

test("somebody who comes back with an old ticket is removed at the next check", async () => {
  const { rooms, guard } = fixture();
  guard.watch("zone-a"); rooms.set("zone-a", new Set(["host", "guest"]));
  assert.equal(await guard.check(() => new Map([["zone-a", new Set(["host", "guest"])]])), 0);
  const locked = () => new Map([["zone-a", new Set(["host"])]]);
  assert.equal(await guard.check(locked), 1);
  rooms.get("zone-a")!.add("guest");
  assert.equal(await guard.check(locked), 1);
  assert.deepEqual([...rooms.get("zone-a")!], ["host"]);
});

test("somebody who keeps coming back is removed every time and reported once", async () => {
  const { rooms, guard, returns, wait } = fixture(); guard.watch("zone-a"); rooms.set("zone-a", new Set(["host"]));
  const allowed = () => new Map([["zone-a", new Set(["host"])]]);
  for (let visit = 1; visit <= REPEATED_RETURN_COUNT + 2; visit++) {
    rooms.get("zone-a")!.add("guest").add(`passer-by-${visit}`);
    assert.equal(await guard.check(allowed), 2);
    assert.deepEqual(returns, visit < REPEATED_RETURN_COUNT ? [] : ["guest in zone-a"]);
  }
  rooms.delete("zone-a"); wait(EMPTY_ROOM_WATCH_MS); await guard.check(allowed);
  guard.watch("zone-a"); rooms.set("zone-a", new Set(["guest"])); await guard.check(allowed);
  assert.equal(returns.length, 1, "a room that was forgotten starts counting again");
});

test("a retired room stays watched for as long as a renewed ticket could open it, and is then forgotten", async () => {
  const { rooms, guard, asked, wait } = fixture();
  guard.watch("group-old"); await guard.check(() => new Map());
  wait(EMPTY_ROOM_WATCH_MS - MEDIA_AUDIENCE_CHECK_INTERVAL_MS);
  rooms.set("group-old", new Set(["guest"]));
  assert.equal(await guard.check(() => new Map()), 1, "nobody belongs in a retired room");
  wait(EMPTY_ROOM_WATCH_MS); await guard.check(() => new Map());
  const checks = asked.length; await guard.check(() => new Map());
  assert.equal(asked.length, checks, "an empty watch list asks LiveKit nothing");
});

test("rooms of other servers on the same LiveKit are never touched", async () => {
  const { rooms, guard, asked } = fixture();
  rooms.set("somebody-elses-room", new Set(["stranger"])); guard.watch("zone-a");
  assert.equal(await guard.check(() => new Map()), 0);
  assert.deepEqual(asked, [["zone-a"]]);
  assert.equal(rooms.get("somebody-elses-room")!.size, 1);
});

test("access is read after the rooms were listed, so a person who was just let in stays", async () => {
  const { rooms, guard } = fixture();
  guard.watch("zone-a"); rooms.set("zone-a", new Set(["host"]));
  const allowed = new Map([["zone-a", new Set(["host"])]]);
  const running = guard.check(() => allowed);
  rooms.get("zone-a")!.add("late"); allowed.get("zone-a")!.add("late");
  assert.equal(await running, 0);
});

test("a failed check does not block the next one", async () => {
  let fail = true;
  const guard = new MediaAudience({ occupancy: async () => { if (fail) throw new Error("down"); return new Map(); }, identities: async () => [], remove: async () => {}, repeatedReturn() {}, nowMs: () => 0 });
  guard.watch("zone-a");
  await assert.rejects(guard.check(() => new Map()));
  fail = false;
  assert.equal(await guard.check(() => new Map()), 0);
});

test("while the office itself is closing nobody is taken for a stranger", async () => {
  const removed: string[] = []; const guard = new MediaAudience({ occupancy: async names => new Map(names.map(name => [name, 1])), identities: async () => ["anna"], remove: async (_room, identities) => { removed.push(...identities); }, repeatedReturn() {}, nowMs: () => 0 });
  guard.watch("group"); assert.equal(await guard.check(() => null), 0); assert.deepEqual(removed, []); assert.equal(await guard.check(() => new Map()), 1);
});
