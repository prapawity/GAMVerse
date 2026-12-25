import assert from "node:assert/strict";
import test from "node:test";
import { nameRectsOverlap, type NameRect } from "../people/nameLayout";
import { arrangeEyeLevelNames, NAMES_NEAR_M, namesWorthShowing, type EyeLevelName } from "./eyeLevelNames";

const SCREEN = { widthPx: 1440, heightPx: 900 };
/** Somebody whose head begins at `headTopPx`; a head is as high as the figure is near. */
const person = (sessionId: string, xPx: number, distanceM: number, more: Partial<EyeLevelName> = {}): EyeLevelName => {
  const size = 900 / distanceM, headTopPx = more.headTopPx ?? 450 - size * 0.25;
  return { sessionId, text: sessionId, xPx, topPx: headTopPx - 40, widthPx: 140, heightPx: 34, local: false, speaking: false, handRaised: false, distanceM, headTopPx, chinPx: 450 + size * 0.3, seated: false, ...more };
};
const placed = (people: EyeLevelName[], signs: NameRect[] = []) => new Map(arrangeEyeLevelNames(people, SCREEN, signs).map((name) => [name.sessionId, name]));

test("near people all have a name; of a far crowd only the nearest two and whoever one looks at", () => {
  const crowd = Array.from({ length: 12 }, (_, i) => person(`far-${i}`, 100 + i * 110, 12 + i)), near = [person("a", 300, 3), person("b", 900, NAMES_NEAR_M)];
  const shown = namesWorthShowing([...crowd, ...near], SCREEN).map((name) => name.sessionId);
  assert.deepEqual(shown.slice(0, 4), ["a", "b", "far-0", "far-1"]);
  assert.equal(shown.length, 5);
  assert.ok(Math.abs(crowd.find((name) => name.sessionId === shown[4])!.xPx - 720) <= 60, "the one in the middle");
});

test("somebody far away who speaks or raises a hand is named too", () => {
  const crowd = [person("one", 100, 10), person("two", 300, 11), person("three", 1300, 20, { speaking: true }), person("four", 1200, 21, { handRaised: true }), person("five", 1100, 22)];
  assert.deepEqual(namesWorthShowing(crowd, SCREEN).map((name) => name.sessionId), ["one", "two", "three", "four"]);
});

test("nobody's name lies over a door sign or over another name", () => {
  const sign = { leftPx: 620, topPx: 260, widthPx: 220, heightPx: 90 }, people = [person("a", 700, 6, { headTopPx: 340 }), person("b", 760, 6.5, { headTopPx: 345 }), person("c", 730, 7, { headTopPx: 350 }), person("d", 1000, 9), person("e", 1010, 12)];
  const names = [...placed(people, [sign]).values()];
  assert.ok(names.length >= 4, `${names.length}`);
  for (const name of names) { assert.equal(nameRectsOverlap(name, sign, 0), false, name.sessionId); for (const other of names) if (other !== name) assert.equal(nameRectsOverlap(name, other, 0), false, `${name.sessionId} ${other.sessionId}`); }
  assert.ok(names.some((name) => name.sessionId === "a"), "the nearest comes first");
});

test("across a table and right before the eyes the face stays free", () => {
  const seated = person("seated", 700, 2.5, { seated: true }), close = person("close", 400, 1.2, { headTopPx: 60, chinPx: 560 }), names = placed([seated, close]);
  assert.ok(names.get("seated")!.topPx >= seated.chinPx, "under the chin");
  assert.ok(names.get("close")!.topPx >= close.chinPx);
  assert.ok(placed([person("standing", 700, 5)]).get("standing")!.topPx < 450, "farther away over the head");
});

test("a name stays out of the panels: under those on top, over the lower bar and the buttons at the right", () => {
  const giant = { headTopPx: -200, chinPx: 1200 }, left = placed([person("left", 500, 0.8, giant)]).get("left")!, right = placed([person("right", 1330, 0.8, giant)]).get("right")!;
  assert.ok(left.topPx + left.heightPx <= 720);
  assert.ok(right.topPx + right.heightPx <= 900 - 316, `${right.topPx}`);
  assert.ok(right.leftPx + right.widthPx <= SCREEN.widthPx);
  const two = placed([person("one", 1300, 0.8, giant), person("two", 1310, 0.9, giant)]);
  assert.equal(two.size, 2, "two of them have a row each");
});

test("a name that had to float higher keeps a line down to its head", () => {
  const front = person("front", 700, 4, { headTopPx: 420, chinPx: 520 }), behind = person("behind", 712, 5, { headTopPx: 420, chinPx: 515 }), third = person("third", 724, 6, { headTopPx: 420, chinPx: 510 }), names = placed([front, behind, third]);
  assert.equal(names.get("front")!.line, undefined);
  const lifted = [...names.values()].find((name) => name.line)!;
  assert.ok(lifted, "one of them was lifted");
  assert.equal(lifted.line!.fromPx, lifted.topPx + lifted.heightPx);
  assert.ok(lifted.line!.toPx > lifted.line!.fromPx && lifted.line!.xPx > lifted.leftPx && lifted.line!.xPx < lifted.leftPx + lifted.widthPx);
});
