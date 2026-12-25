import assert from "node:assert/strict";
import test from "node:test";
import { eyeHeightM, inOwnHead, insideSomebody, stanceOf, stepBackM } from "./eyes";
import { skyMood } from "./skyMood";
import { firstPersonShows, handsInSight, leftButtonDoes, seesHorizon, viewKeyAction, type FirstPersonScene, type ViewKey, type ViewKeyState } from "./viewRules";

const STANDING: FirstPersonScene = { firstPerson: true, editing: false, map2d: false, glide: null, inHead: true, stance: "standing", toy: false, horizon: false }, ABOVE_MAP = { ...STANDING, firstPerson: false, inHead: false };

test("the hands are empty until somebody takes a toy", () => {
  assert.deepEqual(firstPersonShows(STANDING), { backdrop: true, roofs: 1, ownBody: false, hands: true, toy: false, bigNames: true, wallsHideNames: true });
  assert.equal(firstPersonShows({ ...STANDING, toy: true }).toy, true);
  assert.equal(leftButtonDoes(false), "turn");
  assert.equal(leftButtonDoes(true), "play");
});

test("on the way down the own body is seen, the sky is there, and names behind walls are gone from the start", () => {
  assert.deepEqual(firstPersonShows({ ...STANDING, glide: 0.2, inHead: false }), { backdrop: true, roofs: 0, ownBody: true, hands: false, toy: false, bigNames: true, wallsHideNames: true });
  assert.equal(firstPersonShows({ ...STANDING, glide: 0.95 }).ownBody, false, "never through the own face");
});

test("the roofs close softly in the last part of the way down and open first on the way back", () => {
  const down = [0, 0.5, 0.7, 0.85, 1].map((glide) => firstPersonShows({ ...STANDING, glide }).roofs), up = [0, 0.15, 0.3, 0.6].map((glide) => firstPersonShows({ ...ABOVE_MAP, glide }).roofs);
  assert.deepEqual(down.map((share) => +share.toFixed(2)), [0, 0, 0, 0.5, 1]);
  assert.deepEqual(up.map((share) => +share.toFixed(2)), [1, 0.5, 0, 0]);
  assert.equal(firstPersonShows(ABOVE_MAP).roofs, 0, "from above one looks into the rooms");
});

test("on the way back nobody looks out of their own head", () => {
  assert.equal(firstPersonShows({ ...ABOVE_MAP, glide: 0, inHead: true }).ownBody, false);
  assert.equal(firstPersonShows({ ...ABOVE_MAP, glide: 0.6 }).ownBody, true);
  assert.equal(firstPersonShows({ ...ABOVE_MAP, inHead: true }).ownBody, true, "a near map camera alone hides nobody");
});

test("sky and hills belong to the map view as well, when its camera is low enough to see them", () => {
  assert.equal(firstPersonShows(ABOVE_MAP).backdrop, false);
  assert.equal(firstPersonShows({ ...ABOVE_MAP, horizon: true }).backdrop, true);
  assert.equal(firstPersonShows({ ...ABOVE_MAP, horizon: true, editing: true }).backdrop, false);
  assert.equal(seesHorizon((60 * Math.PI) / 180, 38), false, "from high above");
  assert.equal(seesHorizon((15 * Math.PI) / 180, 38), true);
});

test("nobody holds hands up while driving or lying down, and no map or editor shows the view", () => {
  for (const stance of ["driving", "lying"] as const) assert.equal(firstPersonShows({ ...STANDING, stance, toy: true }).hands || firstPersonShows({ ...STANDING, stance, toy: true }).toy, false, stance);
  assert.equal(firstPersonShows({ ...STANDING, stance: "sitting" }).hands, true);
  for (const elsewhere of [{ editing: true }, { map2d: true }]) {
    const shows = firstPersonShows({ ...STANDING, ...elsewhere });
    assert.deepEqual(shows, { backdrop: false, roofs: 0, ownBody: true, hands: false, toy: false, bigNames: false, wallsHideNames: false });
  }
});

test("resting hands stay at the body: they are gone when one looks up, down or away from the table", () => {
  const look = (pitchDeg: number, fromTableDeg: number | null = null, gesturing = false) => handsInSight({ pitchRad: (pitchDeg * Math.PI) / 180, fromTableRad: fromTableDeg === null ? null : (fromTableDeg * Math.PI) / 180, gesturing });
  assert.deepEqual([look(-6), look(25), look(-40), look(-20, 30), look(-20, 60)], [true, false, false, true, false]);
  assert.equal(look(40, null, true), true, "a wave is always seen");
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
  assert.equal(inOwnHead({ x: 0, y: 1.4, z: 0.2 }, eye), true);
  assert.equal(inOwnHead({ x: 0, y: 4, z: 5 }, eye), false);
  assert.equal(inOwnHead({ x: 0, y: 1.3, z: 1.6 }, eye, 0.9), true, "also when the eyes had stepped back from a wall");
  assert.ok(stepBackM("sitting") > 0.2 && stepBackM("standing") === 0, "at a table one leans back a little");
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
