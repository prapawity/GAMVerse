import assert from "node:assert/strict";
import test from "node:test";
import { PROP_SETS, ROOM_PROP_CATALOG, isTemplatePropAsset } from "@gammyverse/shared";
import { EMPTY_HAND, readySetInHand } from "../editing/placeSet";
import { speak } from "../frame/said";
import { furnishOf, KINDS, lineIn, nextColour, offeredThings, pictureAsset, setOfThing, thingsOf, type FurnishSource } from "./furnishing";
import { en } from "./testOffice";

const say: FurnishSource["speak"] = (said) => speak(en, said), things = (kind: string, find = "") => thingsOf({ kind, find, language: "en", speak: say });
const editor = { canUndo: true, canRedo: false, dirty: false, saving: false, problem: null, note: null };
const furnish = (part: Partial<FurnishSource>) => furnishOf({ room: "", language: "en", kind: "all", find: "", things: [], inHand: EMPTY_HAND, picked: null, editor, refused: null, words: { notSaved: "not saved", nothingNew: "nothing new" }, speak: say, ...part });

test("every group of the catalog has its kind, and no kind is empty", () => {
  const groups = KINDS.flatMap(({ groups }): readonly string[] => groups);
  assert.equal(new Set(groups).size, groups.length, "no group stands in two kinds");
  assert.deepEqual([...new Set(offeredThings.map(({ group }) => group ?? ""))].filter((group) => !groups.includes(group)), []);
  for (const { id } of KINDS) assert.ok(things(id).length > 0, id);
});

test("everything of all kinds together is what \"all\" shows", () => {
  const each = KINDS.filter(({ groups }) => groups.length > 0).reduce((sum, { id }) => sum + things(id).length, 0);
  assert.equal(things("all").length, each);
});

test("one thing in many colours is one line, and each of its colours can be had", () => {
  assert.ok(things("all").length < offeredThings.length, "colour families share rows within the template-used selection");
  const line = things("seats").find(({ colours }) => colours !== undefined)!;
  assert.ok(line, "the template-used shelf still contains a seat colour family");
  const count = Number.parseInt(line.colours!, 10), seen = new Set<string>();
  for (let asset = line.id; !seen.has(asset); asset = nextColour(asset)!) { seen.add(asset); assert.equal(lineIn(things("seats"), asset), line.id); }
  assert.equal(seen.size, count);
  const reached = new Set(things("all").flatMap(({ id }) => { const all = [id]; for (let next = nextColour(id); next && next !== id; next = nextColour(next)) all.push(next); return all; }));
  assert.equal(reached.size, offeredThings.length, "nothing is lost");
});

test("the placement shelf excludes assets unused by templates and retains saved catalog entries", () => {
  assert.ok(offeredThings.length > 0);
  for (const item of offeredThings) assert.equal(isTemplatePropAsset(item.asset), true, item.asset);
  const hidden = ROOM_PROP_CATALOG.find(item => !isTemplatePropAsset(item.asset));
  assert.ok(hidden);
  assert.equal(offeredThings.some(item => item.asset === hidden.asset), false);
  assert.ok(ROOM_PROP_CATALOG.includes(hidden));
});

test("the thing in the hand says its colour, and a colour that was searched keeps its line", () => {
  const second = nextColour(things("seats")[0].id)!, found = things("all", second), now = furnish({ inHand: { ...EMPTY_HAND, asset: second }, things: found });
  assert.equal(now.placing, found.find(({ id }) => lineIn(found, second) === id)?.id);
  assert.equal(furnish({ inHand: { ...EMPTY_HAND, asset: second }, things: things("seats") }).placing, things("seats")[0].id, "the line stays chosen in every colour");
  assert.deepEqual([now.hand?.moreColours, now.hand?.name], [true, offeredThings.find(({ asset }) => asset === second)!.label]);
  assert.equal(furnish({ inHand: readySetInHand(PROP_SETS[0].id, 0) }).hand, null);
});

test("typing looks through all kinds and the ready sets", () => {
  assert.ok(things("food", "sofa").length > 0);
  assert.equal(things("food", "lounge corner")[0].id, "set:lounge");
  assert.deepEqual(things("all", "no such thing at all"), []);
});

test("a set in the hand can be turned and shows its first thing", () => {
  const inHand = readySetInHand(PROP_SETS[0].id, 1), now = furnish({ inHand });
  assert.deepEqual([now.placing, now.turnsInHand, setOfThing(now.placing!), pictureAsset(now.placing!)], [`set:${PROP_SETS[0].id}`, true, PROP_SETS[0].id, PROP_SETS[0].items[0].asset]);
  assert.equal(furnish({}).turnsInHand, false);
});

test("a save that did not work is said before a thing that does not fit", () => {
  assert.equal(furnish({ editor: { ...editor, problem: { text: "offline" } }, refused: "wall" }).problem, "offline");
  assert.equal(furnish({ refused: "wall" }).problem, "wall");
  assert.deepEqual([furnish({}).note, furnish({ editor: { ...editor, dirty: true } }).note], ["nothing new", "not saved"]);
});

test("nothing is undone while it is being saved", () => assert.equal(furnish({ editor: { ...editor, saving: true } }).canUndo, false));
