import assert from "node:assert/strict";
import test from "node:test";
import { KENNEY_BLASTER_IDS } from "@gammyverse/shared";
import { boxModelFor, sculptedGrid } from "../../assets/boxModels/boxModels";
import { OwnToy } from "./ownToy";
import { TOYS } from "./toyNames";
import { sidePicture } from "./toyPicture";
import { VIEW_LABELS } from "./viewLabels";
import { WORLD_LABELS } from "../worldLabels";

const [FIRST, SECOND] = KENNEY_BLASTER_IDS as unknown as readonly [typeof KENNEY_BLASTER_IDS[number], typeof KENNEY_BLASTER_IDS[number]];

test("the office hears of every toy that is taken and of the empty hand afterwards", () => {
  const told: string[] = [], own = new OwnToy((toy) => told.push(toy));
  assert.equal(own.current, "", "the hand is empty at first");
  own.putAway();
  assert.deepEqual(told, [], "nothing to say about an empty hand");
  own.take(FIRST);
  own.take(FIRST);
  own.take(SECOND);
  own.putAway();
  assert.deepEqual(told, [FIRST, FIRST, SECOND, ""]);
  assert.equal(own.current, "");
});

test("after a new connection the office hears of the toy once more", () => {
  const told: string[] = [], own = new OwnToy((toy) => told.push(toy));
  own.seenAs(null);
  own.seenAs("first");
  own.take(FIRST);
  own.seenAs("first");
  own.seenAs(null);
  assert.deepEqual(told, [FIRST]);
  own.seenAs("second");
  own.seenAs("second");
  assert.deepEqual(told, [FIRST, FIRST]);
  own.putAway();
  own.seenAs("third");
  assert.deepEqual(told, [FIRST, FIRST, ""], "an empty hand is what a new connection means anyway");
});

test("the box holds every toy once, under a plain name of its own, blasters last", () => {
  assert.deepEqual(TOYS.map((toy) => toy.id).sort(), [...KENNEY_BLASTER_IDS].sort());
  for (const language of ["th", "en"] as const) {
    const names = TOYS.map((toy) => toy.name[language]);
    assert.equal(new Set(names).size, TOYS.length, language);
    assert.ok(names.every((name) => !/another|undefined|saber|katana|weapon|อีกชิ้น|อาวุธ/i.test(name)), names.join());
    assert.ok(names.every((name) => /[ก-๙]/.test(name) === (language === "th")), names.join());
  }
  const firstBlaster = TOYS.findIndex((toy) => toy.id.startsWith("blaster-"));
  assert.ok(firstBlaster > 0 && TOYS.slice(firstBlaster).every((toy) => toy.id.startsWith("blaster-")));
});

test("a toy is shown from its long side, with a dark line around it and nothing cut off", () => {
  for (const { id } of TOYS) {
    const model = boxModelFor(id);
    assert.ok(model, id);
    const { width, height, data } = sidePicture(sculptedGrid(model!)), alpha = (x: number, y: number) => data[(y * width + x) * 4 + 3]!;
    assert.ok(width >= height * 0.9 || id === "weapon-bow", `${id}: ${width} x ${height}`);
    let filled = 0;
    for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) {
      if (!alpha(x, y)) continue;
      filled += 1;
      const at = (y * width + x) * 4, isLine = data[at] === 0x3a && data[at + 1] === 0x3f && data[at + 2] === 0x4a;
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) assert.ok(isLine, `${id}: only the line touches the edge`);
    }
    assert.ok(filled > 20, `${id}: ${filled}`);
  }
});

test("the words of the view and of the map say the same things in both languages", () => {
  for (const words of [VIEW_LABELS, WORLD_LABELS]) {
    assert.deepEqual(Object.keys(words.th), Object.keys(words.en));
    assert.ok(Object.values(words.th).every((word) => /[ก-๙]/.test(word)) && Object.values(words.en).every((word) => !/[ก-๙]/.test(word)));
  }
});
