import assert from "node:assert/strict";
import test from "node:test";
import { faceGrid, largeFace, largeGrid, shownFaces } from "./facePlaces";
import { facesPlace, facesWidth, frameRoom, hasLongWords } from "./frameRoom";
import { FrameStore, keepSame } from "./frameStore";
import { FIGURE_ROOM_PX, freePart, sightOf } from "./freePart";
import { mayPress, meaningOf, NEW_BUTTON_WAIT_MS, nextShown, SENTENCE_LEAST_MS } from "./heldSentence";
import { EMPTY_STATE } from "./look/emptyState";
import type { TalkPerson } from "./frameState";

const person = (id: string, part: Partial<TalkPerson> = {}): TalkPerson => ({ id, name: id, picture: null, mic: true, camera: true, talking: false, handUp: false, loudness: 1, ...part });

test("what did not change stays the very same object", () => {
  const before = { a: { deep: [1, { x: 1 }] }, b: { y: 1 } }, next = keepSame(before, { a: { deep: [1, { x: 1 }] }, b: { y: 2 } });
  assert.equal(next.a, before.a);
  assert.notEqual(next.b, before.b);
  assert.equal(keepSame(before, structuredClone(before)), before);
  assert.deepEqual(keepSame<object>({ a: 1, b: 2 }, { a: 1 }), { a: 1 }, "a part that is gone is gone");
  assert.deepEqual(keepSame<object>({ a: undefined }, { b: undefined }), { b: undefined });
  assert.deepEqual(keepSame([1, 2, 3], [1, 2]), [1, 2]);
});

test("a changing sound level or one speaking person leaves all other parts alone", () => {
  const talk = { kind: "talk" as const, sinceMs: 0, myHandUp: false, locked: null, recording: null, people: [person("a"), person("b")] };
  const store = new FrameStore({ ...EMPTY_STATE, talk });
  const before = store.get();
  let told = 0;
  store.subscribe(() => { told += 1; });
  store.put(structuredClone(before));
  assert.equal(told, 0, "the same description tells nobody");
  store.put({ ...structuredClone(before), talk: { ...talk, people: [person("a", { talking: true }), person("b")] } });
  assert.equal(told, 1);
  assert.equal(store.get().talk!.people[1], before.talk!.people[1]);
  assert.equal(store.get().people, before.people);
  store.change({ settings: { ...before.settings, level: .5 } });
  assert.equal(store.get().chat, before.chat);
});

test("the room of a window counts in letters", () => {
  assert.deepEqual(frameRoom(1440, 900, 100), { phone: false, wide: true, low: false, short: false, tight: false });
  assert.deepEqual(frameRoom(1440, 900, 150), { phone: false, wide: false, low: true, short: true, tight: false });
  assert.deepEqual(frameRoom(1280, 720, 100), { phone: false, wide: false, low: false, short: true, tight: false });
  assert.deepEqual(frameRoom(390, 844, 100), { phone: true, wide: false, low: false, short: true, tight: false });
  assert.deepEqual(frameRoom(390, 844, 150), frameRoom(390, 844, 125), "a phone never goes beyond 125 %");
  assert.equal(frameRoom(390, 844, 125).tight, true);
});

test("the bar says less when the letters, a talk or English need the room", () => {
  assert.deepEqual([hasLongWords(1440, 100, "th", true), hasLongWords(1440, 100, "en", true), hasLongWords(1440, 100, "en", false)], [true, false, true]);
  assert.deepEqual([hasLongWords(1440, 125, "th", false), hasLongWords(1280, 100, "th", false), hasLongWords(390, 100, "th", false)], [false, false, false]);
});

test("faces give way to a panel, never to my own figure", () => {
  const need = { inTalk: true, anyPicture: true, shared: false, talkList: true, document: false, panel: null }, large = frameRoom(1440, 900, 100);
  assert.equal(facesPlace(1440, 100, large, { ...need, inTalk: false }), "none");
  assert.equal(facesPlace(1440, 100, large, need), "wide");
  assert.equal(facesPlace(1440, 100, large, { ...need, document: true }), "slim");
  assert.equal(facesPlace(1440, 100, large, { ...need, anyPicture: false }), "list", "no camera or share");
  assert.equal(facesPlace(1440, 100, large, { ...need, panel: "usual" }), "slim");
  assert.equal(facesPlace(1280, 150, frameRoom(1280, 720, 150), { ...need, panel: "usual" }), "none");
  assert.equal(facesPlace(390, 100, frameRoom(390, 844, 100), need), "top");
  assert.equal(facesPlace(390, 100, frameRoom(390, 844, 100), { ...need, panel: "usual" }), "none", "a panel of a phone covers them");
  assert.deepEqual([facesWidth("wide", 1440), facesWidth("wide", 1280), facesWidth("slim", 1440), facesWidth("none", 1440)], [560, 512, 252, 0]);
});

