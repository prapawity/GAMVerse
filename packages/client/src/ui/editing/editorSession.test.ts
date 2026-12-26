import assert from "node:assert/strict";
import test from "node:test";
import type { RoomLayout, RoomLayoutProp } from "@gammyverse/shared";
import { furnitureRules, mapRules } from "./editorRules.js";
import { EditorSession, type SendOutcome, type WorkStore } from "./editorSession.js";
import { EDITOR_WORDS } from "./editorWords.js";
import type { StoredWork } from "./storedWork.js";

const thing = (id: string, x = 0): RoomLayoutProp => ({ id, asset: "office-townhall-stage", x, z: 0, rotation: 0, collision: false, width: 6, depth: 3 });
const room = (id: string, x: number, ownerUsername?: string): RoomLayout["zones"][number] => ({ id, name: id, kind: ownerUsername ? "private" : "meeting", x, z: 0, width: 6, depth: 6, color: "#8ecae6", ...(ownerUsername ? { ownerUsername } : {}) });
const map = (zones: RoomLayout["zones"], props: RoomLayoutProp[] = []): RoomLayout => ({ version: 1, props, walls: [], doors: [], zones });
const places = (props: readonly RoomLayoutProp[] | null) => props?.map((prop) => `${prop.id} ${prop.x}`);
const names = (layout: RoomLayout | null) => layout?.zones.map((zone) => zone.id);

function memory<T>() {
  let work: StoredWork<T> | null = null;
  const store: WorkStore<T> = { read: () => work, write: (next) => { work = structuredClone({ ...next, at: "2026-01-01T00:00:00.000Z" }); }, clear: () => { work = null; } };
  return store;
}
/** Answers are given by the test, so that things can happen while one is on its way. */
function desk<T>(rules: typeof mapRules | typeof furnitureRules) {
  const sends: { base: T; draft: T; version: number; unanswered: readonly T[]; answer(outcome: SendOutcome<T>): Promise<void> }[] = [];
  const kept: { mine: T; answer(done: boolean): Promise<void> }[] = [];
  const store = memory<T>();
  let closed = 0;
  const settled = () => new Promise<void>((done) => { setImmediate(done); });
  const session = new EditorSession<T>({
    ...(rules as never as Pick<ConstructorParameters<typeof EditorSession<T>>[0], "join" | "replay" | "take" | "same">),
    send: (base, draft, version, unanswered) => new Promise((resolve) => { sends.push({ base, draft, version, unanswered, answer: (outcome) => { resolve(outcome); return settled(); } }); }),
    keepAside: (_base, mine) => new Promise((resolve) => { kept.push({ mine, answer: (done) => { resolve(done); return settled(); } }); }),
    store: () => store, onClosed: () => { closed += 1; },
  });
  return { session, sends, kept, store, closed: () => closed };
}
const saved = <T>(value: T, version: number, stay = false): SendOutcome<T> => ({ kind: "saved", value, version, note: "saved", stay });
const lost = <T>(base: T, version: number): SendOutcome<T> => ({ kind: "problem", problem: { text: EDITOR_WORDS.noAnswer, retry: true }, base, version });

test("what a colleague put down while my editor was open is there after my save", async () => {
  const { session, sends } = desk<RoomLayoutProp[]>(furnitureRules), base = [thing("a"), thing("b")];
  session.open(base, 1);
  session.change((now) => [...now, thing("mine")]);
  session.receive([thing("a", 7), thing("b"), thing("theirs")], 1);
  void session.save(true);
  await sends[0]!.answer(saved([...base, thing("mine")], 1));
  assert.deepEqual(places(session.draft()), ["a 7", "b 0", "theirs 0", "mine 0"]);
  assert.equal(session.isDirty(), false);

  const rooms = desk<RoomLayout>(mapRules);
  rooms.session.open(map([room("one", 0)], [thing("a")]), 4);
  rooms.session.change((now) => ({ ...now, zones: [...now.zones, room("mine", 20)] }));
  void rooms.session.save(true);
  rooms.session.receive(map([room("one", 0)], [thing("a"), thing("theirs")]), 4);
  await rooms.sends[0]!.answer(saved(map([room("one", 0), room("mine", 20)], [thing("a")]), 5));
  assert.deepEqual([names(rooms.session.draft()), places(rooms.session.draft()!.props), rooms.session.read().open!.version], [["one", "mine"], ["a 0", "theirs 0"], 5]);
});

