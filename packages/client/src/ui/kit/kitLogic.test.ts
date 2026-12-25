import assert from "node:assert/strict";
import test from "node:test";
import { barFit } from "./barFit";
import { barLook, barWord } from "./barLook";
import { pressCloses, swallowPress } from "./closingPress";
import { EscapeStack } from "./escape";
import { focusAfterClosing, nextInRow, tabStop } from "./focusOrder";
import { badgeText, foundParts } from "./found";
import { keepEntry, pageStarts, pageView, type RowBox } from "./paging";

const rows = (count: number, heightPx: number, gapPx = 0): RowBox[] => Array.from({ length: count }, (_, i) => ({ top: i * (heightPx + gapPx), bottom: i * (heightPx + gapPx) + heightPx }));

test("a page holds only whole rows", () => {
  assert.deepEqual(pageStarts(rows(10, 60, 4), 260), [0, 4, 8]);
  assert.deepEqual(pageStarts(rows(4, 60, 4), 252), [0]);
  assert.deepEqual(pageStarts([], 100), [0]);
});

test("rows of different height, and one that is taller than the room", () => {
  assert.deepEqual(pageStarts([{ top: 0, bottom: 50 }, { top: 50, bottom: 400 }, { top: 400, bottom: 450 }, { top: 450, bottom: 500 }], 120), [0, 1, 2]);
});

test("tiles of one line stay on one page", () => {
  const tiles = Array.from({ length: 8 }, (_, i) => ({ top: Math.floor(i / 2) * 100, bottom: Math.floor(i / 2) * 100 + (i % 2 ? 95 : 90) }));
  assert.deepEqual(pageStarts(tiles, 192), [0, 2, 4, 6]);
  assert.deepEqual(pageStarts(tiles, 200), [0, 4]);
});

test("after the window has changed the reader still sees the same entry", () => {
  assert.deepEqual(pageView([0, 4, 8], 10, 0), { page: 0, pages: 3, from: 0, to: 4, all: 10 });
  assert.deepEqual(pageView([0, 4, 8], 10, 9), { page: 2, pages: 3, from: 8, to: 10, all: 10 });
  assert.equal(pageView([0, 3, 6, 9], 10, 8).page, 2);
  assert.equal(pageView([0], 3, 8).page, 0);
});

test("the chosen row comes into view when it is chosen, opens or closes, and lets the reader turn away", () => {
  const closed = keepEntry(null, { id: "manee", heightPx: 60 });
  assert.equal(closed?.holds, true);
  const away = { ...closed!, holds: false };
  assert.equal(keepEntry(away, { id: "manee", heightPx: 60.4 })?.holds, false, "the reader has turned the page");
  assert.equal(keepEntry(away, { id: "manee", heightPx: 220 })?.holds, true, "it has opened");
  assert.equal(keepEntry(away, { id: "kamon", heightPx: 60 })?.holds, true, "somebody else");
  assert.equal(keepEntry(closed, null), null);
  // The last row of a page opens, becomes taller and falls onto the next page; that page is shown.
  const open = rows(10, 60, 4).map((row, at) => at < 3 ? row : { top: row.top + (at > 3 ? 160 : 0), bottom: row.bottom + 160 });
  assert.deepEqual(pageView(pageStarts(open, 260), 10, 3), { page: 1, pages: 4, from: 3, to: 4, all: 10 });
});

test("arrow keys walk in a circle past what cannot be used", () => {
  assert.equal(nextInRow("ArrowRight", 0, [true, false, true]), 2);
  assert.equal(nextInRow("ArrowDown", 2, [true, false, true]), 0);
  assert.equal(nextInRow("ArrowLeft", 0, [true, false, true]), 2);
  assert.equal(nextInRow("End", 0, [true, true, false]), 1);
  assert.equal(nextInRow("a", 0, [true, true]), null);
  assert.equal(nextInRow("ArrowRight", 0, [false, false]), null);
  assert.equal(tabStop(-1, [false, true, true]), 1);
  assert.equal(tabStop(2, [false, true, true]), 2);
});

test("the focus returns to the opener, but never away from what the person pressed meanwhile", () => {
  assert.equal(focusAfterClosing({ inPanel: true, onNothing: false }, true), "opener");
  assert.equal(focusAfterClosing({ inPanel: false, onNothing: true }, true), "opener");
  assert.equal(focusAfterClosing({ inPanel: false, onNothing: false }, true), "leave");
  assert.equal(focusAfterClosing({ inPanel: true, onNothing: false }, false), "leave");
});

