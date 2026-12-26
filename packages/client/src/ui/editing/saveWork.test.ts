import assert from "node:assert/strict";
import test from "node:test";
import type { RoomLayout, RoomLayoutProp } from "@gammyverse/shared";
import { EDITOR_WORDS } from "./editorWords.js";
import { keepAside, saveFurniture, saveMap } from "./saveWork.js";

const thing = (id: string, x = 0): RoomLayoutProp => ({ id, asset: "office-townhall-stage", x, z: 0, rotation: 0, collision: false, width: 6, depth: 3 });
const map = (name: string, props: RoomLayoutProp[] = []): RoomLayout => ({ version: 1, props, walls: [], doors: [], zones: [{ id: "a", name, kind: "meeting", x: 0, z: 0, width: 6, depth: 6, color: "#8ecae6" }] });
type Reply = { status?: number; body?: unknown } | "offline" | "html";
function server(...replies: Reply[]) {
  const calls: { path: string; method: string; body: Record<string, any> }[] = [];
  const request = async (url: string, init: RequestInit) => {
    calls.push({ path: url.replace("/o", ""), method: init.method!, body: JSON.parse(String(init.body)) });
    const reply = replies.shift();
    if (!reply || reply === "offline") throw new TypeError("Failed to fetch");
    if (reply === "html") return new Response("<html>Bad gateway</html>", { status: 502 });
    return new Response(JSON.stringify(reply.body ?? {}), { status: reply.status ?? 200 });
  };
  return { calls, office: { url: "/o", request, online: () => false } };
}

test("without internet the person reads what happened in plain words, and nothing else happens", async () => {
  const { office } = server("offline");
  const outcome = await saveFurniture(office, [thing("p")], [thing("p", 3)]);
  assert.deepEqual(outcome, { text: `${EDITOR_WORDS.offline} ${EDITOR_WORDS.offlineAgain}`, retry: true });
  const down = server("html");
  assert.deepEqual(await saveFurniture(down.office, [], [thing("p")]), { text: EDITOR_WORDS.noAnswer, retry: true }, "no text of a program reaches the screen");
  const refused = server({ status: 400, body: { error: "A prop is outside the office." } });
  assert.deepEqual(await saveFurniture(refused.office, [], [thing("p")]), { text: "Not saved yet. A prop is outside the office.", retry: false, switchedOff: false });
  const ended = server({ status: 401, body: { error: "Authentication required." } });
  assert.deepEqual(await saveFurniture(ended.office, [], [thing("p")]), { text: "Your sign-in has ended. Sign in again to go on.", retry: false });
});

test("only my changes are sent; a thing that somebody else changed first keeps their place and is named", async () => {
  const { office, calls } = server({ body: { configVersion: 8, conflicts: [{ id: "p", current: thing("p", 9) }, { id: "gone", current: thing("gone", 4) }, { id: "lost", current: null }] } });
  const base = [thing("p"), thing("still"), thing("gone"), thing("lost")];
  const saved = await saveFurniture(office, base, [thing("p", 3), base[1]!, thing("lost", 2), thing("new", 6)]);
  assert.deepEqual(calls[0]!.body.ops.map((op: any) => [op.op, op.id ?? op.prop.id, op.base?.x]), [["upsert", "new", undefined], ["upsert", "p", 0], ["upsert", "lost", 0], ["remove", "gone", 0]]);
  assert.ok("props" in saved);
  assert.deepEqual(saved.props.map((prop) => [prop.id, prop.x]), [["p", 9], ["still", 0], ["new", 6], ["gone", 4]]);
  assert.deepEqual([saved.version, saved.newestKept.length], [8, 3]);
  assert.deepEqual(saved.keptFrom, [], "one of them is not known, so nobody is named");
  const known = server({ body: { configVersion: 8, conflicts: [{ id: "p", current: thing("p", 9), changedBy: "Ann" }, { id: "still", current: thing("still", 9), changedBy: "Ann" }] } });
  const named = await saveFurniture(known.office, base, [thing("p", 3), thing("still", 2), base[2]!, base[3]!]);
  assert.deepEqual("keptFrom" in named && named.keptFrom, ["Ann"]);
});