test("a change made during a save that kept the change of a colleague does not undo it with the next save", async () => {
  const { session, sends } = desk<RoomLayoutProp[]>(furnitureRules);
  session.open([thing("sofa"), thing("lamp")], 1);
  session.change([thing("sofa", 1), thing("lamp")]);
  const first = session.save();
  session.change((now) => now.map((prop) => (prop.id === "lamp" ? { ...prop, x: 5 } : prop)));
  await sends[0]!.answer(saved([thing("sofa", 9), thing("lamp")], 1, true));
  assert.equal(await first, false, "the lamp is not saved yet, so nobody may leave with it");
  assert.deepEqual(places(session.draft()), ["sofa 9", "lamp 5"], "the sofa stands where the colleague put it");
  assert.equal(session.opened(), true);
  void session.save();
  assert.deepEqual([places(sends[1]!.base), places(sends[1]!.draft)], [["sofa 9", "lamp 0"], ["sofa 9", "lamp 5"]], "only the lamp is sent");
  session.undo();
  await sends[1]!.answer(saved([thing("sofa", 9), thing("lamp", 5)], 1));
  session.undo();
  assert.ok(!places(session.draft())?.includes("sofa 1") && !places(session.draft())?.includes("sofa 0"), "and Undo does not bring my old place back either");
});

test("a room drawn during a save stays as unsaved work, also when the server writes the saved one a little differently", async () => {
  const { session, sends } = desk<RoomLayout>(mapRules);
  session.open(map([room("one", 0)]), 1);
  session.change((now) => ({ ...now, zones: [room("one", 1)] }));
  void session.save();
  session.change((now) => ({ ...now, zones: [{ ...now.zones[0]!, name: "Two names later" }, room("next", 30)] }));
  await sends[0]!.answer(saved(map([{ ...room("one", 1), color: "#000000" }]), 2));
  assert.deepEqual(session.draft()!.zones.map((zone) => zone.name), ["Two names later", "next"]);
  assert.equal(session.isDirty(), true);
});

const conflicted = async () => {
  const all = desk<RoomLayout>(mapRules);
  all.session.open(map([room("one", 0)]), 1);
  all.session.change((now) => ({ ...now, zones: [...now.zones, room("mine", 20)] }));
  void all.session.save();
  await all.sends[0]!.answer({ kind: "conflict", newest: map([room("one", 0), room("theirs", 40)]), version: 2, person: "Ann" });
  return all;
};

test("a room drawn while my map is being kept is kept too, before the newest map takes its place", async () => {
  const { session, kept } = await conflicted();
  const settling = session.settle("keepMine");
  session.change((now) => ({ ...now, zones: [...now.zones, room("late", 60)] }));
  await kept[0]!.answer(true);
  assert.deepEqual(names(session.draft()), ["one", "mine", "late"], "nothing is gone while the second part is on its way");
  assert.deepEqual(names(kept[1]!.mine), ["one", "mine", "late"]);
  await kept[1]!.answer(true); await settling;
  assert.deepEqual([names(session.draft()), session.read().note, session.read().conflict, session.read().open!.version], [["one", "theirs"], EDITOR_WORDS.keptAside, null, 2]);

  const failing = await conflicted(), second = failing.session.settle("keepMine");
  failing.session.change((now) => ({ ...now, zones: [...now.zones, room("late", 60)] }));
  await failing.kept[0]!.answer(true); await failing.kept[1]!.answer(false); await second;
  assert.deepEqual([names(failing.session.draft()), failing.session.read().note, failing.session.read().settling], [["one", "mine", "late"], EDITOR_WORDS.keepFailed, false]);
  assert.ok(failing.session.read().conflict, "the two choices are still there");
});

test("an editor that was closed while my map is being kept stays closed", async () => {
  const { session, kept, closed } = await conflicted(), settling = session.settle("keepMine");
  session.close();
  await kept[0]!.answer(true); await settling;
  assert.deepEqual([session.opened(), closed(), session.read().settling], [false, 1, false]);

  const failing = await conflicted(), second = failing.session.settle("keepMine");
  failing.session.close();
  await failing.kept[0]!.answer(false); await second;
  assert.equal(failing.session.read().note, null, "the person chose to leave without it");
});

