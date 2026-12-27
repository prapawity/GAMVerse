import assert from "node:assert/strict";
import test from "node:test";
import { EMPTY_STATE } from "../frame/look/emptyState";
import { placeSteps, steps } from "../frame/nextStep";
import { speak } from "../frame/said";
import type { ShareView } from "../media/share/shareView";
import { ownScreen, shareMatter } from "./ownShare";
import { en } from "./testOffice";

const surface = { kind: "tab", name: null } as const, eve = { username: "eve", name: "Eve" }, say = (said: Parameters<typeof speak>[1]) => speak(en, said);
const shown = (view: ShareView) => { const matter = shareMatter(view, say); if (!matter) return null; const step = steps({ ...EMPTY_STATE, matters: [matter] })[0]!; return [say(step.text), step.main?.wish, ...(step.others ?? []).map((act) => act.wish)]; };

test("the question about a screen has both answers, and after the end one can share again", () => {
  assert.deepEqual(shown({ state: "asking", surface, people: [eve] }), ["Sharing paused. Allow Eve to view your screen?", ["ownScreen", "show"], ["ownScreen", "stop"]]);
  assert.deepEqual(shown({ state: "on", surface, unseenBy: [eve] }), ["Eve joined and cannot see your screen yet.", ["ownScreen", "show"], ["ownScreen", "stop"]]);
  assert.deepEqual(shown({ state: "ended" })?.slice(1), [["ownScreen", "again"], ["ownScreen", "close"]]);
  assert.deepEqual([shown({ state: "off" }), shown({ state: "on", surface, unseenBy: [] })], [null, null]);
});

test("a question stands on the map also without a talk; another person makes it another question", () => {
  const matter = (person: typeof eve) => shareMatter({ state: "asking", surface, people: [person] }, say)!, all = steps({ ...EMPTY_STATE, matters: [matter(eve)] });
  assert.equal(placeSteps(all, EMPTY_STATE, false).card?.id, "ownShare asking eve");
  assert.notEqual(steps({ ...EMPTY_STATE, matters: [matter({ username: "bob", name: "Bob" })] })[0]!.id, all[0]!.id);
});

test("a voice line that does not work is said before the pause that comes from it", () => {
  const pause = shareMatter({ state: "paused", why: "line", surface }, say)!, all = steps({ ...EMPTY_STATE, matters: [pause, { kind: "news", id: "voiceLost", icon: "line", text: ["voiceLine.reconnecting"] }] });
  assert.deepEqual(all.slice(0, 2).map((step) => step.id), ["news voiceLost", "shareNews paused"]);
});

test("the small picture says what goes out, or that it is paused", () => {
  assert.equal(say(ownScreen({ state: "on", surface, unseenBy: [eve] }, false, say)!.said!), "You are sharing one browser tab");
  assert.deepEqual(ownScreen({ state: "paused", why: "alone", surface }, false, say), { said: ["shareLine.titlePaused"] });
  assert.deepEqual([ownScreen({ state: "off" }, false, say), ownScreen({ state: "off" }, true, say)], [null, {}]);
});