test("Esc closes only what was opened last", () => {
  const stack = new EscapeStack(), closed: string[] = [];
  const press = (more = {}) => { let used = 0; stack.press({ key: "Escape", defaultPrevented: false, preventDefault: () => { used += 1; }, stopPropagation: () => { used += 1; }, ...more }); return used; };
  assert.equal(press(), 0);
  stack.add(() => closed.push("panel"));
  const gone = stack.add(() => closed.push("question"));
  assert.equal(press(), 2);
  gone();
  press();
  press({ key: "a" });
  press({ defaultPrevented: true });
  press({ isComposing: true });
  assert.deepEqual(closed, ["question", "panel"]);
});

test("a press closes on free ground only", () => {
  const on = (matches: boolean) => ({ closest: () => matches ? ({} as Element) : null }) as unknown as Parameters<typeof pressCloses>[0];
  assert.equal(pressCloses(on(false), false), true);
  assert.equal(pressCloses(on(true), false), false);
  assert.equal(pressCloses(on(false), true), false);
});

test("the closing press reaches nobody else, the next one does", () => {
  const page = new EventTarget(), seen: string[] = [];
  let letGo = () => {};
  swallowPress(page, (work) => { letGo = work; });
  for (const type of ["pointerdown", "mousedown", "pointerup", "click"]) page.addEventListener(type, () => seen.push(type));
  for (const type of ["mousedown", "pointerup", "click"]) page.dispatchEvent(new Event(type, { cancelable: true }));
  letGo();
  assert.deepEqual(seen, []);
  for (const type of ["pointerdown", "mousedown", "pointerup", "click"]) page.dispatchEvent(new Event(type));
  assert.deepEqual(seen, ["pointerdown", "mousedown", "pointerup", "click"]);
});

test("a press that ended outside the window does not cost the next one", () => {
  const page = new EventTarget(), seen: string[] = [];
  swallowPress(page, () => {});
  page.addEventListener("pointerdown", () => seen.push("down"));
  page.addEventListener("click", () => seen.push("click"));
  page.dispatchEvent(new Event("pointerdown"));
  page.dispatchEvent(new Event("click"));
  assert.deepEqual(seen, ["down", "click"]);
});

test("the bar never looks live when nobody can hear", () => {
  assert.equal(barLook("on").look, "live");
  for (const state of ["off", "blocked", "lost"] as const) assert.notEqual(barLook(state).look, "live", state);
  const words = { off: "Turn on mic", on: "Turn off mic", blocked: "Mic blocked" };
  assert.deepEqual((["off", "on", "blocked", "lost"] as const).map((state) => barWord(state, words)), ["Turn on mic", "Turn off mic", "Mic blocked", "Turn off mic"]);
  const looks = (["off", "on", "blocked", "lost"] as const).map((state) => { const { crossed, mark } = barLook(state); return `${crossed} ${mark}`; });
  assert.equal(new Set(looks).size, 4, "each state differs in its picture, not only in its colour");
});

test("what was searched for is marked in the name", () => {
  assert.deepEqual(foundParts("วิชัย ทองดี", "วิ"), [{ text: "วิ", found: true }, { text: "ชัย ทองดี", found: false }]);
  assert.deepEqual(foundParts("Manee Rakrian", " rak "), [{ text: "Manee ", found: false }, { text: "Rak", found: true }, { text: "rian", found: false }]);
  assert.deepEqual(foundParts("Manee", ""), [{ text: "Manee", found: false }]);
  assert.deepEqual(foundParts("วิชัย ทองดี", "ทองดี วิชัย").map((part) => part.found), [true, false, true], "every word that was typed");
  assert.deepEqual([0, -1, Number.NaN, 3, 99, 140].map(badgeText), [null, null, null, "3", "99", "99+"]);
});

test("the bar gives up size with large letters, but its letters never get smaller than normal", () => {
  assert.equal(barFit(1280, 1100, 1.5), 1, "it fits");
  assert.equal(barFit(1280, 1600, 1.5), 0.8);
  assert.equal(barFit(1064, 1314, 1.5, 64), 0.8, "the gaps between the buttons keep their size");
  assert.equal(barFit(1000, 1700, 1.5), 1 / 1.5, "the rest goes into a second line");
  assert.equal(barFit(1000, 1200, 1), 1);
  assert.equal(barFit(0, 1200, 1.5), 1, "not on the screen yet");
});