test("joining needs nothing kept unless something of mine is left out, and uses the newest map known by then", async () => {
  const { session, kept } = await conflicted();
  session.receive(map([room("one", 0), room("theirs", 40), room("newer", 80)]), 3);
  await session.settle("join");
  assert.deepEqual([names(session.draft()), session.read().open!.version, kept.length, session.isDirty()], [["one", "theirs", "newer", "mine"], 3, 0, true]);

  const same = desk<RoomLayout>(mapRules);
  same.session.open(map([room("one", 0)]), 1);
  same.session.change(map([{ ...room("one", 0), name: "Mine" }]));
  void same.session.save();
  await same.sends[0]!.answer({ kind: "conflict", newest: map([{ ...room("one", 0), name: "Ann's" }]), version: 2, person: "Ann" });
  const settling = same.session.settle("join");
  assert.equal(same.session.draft()!.zones[0]!.name, "Mine", "not before it is kept");
  await same.kept[0]!.answer(true); await settling;
  assert.deepEqual([same.session.draft()!.zones[0]!.name, same.session.read().note], ["Ann's", EDITOR_WORDS.joinedWithout("Mine", "Ann")]);
});

test("a save without an answer is remembered for the next try, and forgotten after an answer", async () => {
  const { session, sends } = desk<RoomLayout>(mapRules), base = map([room("one", 0)]);
  session.open(base, 1);
  session.change((now) => ({ ...now, zones: [...now.zones, room("mine", 20)] }));
  void session.save();
  await sends[0]!.answer(lost(base, 1));
  assert.equal(session.read().problem?.retry, true);
  session.change((now) => ({ ...now, zones: [...now.zones, room("late", 60)] }));
  void session.save(true);
  assert.deepEqual(sends[1]!.unanswered.map(names), [["one", "mine"]]);
  await sends[1]!.answer(saved(sends[1]!.draft, 3));
  assert.deepEqual([session.read().open!.unanswered, session.isDirty(), session.read().problem], [[], false, null]);
});

test("a late answer never reaches an editor that was closed or opened again", async () => {
  const { session, sends, store } = desk<RoomLayoutProp[]>(furnitureRules);
  session.open([thing("a")], 1);
  session.change([thing("a", 3)]);
  const saving = session.save();
  session.close(true);
  assert.ok(store.read(), "the work is kept in the browser when the right to edit ends");
  await sends[0]!.answer(saved([thing("a", 3)], 1));
  assert.deepEqual([await saving, session.opened(), store.read()], [true, false, null], "it arrived, so it is not offered again");

  session.open([thing("a", 3)], 1);
  session.change([thing("a", 4)]);
  void session.save();
  session.close();
  session.open([thing("a", 8)], 1);
  await sends[1]!.answer(saved([thing("a", 4)], 1));
  assert.deepEqual([places(session.draft()), session.isDirty()], [["a 8"], false]);
});

test("a new desk owner is taken over by unsaved work, and a map of before my own save changes nothing", async () => {
  const { session, sends } = desk<RoomLayout>(mapRules);
  session.open(map([room("desk", 0, "ann")]), 1);
  session.change((now) => ({ ...now, zones: [...now.zones, room("mine", 20)] }));
  session.receive(map([room("desk", 0, "ben")]), 1);
  assert.equal(session.draft()!.zones[0]!.ownerUsername, "ben");
  void session.save(true);
  session.receive(map([room("desk", 0, "eva")]), 1);
  await sends[0]!.answer(saved(map([room("desk", 0, "ben"), room("mine", 20)]), 2));
  assert.deepEqual([session.draft()!.zones[0]!.ownerUsername, session.isDirty()], ["eva", false]);
  session.receive(map([room("desk", 0, "eva")]), 1);
  assert.deepEqual(names(session.draft()), ["desk", "mine"]);
  session.receive(map([room("desk", 0, "eva"), room("mine", 20), room("theirs", 60)]), 3);
  assert.deepEqual(names(session.draft()), ["desk", "mine", "theirs"], "untouched work follows the office");
});

test("work of last time goes on where nobody touched the same things, and otherwise asks when it is saved", () => {
  const first = desk<RoomLayoutProp[]>(furnitureRules);
  first.store.write({ base: [thing("a"), thing("b")], draft: [thing("a", 2), thing("b")], version: 1 });
  first.session.open([thing("a"), thing("b", 6)], 1);
  assert.equal(first.session.opened(), false, "the person is asked first");
  first.session.resume();
  assert.deepEqual([places(first.session.base()), places(first.session.draft())], [["a 0", "b 6"], ["a 2", "b 6"]]);

  const second = desk<RoomLayoutProp[]>(furnitureRules);
  second.store.write({ base: [thing("a")], draft: [thing("a", 2)], version: 1 });
  second.session.open([thing("a", 9)], 1);
  second.session.decideLater();
  assert.deepEqual([second.session.opened(), Boolean(second.store.read())], [false, true]);
  second.session.open([thing("a", 9)], 1);
  second.session.resume();
  assert.deepEqual([places(second.session.base()), places(second.session.draft())], [["a 0"], ["a 2"]], "the save carries the old copy, so the server can name the colleague");
});