test("names fit beside a panel only with room for the map, and a phone uses the bar alone", () => {
  const need = { inTalk: true, anyPicture: false, shared: false, talkList: true, document: false, panel: null };
  const desktop = frameRoom(1440, 900, 100), phone = frameRoom(390, 844, 100);
  assert.equal(facesWidth("list", 1440), 240);
  assert.equal(facesPlace(1440, 100, desktop, { ...need, inTalk: false }), "none");
  assert.equal(facesPlace(1440, 100, desktop, { ...need, panel: "usual" }), "list");
  assert.equal(facesPlace(1440, 100, desktop, { ...need, panel: "wide" }), "list");
  assert.equal(facesPlace(1440, 150, frameRoom(1440, 900, 150), { ...need, panel: "usual" }), "none");
  assert.equal(facesPlace(390, 100, phone, need), "none");
  assert.equal(facesPlace(390, 100, phone, { ...need, panel: "usual" }), "none");
});

test("hiding names never hides a camera or a share, including a minimized share", () => {
  const need = { inTalk: true, anyPicture: false, shared: false, talkList: false, document: false, panel: null };
  const desktop = frameRoom(1440, 900, 100), phone = frameRoom(390, 844, 150);
  assert.equal(facesPlace(1440, 100, desktop, need), "none");
  assert.equal(facesPlace(1440, 100, desktop, { ...need, anyPicture: true }), "wide");
  for (const document of [true, false]) {
    const share = { ...need, shared: true, document };
    assert.equal(facesPlace(1440, 100, desktop, share), "slim");
    assert.equal(facesPlace(1440, 100, desktop, { ...share, anyPicture: true }), document ? "slim" : "wide");
    assert.equal(facesPlace(390, 150, phone, share), "top");
    assert.equal(facesPlace(390, 150, phone, { ...share, panel: "wide" }), "none");
  }
});

test("my camera alone keeps the compact roster and a small preview until another picture arrives", () => {
  const need = { inTalk: true, anyPicture: true, selfPreview: true, shared: false, talkList: true, document: false, panel: null };
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    const room = frameRoom(width, height, 100);
    assert.equal(facesPlace(width, 100, room, need), "preview");
    assert.equal(facesPlace(width, 100, room, { ...need, talkList: false }), "preview");
    assert.equal(facesPlace(width, 100, room, { ...need, selfPreview: false }), room.phone ? "top" : "wide");
    assert.equal(facesPlace(width, 100, room, { ...need, shared: true }), room.phone ? "top" : "wide");
    assert.equal(facesPlace(width, 100, room, { ...need, document: true }), room.phone ? "top" : "slim");
  }
  assert.equal(facesPlace(390, 100, frameRoom(390, 844, 100), { ...need, panel: "usual" }), "none");
  assert.equal(facesPlace(1280, 150, frameRoom(1280, 720, 150), { ...need, panel: "usual" }), "none");
});

test("faces that fit, and one row kept for the button when they do not", () => {
  assert.deepEqual(faceGrid(800, 16, "wide", 6), { columns: 2, places: 6 });
  assert.deepEqual(faceGrid(800, 16, "wide", 3), { columns: 1, places: 3 });
  assert.deepEqual(faceGrid(800, 16, "slim", 6), { columns: 1, places: 6 });
  const crowded = faceGrid(800, 16, "slim", 30);
  assert.ok(crowded.places < 30 && crowded.places * (6.8 * 16 + 8) + 3.4 * 16 <= 800);
  assert.equal(faceGrid(10, 16, "slim", 4).places, 1);
});

test("everybody keeps their place while somebody talks", () => {
  const people = ["a", "b", "c", "d"].map((id) => person(id)), first = shownFaces(people, 4, []);
  assert.deepEqual(first, ["a", "b", "c", "d"]);
  assert.equal(shownFaces(people.map((one) => one.id === "d" ? { ...one, talking: true } : one), 4, first), first, "the very same list, so nothing is drawn");
});