test("the map is saved before the furniture, and the furniture of others is not overwritten", async () => {
  const base = map("Old", [thing("p"), thing("q")]), draft = map("New", [thing("p", 2), thing("q")]);
  const { office, calls } = server({ body: { config: { layout: map("New") }, configVersion: 6, desksVersion: 9 } }, { body: { configVersion: 3, conflicts: [] } });
  const outcome = await saveMap(office, base, draft, 5);
  assert.deepEqual(calls.map((call) => `${call.method} ${call.path}`), ["PUT /map", "POST /props/ops"]);
  assert.equal(calls[0]!.body.configVersion, 5);
  assert.ok(outcome.kind === "saved");
  assert.deepEqual([outcome.version, outcome.desksVersion, outcome.furnitureVersion, outcome.layout.zones[0]!.name, outcome.layout.props[0]!.x], [6, 9, 3, "New", 2]);
  const onlyThings = server({ body: { configVersion: 4, conflicts: [] } });
  await saveMap(onlyThings.office, base, { ...base, props: [thing("q")] }, 5);
  assert.deepEqual(onlyThings.calls.map((call) => call.path), ["/props/ops"], "moving a tree does not raise the version of the map");
});

test("when the line breaks between map and furniture, the next try sends only what is missing", async () => {
  const base = map("Old", [thing("p")]), draft = map("New", [thing("p", 2)]);
  const { office, calls } = server({ body: { config: { layout: map("New") }, configVersion: 6 } }, "offline", { body: { configVersion: 3, conflicts: [] } });
  const first = await saveMap(office, base, draft, 5);
  assert.ok(first.kind === "problem" && first.problem.retry);
  assert.equal(first.version, 6);
  const second = await saveMap(office, first.base, draft, first.version);
  assert.equal(second.kind, "saved");
  assert.deepEqual(calls.map((call) => call.path), ["/map", "/props/ops", "/props/ops"]);
});

test("a true conflict hands over the newest map and who made it, and sends no furniture", async () => {
  const { office, calls } = server({ status: 409, body: { error: "changed", config: { layout: map("Ann's") }, configVersion: 7, changedBy: "Ann" } });
  const outcome = await saveMap(office, map("Old", [thing("p")]), map("Mine", [thing("p", 2)]), 5);
  assert.ok(outcome.kind === "conflict");
  assert.deepEqual([outcome.newest.zones[0]!.name, outcome.version, outcome.person, calls.length], ["Ann's", 7, "Ann", 1]);
});

test("work counts as kept only when the server has all of it", async () => {
  const base = map("Old", [thing("p")]), mine = map("Mine", [thing("p", 2)]);
  const both = server({ status: 201 }, { status: 201 });
  assert.equal(await keepAside(both.office, base, mine), true);
  assert.deepEqual(both.calls.map((call) => [call.path, call.body.layout.props.length]), [["/versions/kept/map", 0], ["/versions/kept/props", 1]]);
  assert.equal(await keepAside(server({ status: 201 }, "offline").office, base, mine), false);
  const noMap = server("offline", { status: 201 });
  assert.equal(await keepAside(noMap.office, base, mine), false, "furniture alone is not my map");
  assert.equal(noMap.calls.length, 1);
  const one = server({ status: 201 });
  assert.equal(await keepAside(one.office, base, map("Mine", [thing("p")])), true);
  assert.equal(one.calls.length, 1);
});