test("when everything was taken back by hand, there is nothing left to try again or to offer next time", async () => {
  const { session, sends, store } = desk<RoomLayoutProp[]>(furnitureRules), base = [thing("a")];
  session.open(base, 1);
  session.change([thing("a", 1)]);
  session.flush();
  void session.save();
  await sends[0]!.answer(lost(base, 1));
  session.tidy();
  assert.ok(session.read().problem && store.read(), "unsaved work is not touched");
  session.undo(); session.tidy();
  assert.deepEqual([session.read().problem, store.read()], [null, null]);
});

test("a layout switch keeps original work and rejects its late successful save", async () => {
  const { session, sends, store } = desk<RoomLayoutProp[]>(furnitureRules);
  session.open([], 1, "original");
  session.change([thing("original-only")]);
  const pending = session.save();
  session.layoutChanged("village");
  assert.equal(session.opened(), false);
  assert.deepEqual(places(store.read()?.draft ?? null), ["original-only 0"]);
  await sends[0]!.answer(saved([thing("original-only")], 2));
  assert.equal(await pending, false);
  assert.ok(store.read(), "the late answer cannot discard the original copy");
  session.open([], 1, "village");
  assert.equal(session.read().offer, null, "original work is never offered in the village");
});

test("layout-changed is not a merge conflict or a successful leave", async () => {
  const { session, sends, store } = desk<RoomLayoutProp[]>(furnitureRules);
  session.open([], 1);
  session.change([thing("mine")]);
  const pending = session.save();
  await sends[0]!.answer({ kind: "problem", problem: { text: "Layout changed", retry: false, layoutChanged: true }, base: [], version: 1 });
  assert.equal(await pending, false);
  assert.equal(session.opened(), false);
  assert.deepEqual(places(store.read()?.draft ?? null), ["mine 0"]);
  assert.equal(session.read().conflict, null);
});

test("each layout resumes only its own dirty work after switching and returning", () => {
  const stores = { original: memory<RoomLayoutProp[]>(), village: memory<RoomLayoutProp[]>(), "ten-teams": memory<RoomLayoutProp[]>() };
  const session = new EditorSession<RoomLayoutProp[]>({
    ...furnitureRules, send: async (_base, draft, version) => saved(draft, version),
    store: kind => stores[kind], onClosed: () => {},
  });
  session.open([], 1, "original");
  session.change([thing("original")]);
  session.receive([], 1, "village");
  assert.equal(session.opened(), false);
  session.open([], 1, "village");
  assert.equal(session.read().offer, null);
  session.change([thing("village")]);
  session.receive([], 1, "original");
  session.open([], 1, "original");
  assert.ok(session.read().offer);
  session.resume();
  assert.deepEqual(places(session.draft()), ["original 0"]);
  assert.deepEqual(places(stores.village.read()?.draft ?? null), ["village 0"]);
});

test("an in-flight keep cannot join or reopen work after a layout switch", async () => {
  const { session, sends, kept, store } = desk<RoomLayout>(mapRules);
  const base = map([room("one", 0)]), mine = map([room("one", 4)]);
  session.open(base, 1);
  session.change(mine);
  void session.save();
  await sends[0]!.answer({ kind: "conflict", newest: map([room("one", 8)]), version: 2, person: null });
  const settling = session.settle("join");
  session.layoutChanged("village");
  await kept[0]!.answer(true);
  await settling;
  assert.equal(session.opened(), false);
  assert.deepEqual(store.read()?.draft.zones, mine.zones);
});

test("switching while the stored-work question is open releases the map editor ownership", () => {
  const { session, store, closed } = desk<RoomLayout>(mapRules);
  store.write({ base: map([room("one", 0)]), draft: map([room("one", 4)]), version: 1 });
  session.open(map([room("one", 0)]), 1);
  assert.ok(session.read().offer);
  session.layoutChanged("village");
  assert.equal(closed(), 1);
  assert.equal(session.read().offer, null);
  assert.ok(store.read());
});

