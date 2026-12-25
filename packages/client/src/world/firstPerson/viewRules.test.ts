import assert from "node:assert/strict";
import test from "node:test";
import { atOwnEyes, eyeHeightM, insideSomebody, stanceOf } from "./eyes";
import { skyMood } from "./skyMood";
import { firstPersonShows, leftButtonDoes, nameHeightM, viewKeyAction, type FirstPersonScene, type ViewKey, type ViewKeyState } from "./viewRules";

const STANDING: FirstPersonScene = { firstPerson: true, editing: false, map2d: false, gliding: false, atEyes: true, stance: "standing", toy: false };

test("the hands are empty until somebody takes a toy", () => {
  assert.deepEqual(firstPersonShows(STANDING), { backdrop: true, roofs: true, ownBody: false, hands: true, toy: false, bigNames: true });
  assert.equal(firstPersonShows({ ...STANDING, toy: true }).toy, true);
  assert.equal(leftButtonDoes(false), "turn");
  assert.equal(leftButtonDoes(true), "play");
});

test("on the way down the own body is seen, the houses are open and the sky is already there", () => {
  const way = firstPersonShows({ ...STANDING, gliding: true, atEyes: false });
  assert.deepEqual(way, { backdrop: true, roofs: false, ownBody: true, hands: false, toy: false, bigNames: true });
  const back = firstPersonShows({ ...STANDING, firstPerson: false, gliding: true, atEyes: false });
  assert.equal(back.ownBody, true);
  assert.equal(back.backdrop, true);
  assert.equal(firstPersonShows({ ...STANDING, firstPerson: false, atEyes: false }).backdrop, false);
});

test("nobody holds hands up while driving or lying down, and no map or editor shows the view", () => {
  for (const stance of ["driving", "lying"] as const) assert.equal(firstPersonShows({ ...STANDING, stance, toy: true }).hands || firstPersonShows({ ...STANDING, stance, toy: true }).toy, false, stance);
  assert.equal(firstPersonShows({ ...STANDING, stance: "sitting" }).hands, true);
  for (const elsewhere of [{ editing: true }, { map2d: true }]) {
    const shows = firstPersonShows({ ...STANDING, ...elsewhere });
    assert.deepEqual(shows, { backdrop: false, roofs: false, ownBody: true, hands: false, toy: false, bigNames: false });
  }
});

const press = (code: string, extra: Partial<ViewKey> = {}): ViewKey => ({ code, key: code.replace("Key", "").toLowerCase(), repeat: false, typing: false, dialogOpen: false, handled: false, ...extra });
const VIEW: ViewKeyState = { firstPerson: true, toyBoxOpen: false, map2d: false, editing: false, paused: false }, ABOVE = { ...VIEW, firstPerson: false };

test("V changes the view, Escape only leaves it", () => {
  assert.equal(viewKeyAction(press("KeyV"), ABOVE), "toggle-view");
  assert.equal(viewKeyAction(press("KeyV"), VIEW), "toggle-view");
  assert.equal(viewKeyAction(press("Escape"), VIEW), "leave-view");
  assert.equal(viewKeyAction(press("Escape"), ABOVE), null);
  assert.equal(viewKeyAction(press("KeyV"), { ...ABOVE, map2d: true }), null, "the 2D map has no eyes");
});

test("Escape closes what lies on top first", () => {
  assert.equal(viewKeyAction(press("Escape"), { ...VIEW, toyBoxOpen: true }), "close-toys");
  assert.equal(viewKeyAction(press("Escape", { dialogOpen: true }), VIEW), null);
  assert.equal(viewKeyAction(press("Escape", { handled: true }), VIEW), null);
});

test("keys do nothing while somebody types in the chat, edits or is away", () => {
  for (const code of ["KeyV", "KeyB", "Escape"]) {
    assert.equal(viewKeyAction(press(code, { typing: true }), VIEW), null, code);
    assert.equal(viewKeyAction(press(code, { repeat: true }), VIEW), null, code);
    assert.equal(viewKeyAction(press(code), { ...VIEW, editing: true }), null, code);
    assert.equal(viewKeyAction(press(code), { ...VIEW, paused: true }), null, code);
  }
  assert.equal(viewKeyAction(press("KeyB"), VIEW), "toggle-toys");
  assert.equal(viewKeyAction(press("KeyB"), ABOVE), null);
});

test("the eyes are where the body is", () => {
  assert.equal(stanceOf({ driving: true, lying: false, seated: true }), "driving");
  assert.equal(stanceOf({ driving: false, lying: true, seated: true }), "lying");
  assert.equal(stanceOf({ driving: false, lying: false, seated: true }), "sitting");
  assert.ok(eyeHeightM("lying") < eyeHeightM("sitting") && eyeHeightM("sitting") < eyeHeightM("standing"));
  assert.ok(eyeHeightM("standing") > 1 && eyeHeightM("standing") < 1.5, "over the eyes of the figures and under their hair");
  assert.ok(eyeHeightM("driving", 1.6) > 1.6, "over the roof of a car");
  assert.ok(eyeHeightM("driving", 0.3) >= eyeHeightM("standing"), "on a skateboard one does not sink");
  assert.ok(eyeHeightM("driving", 30) < 4);
});

test("one never looks out of somebody's head", () => {
  const eye = { x: 0, y: 1.3, z: 0 };
  assert.equal(insideSomebody(eye, { x: 0.3, y: 0, z: 0.2 }), true);
  assert.equal(insideSomebody(eye, { x: 0.8, y: 0, z: 0.4 }), false);
  assert.equal(insideSomebody(eye, { x: 0.1, y: -4, z: 0 }), false, "somebody far below on another terrace");
  assert.equal(atOwnEyes({ x: 0, y: 1.4, z: 0.2 }, eye), true);
  assert.equal(atOwnEyes({ x: 0, y: 4, z: 5 }, eye), false);
});

test("a name leaves the panels at the top and goes under the chin of somebody near", () => {
  assert.equal(nameHeightM(1.7, 0), 1.7);
  assert.ok(nameHeightM(1.7, 0.7) < 0.6);
});

test("the evening follows the look of the app", () => {
  assert.equal(skyMood("app", true), "day");
  assert.equal(skyMood("light", true), "day");
  assert.equal(skyMood("dark", false), "evening");
  assert.equal(skyMood("evening", false), "evening");
  assert.equal(skyMood("system", true), "evening");
  assert.equal(skyMood("system", false), "day");
  assert.equal(skyMood(undefined, true), "day");
});