test("my own save that arrived without an answer is no conflict with myself", async () => {
  const base = map("Old", [thing("p")]), first = map("Mine", [thing("p", 2)]);
  const arrived = { status: 409, body: { error: "changed", config: { layout: map("Mine") }, configVersion: 6, changedBy: "Me" } };
  const again = server(arrived, { body: { configVersion: 3, conflicts: [] } });
  const outcome = await saveMap(again.office, base, first, 5);
  assert.ok(outcome.kind === "saved");
  assert.deepEqual([outcome.version, outcome.layout.zones[0]!.name, again.calls.map((call) => call.path)], [6, "Mine", ["/map", "/props/ops"]]);

  // I went on drawing before the second try, so the map of the server is an earlier one of mine.
  const later = { ...first, zones: [...first.zones, { ...first.zones[0]!, id: "b", name: "Later", x: 30 }] };
  const more = server(arrived, { body: { config: { layout: { ...later, props: [] } }, configVersion: 7 } }, { body: { configVersion: 3, conflicts: [] } });
  const second = await saveMap(more.office, base, later, 5, [first]);
  assert.ok(second.kind === "saved");
  assert.deepEqual(more.calls.slice(0, 2).map((call) => call.body.configVersion), [5, 6]);
  const others = server(arrived);
  assert.equal((await saveMap(others.office, base, later, 5)).kind, "conflict", "a map that I never sent is somebody else's");
});

test("furniture that arrived without an answer is mine too, and what somebody else changed stays theirs", async () => {
  const base = [thing("p"), thing("q")], unanswered = [[thing("p", 1), thing("q", 1), thing("new", 1)]];
  const { office, calls } = server(
    { body: { configVersion: 8, conflicts: [{ id: "p", current: thing("p", 1), changedBy: "Me" }, { id: "q", current: thing("q", 7), changedBy: "Ann" }, { id: "new", current: thing("new", 1), changedBy: "Me" }] } },
    { body: { configVersion: 9, conflicts: [] } });
  const outcome = await saveFurniture(office, base, [thing("p", 2), thing("q", 2), thing("new", 2)], unanswered);
  assert.ok("props" in outcome);
  assert.deepEqual(outcome.props.map((prop) => `${prop.id} ${prop.x}`), ["p 2", "q 7", "new 2"]);
  assert.deepEqual([outcome.keptFrom, outcome.version, calls[1]!.body.ops.map((op: any) => [op.prop.id, op.base.x])], [["Ann"], 9, [["p", 1], ["new", 1]]]);
});

test("a map that has lost its painted ground says so: a save that leaves it out would keep the old ground", async () => {
  const sent: { layout: { ground?: unknown; floors?: unknown } }[] = [];
  await saveMap({ url: "/offices/o", online: () => true, request: async (_url, init) => { sent.push(JSON.parse(String(init.body))); return new Response(JSON.stringify({ error: "no" }), { status: 400 }); } }, map("Before"), map("After"), 1);
  assert.deepEqual([sent[0]!.layout.ground, sent[0]!.layout.floors], [null, []]);
});

test("a layout-changed refusal cannot count as saved furniture or kept work", async () => {
  const refusal = { status: 409, body: { code: "layout-changed", error: "This work belongs to the other office layout." } };
  const writes = server(refusal, refusal);
  const result = await saveFurniture(writes.office, [], [thing("mine")]);
  assert.ok("retry" in result && result.layoutChanged && !result.retry);
  assert.equal(await keepAside(writes.office, map("before"), map("mine")), false);
});

test("all map, furniture and kept-work writes carry the draft's captured layout", async () => {
  const writes = server({ body: { config: { layout: map("mine"), layoutKind: "village" }, configVersion: 2 } }, { body: {} }, { body: {} }, { body: {} });
  const office = { ...writes.office, layoutKind: "village" as const };
  await saveMap(office, map("before"), map("mine", [thing("mine")]), 1);
  await keepAside(office, map("before"), map("mine", [thing("mine")]));
  assert.equal(writes.calls.length, 4);
  assert.ok(writes.calls.every(call => call.body.layoutKind === "village"));
});