test("a hidden speaker takes the place of the last one who is quiet, then a raised hand", () => {
  const people = (parts: Record<string, Partial<TalkPerson>>) => ["a", "b", "c", "d"].map((id) => person(id, parts[id]));
  assert.deepEqual(shownFaces(people({ d: { talking: true } }), 2, ["a", "b"]), ["a", "d"]);
  assert.deepEqual(shownFaces(people({ b: { talking: true }, d: { handUp: true } }), 2, ["a", "b"]), ["d", "b"]);
  assert.deepEqual(shownFaces(people({ a: { talking: true }, b: { handUp: true }, c: { handUp: true } }), 2, ["a", "b"]), ["a", "b"], "nobody is pushed out by an equal");
  assert.deepEqual(shownFaces(people({ c: { talking: true } }), 3, ["b"]), ["b", "c", "a"]);
  assert.deepEqual(shownFaces([person("a")], 2, ["gone", "a"]), ["a"]);
  assert.deepEqual(shownFaces(people({}), 4, ["d"]), ["a", "b", "c", "d"], "when all fit, all stand in their usual order");
});

test("the large face of a phone is the speaker and stays when nobody speaks", () => {
  const [a, b] = [person("a"), person("b")], speaks = (one: TalkPerson) => ({ ...one, talking: true });
  assert.equal(largeFace([a, b], null), "a");
  assert.equal(largeFace([a, speaks(b)], "a"), "b");
  assert.equal(largeFace([a, b], "b"), "b");
  assert.equal(largeFace([speaks(a), speaks(b)], "b"), "b", "two speak: nothing jumps");
  assert.equal(largeFace([a], "b"), "a");
  assert.equal(largeFace([], null), null);
});

test("a sentence can be read before a less important one comes", () => {
  const low = { id: "talk", rank: 9 }, high = { id: "knock", rank: 1 }, middle = { id: "walk", rank: 5 };
  const first = nextShown(null, middle, false, 0);
  assert.deepEqual(first, { shown: { step: middle, sinceMs: 0 }, againInMs: null });
  assert.equal(nextShown(first.shown, high, true, 10).shown.step, high, "more important: at once");
  assert.deepEqual(nextShown(first.shown, low, true, 1_000), { shown: first.shown, againInMs: SENTENCE_LEAST_MS - 1_000 });
  assert.equal(nextShown(first.shown, low, false, 1_000).shown.step, low, "no longer true: at once");
  assert.equal(nextShown(first.shown, low, true, SENTENCE_LEAST_MS).shown.step, low);
  assert.deepEqual(nextShown(first.shown, { ...middle, rank: 5 }, true, 1_000).shown.sinceMs, 0, "the same sentence keeps its time");
  assert.ok(NEW_BUTTON_WAIT_MS < SENTENCE_LEAST_MS);
});

test("a button that has just changed waits, also when only its action is new", () => {
  const none = { id: "none" }, before = meaningOf(none, [["goToMyDesk"]]), after = meaningOf(none, [["open", "people"]]);
  assert.notEqual(before, after, "the sentence is the same, the button is not");
  assert.notEqual(meaningOf(none, [undefined]), after, "a button that was not there before");
  assert.equal(mayPress({ meaning: before, sinceMs: 0 }, after, 10_000), false);
  assert.equal(mayPress({ meaning: after, sinceMs: 1_000 }, after, 1_040), false);
  assert.equal(mayPress({ meaning: after, sinceMs: 1_000 }, after, 1_000 + NEW_BUTTON_WAIT_MS), true);
});

const MAP = { left: 0, top: 0, right: 1184, bottom: 620 };
test("the free part of the map is the largest box that nothing covers", () => {
  assert.deepEqual(freePart(MAP, []), MAP);
  assert.deepEqual(freePart(MAP, [{ left: 0, top: 0, right: 440, bottom: 620 }]), { ...MAP, left: 440 });
  assert.deepEqual(freePart(MAP, [{ left: 0, top: 0, right: 440, bottom: 620 }, { left: 932, top: 0, right: 1184, bottom: 620 }]), { ...MAP, left: 440, right: 932 });
  assert.deepEqual(freePart(MAP, [{ left: 16, top: 16, right: 424, bottom: 512 }]), { ...MAP, left: 424 });
  assert.deepEqual(freePart(MAP, [MAP]), { left: 0, top: 0, right: 0, bottom: 0 });
});

