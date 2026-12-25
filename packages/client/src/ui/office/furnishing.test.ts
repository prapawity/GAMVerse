import assert from "node:assert/strict";
import test from "node:test";
import { PROP_SETS } from "@gammyverse/shared";
import { EMPTY_HAND, readySetInHand } from "../editing/placeSet";
import { MODIFY_PROPS_CATEGORIES } from "../modifyPropsCategories";
import { speak } from "../frame/said";
import { furnishOf, KINDS, pictureAsset, setOfThing, thingsOf, type FurnishSource } from "./furnishing";
import { en } from "./testOffice";

const say: FurnishSource["speak"] = (said) => speak(en, said), things = (kind: string, find = "") => thingsOf({ kind, find, speak: say });
const editor = { canUndo: true, canRedo: false, dirty: false, saving: false, problem: null, note: null };
const furnish = (part: Partial<FurnishSource>) => furnishOf({ room: "", kind: "all", find: "", things: [], inHand: EMPTY_HAND, picked: null, editor, refused: null, words: { notSaved: "not saved", nothingNew: "nothing new" }, speak: say, ...part });

test("every kind of the catalog has its place, and none of them is empty", () => {
  assert.deepEqual(KINDS.flatMap(({ of }) => of ? [of] : []).sort(), [...MODIFY_PROPS_CATEGORIES].sort());
  for (const { id } of KINDS) assert.ok(things(id).length > 0, id);
});

test("everything of all kinds together is what \"all\" shows", () => {
  const each = KINDS.filter(({ of }) => of !== null).reduce((sum, { id }) => sum + things(id).length, 0);
  assert.equal(things("all").length, each);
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