test("a confirmed save after leaving the office clears only its exact unchanged stored work", async () => {
  for (const changed of [false, true]) {
    const { session, sends, store } = desk<RoomLayoutProp[]>(furnitureRules);
    session.open([], 1);
    session.change([thing("mine")]);
    const pending = session.save();
    session.suspend("office");
    if (changed) store.write({ base: [], draft: [thing("mine", 5)], version: 1 });
    await sends[0]!.answer(saved([thing("mine")], 2));
    assert.equal(await pending, false, "the old save never navigates the new office");
    assert.equal(store.read() !== null, changed);
  }
});

test("suspending a hung save unlocks the new layout, and its late answer cannot release the new save flag", async () => {
  const { session, sends, store } = desk<RoomLayoutProp[]>(furnitureRules);
  session.open([], 1); session.change([thing("old")]);
  const oldSave = session.save();
  session.layoutChanged("village");
  assert.equal(session.read().saving, false);
  session.open([], 1, "village"); session.change([thing("new")]);
  const newSave = session.save(true);
  assert.equal(sends.length, 2);
  session.flush();
  await sends[0]!.answer(saved([thing("old")], 1));
  assert.equal(await oldSave, false);
  assert.equal(session.read().saving, true);
  assert.deepEqual(places(session.draft()), ["new 0"]);
  assert.deepEqual(places(store.read()?.draft ?? null), ["new 0"]);
  await sends[1]!.answer(saved([thing("new")], 2));
  assert.equal(await newSave, true);
  assert.equal(session.read().saving, false);
});

test("suspending a hung keep unlocks another keep without a late finally clearing its flag", async () => {
  const { session, sends, kept, store } = desk<RoomLayout>(mapRules);
  const base = map([room("one", 0)]);
  session.open(base, 1); session.change(map([room("one", 4)]));
  void session.save();
  await sends[0]!.answer({ kind: "conflict", newest: map([room("one", 8)]), version: 2, person: null });
  const oldKeep = session.settle("keepMine");
  session.layoutChanged("village");
  assert.equal(session.read().settling, false);
  session.open(base, 1, "village"); session.change(map([room("one", 12)]));
  void session.save();
  await sends[1]!.answer({ kind: "conflict", newest: map([room("one", 16)]), version: 2, person: null });
  const newKeep = session.settle("keepMine");
  session.flush();
  await kept[0]!.answer(true); await oldKeep;
  assert.equal(session.read().settling, true);
  assert.equal(store.read()?.draft.zones[0]?.x, 12);
  await kept[1]!.answer(true); await newKeep;
  assert.equal(session.read().settling, false);
  assert.equal(session.draft()?.zones[0]?.x, 16);
});

test("a recovery offer requires a reconnect grant just like an open editor, without reopening it", () => {
  const { session, store } = desk<RoomLayout>(mapRules);
  store.write({ base: map([room("one", 0)]), draft: map([room("one", 4)]), version: 1 });
  session.open(map([room("one", 0)]), 1);
  assert.equal(session.opened(), false);
  assert.equal(session.showing(), true);
  const offer = session.read().offer;
  assert.equal(session.showing(), true);
  assert.equal(session.read().offer, offer);
  session.decideLater();
  assert.equal(session.showing(), false);
});


test("upgrading an edited village and returning keeps each editor recovery offer separate", () => {
  const stores = {original:memory<RoomLayoutProp[]>(),village:memory<RoomLayoutProp[]>(),"ten-teams":memory<RoomLayoutProp[]>()};
  const session = new EditorSession<RoomLayoutProp[]>({...furnitureRules,send:async(_base,draft,version)=>saved(draft,version),store:kind=>stores[kind],onClosed:()=>{}});
  session.open([],1,"village");session.change([thing("before-upgrade")]);
  session.receive([],2,"ten-teams");assert.equal(session.opened(),false);
  session.open([],2,"ten-teams");assert.equal(session.read().offer,null);session.change([thing("after-upgrade")]);
  session.receive([],3,"village");session.open([],3,"village");assert.ok(session.read().offer);session.resume();
  assert.deepEqual(places(session.draft()),["before-upgrade 0"]);
  session.receive([],4,"ten-teams");session.open([],4,"ten-teams");assert.ok(session.read().offer);session.resume();
  assert.deepEqual(places(session.draft()),["after-upgrade 0"]);
});