test("the colleague I have chosen and I are both seen, on a small laptop too", () => {
  const sizes = [64, 48, 32, 24], free = freePart(MAP, [{ left: 0, top: 0, right: 440, bottom: 620 }]), me = { x: 20, z: 5 };
  for (const chosen of [{ x: 8, z: 14 }, { x: 28, z: 1 }, { x: 20, z: 15 }]) {
    const sight = sightOf(free, me, [chosen], sizes);
    assert.equal(sight.all, true);
    for (const { x, z } of [me, chosen]) {
      const left = (free.left + free.right) / 2 + (x - sight.at.x) * sight.pxPerM, feet = (free.top + free.bottom) / 2 + (z - sight.at.z) * sight.pxPerM;
      assert.ok(left - FIGURE_ROOM_PX.side >= free.left - 1 && left + FIGURE_ROOM_PX.side <= free.right + 1, `${x} ${left}`);
      assert.ok(feet - FIGURE_ROOM_PX.above >= free.top - 1 && feet + FIGURE_ROOM_PX.below <= free.bottom + 1, `${z} ${feet}`);
    }
  }
  assert.equal(sightOf(free, me, [{ x: 21, z: 5 }], sizes).pxPerM, 64, "the map keeps its size while both fit");
  const far = sightOf(free, me, [{ x: 60, z: 40 }], sizes);
  assert.equal(far.all, false);
  assert.equal(far.at.x, me.x);
  const circle = [{ x: 18, z: 4 }, { x: 23, z: 7 }], round = sightOf(free, me, circle, sizes);
  assert.deepEqual([round.all, round.at.x], [true, 20.5], "a whole talk is shown too");
});

test("the buttons below the faces keep their row also when everybody fits", () => {
  assert.ok(faceGrid(800, 16, "slim", 6, true).places <= faceGrid(800, 16, "slim", 6).places);
  assert.equal(faceGrid(480, 16, "slim", 4).places, 4);
  assert.equal(faceGrid(480, 16, "slim", 4, true).places, 3);
});

test("faces in place of the map are as large as the room allows, and never too small to see", () => {
  assert.deepEqual([largeGrid(1200, 700, 1), largeGrid(1200, 700, 2), largeGrid(1200, 700, 4), largeGrid(1200, 700, 9)], [{ columns: 1, places: 1 }, { columns: 1, places: 2 }, { columns: 2, places: 4 }, { columns: 3, places: 9 }]);
  const crowd = largeGrid(1200, 700, 60); assert.ok(crowd.places < 60 && crowd.places >= 20);
  assert.equal(largeGrid(350, 600, 4).columns, 1);
});

test("short conversation tools are limited to low landscape phones", async () => {
  const { isShortPhoneLandscape } = await import("./frameRoom");
  assert.equal(isShortPhoneLandscape({phone:true,low:true},667,375),true);
  assert.equal(isShortPhoneLandscape({phone:true,low:true},320,650),false);
  assert.equal(isShortPhoneLandscape({phone:true,low:false},390,844),false);
  assert.equal(isShortPhoneLandscape({phone:false,low:true},844,390),false);
});


test("compact phone tools cover tight low portraits while preserving usual phones and desktop", async () => {
  const { hasCompactPhoneTools } = await import("./frameRoom");
  for (const [width,height] of [[320,650],[360,740],[667,375]]) assert.equal(hasCompactPhoneTools(frameRoom(width,height,125),width,height),true);
  for (const [width,height] of [[390,844],[1440,900],[844,390]]) assert.equal(hasCompactPhoneTools(frameRoom(width,height,125),width,height),false);
});

test("short phone talk actions are unavailable after a room connection is lost or taken over", async () => {
  const { shortPhoneTalkActionsAvailable } = await import("./shortPhoneTalkTools");
  for (const state of ["fine","weak"] as const) assert.equal(shortPhoneTalkActionsAvailable(true,state),true);
  for (const state of ["lost","elsewhere"] as const) assert.equal(shortPhoneTalkActionsAvailable(true,state),false);
  assert.equal(shortPhoneTalkActionsAvailable(false,"fine"),false);
});
