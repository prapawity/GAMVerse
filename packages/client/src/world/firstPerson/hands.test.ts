import assert from "node:assert/strict";
import test from "node:test";
import { createBadmintonState, createBasketballState, BADMINTON_ACTION_DURATION_MS, BASKETBALL_ACTION_DURATION_MS, type ActivitySnapshot, characterLook } from "@gammyverse/shared";
import * as THREE from "three";
import { brightness, nailColour, sleeveRows, viewArm, VIEW_PALM } from "./armShape";
import { fitHands, handPair, type HandPlace, type HandsActivity } from "./handPose";
import { FirstPersonHands } from "./hands";

const STAND: HandsActivity = { motion: "stand" }, ASPECT = 1.6, FOV_TAN = Math.tan(Math.PI / 6);
/** Height in the picture, 0 below and 1 on top. */
const heightOf = ({ y, z }: HandPlace) => 0.5 + y / -z / FOV_TAN / 2;
const sideOf = ({ x, z }: HandPlace) => 0.5 + x / -z / FOV_TAN / ASPECT / 2;

test("resting hands look in from the lower edge, beside the middle of the picture", () => {
  for (const motion of ["stand", "walk", "run", "sit"] as const) for (let t = 0; t < 6; t += 0.37) {
    const { left, right } = handPair({ motion, stride: t % 1 }, t);
    for (const hand of [left, right]) assert.ok(heightOf(hand) < 0.12, `${motion} ${heightOf(hand)}`);
    assert.ok(sideOf(right) > 0.7 && sideOf(left) < 0.3);
  }
});

test("walking moves the hands a little and in turns; with less motion they rest", () => {
  const places = [0, 0.25, 0.5, 0.75].map((stride) => handPair({ motion: "walk", stride }, 1));
  const way = Math.max(...places.map(({ right }) => right.z)) - Math.min(...places.map(({ right }) => right.z));
  assert.ok(way > 0.02 && way < 0.08, `${way} m`);
  assert.ok((places[1]!.left.z - places[3]!.left.z) * (places[1]!.right.z - places[3]!.right.z) < 0);
  assert.deepEqual(handPair({ motion: "walk", stride: 0.25 }, 3, true), handPair({ motion: "walk", stride: 0.75 }, 9, true));
});

test("waving, pointing, drinking, typing and a raised hand each look different", () => {
  const rest = handPair(STAND, 0), gesture = (id: string, elapsedS = 1) => handPair({ ...STAND, gesture: { id, elapsedS } }, 0);
  assert.ok(heightOf(gesture("wave").right) > 0.3);
  assert.notEqual(gesture("wave", 0.1).right.tilt, gesture("wave", 0.35).right.tilt);
  assert.deepEqual(gesture("wave").left, rest.left, "one hand waves, the other rests");
  assert.ok(sideOf(gesture("point").right) < 0.7 && gesture("point").right.lift < rest.right.lift);
  assert.ok(gesture("drink", 1.3).right.z > -0.4, "the cup comes to the mouth");
  assert.deepEqual(gesture("drink", 0).right, rest.right);
  assert.ok(heightOf(handPair({ ...STAND, handRaised: true }, 0).right) > 0.3);
  for (const lifted of [gesture("wave"), gesture("cheer"), gesture("thumbs-up"), handPair({ ...STAND, handRaised: true }, 0)]) assert.ok(sideOf(lifted.right) > 0.7, "beside whoever one looks at");
  const typing = [0, 0.1, 0.2].map((t) => handPair({ motion: "sit", working: true }, t));
  assert.notEqual(typing[0]!.right.y, typing[1]!.right.y);
  assert.deepEqual(gesture("something new"), rest, "an unknown gesture leaves the hands alone");
});

test("no move shows where the sleeve ends", () => {
  const failures = new Set<string>(), hands = new FirstPersonHands(), camera = new THREE.PerspectiveCamera(60, ASPECT, 0.01, 10), short = Array.from({ length: 60 }, (_, i) => characterLook(`somebody-${i}`)).sort((a, b) => sleeveRows(a).length - sleeveRows(b).length)[0]!;
  hands.wear(short);
  const activities = [...["wave", "point", "thumbs-up", "cheer", "drink", "clap", "wai"].flatMap((id) => [0.2, 0.5, 0.9, 1.3].map((elapsedS): HandsActivity => ({ ...STAND, gesture: { id, elapsedS } }))), { ...STAND, handRaised: true }, { ...STAND, dancing: true }, STAND];
  for (const activity of activities) for (const seconds of [0, 0.3, 0.8]) {
    hands.frame({ activity, seconds, deltaS: 10, aspect: ASPECT, still: false, visible: true, rightHand: true });
    hands.root.updateMatrixWorld(true);
    hands.root.traverse((part) => {
      if (!(part instanceof THREE.Mesh)) return;
      const position = part.geometry.getAttribute("position"), points = Array.from({ length: position.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(position, i)), end = Math.max(...points.map((point) => point.y));
      for (const point of points.filter(({ y }) => y > end - 1e-6)) { const seen = point.applyMatrix4(part.matrixWorld).project(camera); failures.add(seen.y < -0.99 || Math.abs(seen.x) > 1 || Math.abs(seen.z) > 1 ? "" : `${activity.gesture?.id ?? JSON.stringify(activity)} ${seen.y.toFixed(1)}`); }
    });
  }
  failures.delete("");
  assert.deepEqual([...failures], []);
  hands.dispose();
});

test("on a telephone both hands stay in the picture", () => {
  const { left, right } = fitHands(handPair(STAND, 0), 0.46), half = 0.46 * FOV_TAN;
  for (const hand of [left, right]) assert.ok(Math.abs(hand.x / hand.z) < half, `${hand.x}`);
});

test("the arms wear the clothes and the skin of the person", () => {
  for (let i = 0; i < 24; i += 1) {
    const look = characterLook(`somebody-${i}`), short = look.topStyle === "overalls" || look.topStyle === "vest" ? null : look.topStyle, rows = sleeveRows(look);
    assert.ok(rows.length >= 10, `${short}`);
    const cells = new Set(viewArm(look, 1).flatMap(({ grid }) => [...grid.cells]).filter(Boolean).map((cell) => cell & 0xffffff));
    assert.ok(cells.has(look.skin), "skin");
    assert.ok(rows.every((row) => cells.has(row)), "sleeve");
  }
});

test("a hand is a hand: four fingers of their own, a thumb towards the middle and lighter nails", () => {
  for (const id of ["somebody-1", "somebody-2", "somebody-3"]) {
    const look = characterLook(id), parts = viewArm(look, 1), named = (name: string) => parts.filter((part) => part.name === name), other = viewArm(look, -1);
    assert.equal(named("finger").length >= 4, true, `${named("finger").length}`);
    assert.equal(new Set(named("finger").map((part) => part.hinge[0])).size >= 4, true, "side by side");
    const side = (all: typeof parts) => Math.sign(all.find((part) => part.name === "thumb")!.hinge[0] - VIEW_PALM[0]);
    assert.equal(side(parts), -side(other), "left and right hand mirror each other");
    const nail = nailColour(look.skin), lighter = brightness(nail) / brightness(look.skin);
    assert.ok(nail !== look.skin && lighter > 1 && lighter < 1.25, `${lighter}`);
  }
});

test("the hands sink out of the picture where no hands would be, and come up again", () => {
  const hands = new FirstPersonHands(), show = (sunk: boolean) => { hands.frame({ activity: STAND, seconds: 0, deltaS: 10, aspect: ASPECT, still: false, visible: true, sunk, rightHand: true }); return new THREE.Box3().setFromObject(hands.root).max.y; };
  hands.wear(characterLook("a"));
  const up = show(false), away = show(true);
  assert.ok(away < up - 0.1, `${up} ${away}`);
  assert.ok(Math.abs(show(false) - up) < 1e-6);
  hands.dispose();
});

test("new clothes throw the old arms and their picture away", () => {
  const hands = new FirstPersonHands(), gone: string[] = [], two = [characterLook("a"), characterLook("b")] as const;
  hands.wear(two[0]);
  hands.root.traverse((part) => { if (part instanceof THREE.Mesh) { part.geometry.addEventListener("dispose", () => gone.push("shape")); (part.material as THREE.Material).addEventListener("dispose", () => gone.push("material")); } });
  hands.wear(two[0]);
  assert.equal(gone.length, 0, "the same clothes stay");
  hands.wear(two[1]);
  assert.deepEqual([gone.filter((thing) => thing === "shape").length, gone.includes("material")], [2, true]);
  hands.dispose();
});

test("a thing in the hand hangs at the palm and is handed back unharmed", () => {
  const hands = new FirstPersonHands(), cup = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1));
  hands.wear(characterLook("a"));
  hands.hold(cup);
  hands.frame({ activity: STAND, seconds: 0, deltaS: 1, aspect: ASPECT, still: true, visible: true, rightHand: true });
  hands.root.updateMatrixWorld(true);
  const at = cup.getWorldPosition(new THREE.Vector3()), up = new THREE.Vector3(0, 1, 0).transformDirection(cup.matrixWorld);
  assert.ok(at.x > 0 && at.y < 0 && at.z < 0, "in front, on the right");
  assert.ok(up.y > 0.99, "things stay upright");
  hands.hold(null);
  assert.equal(cup.parent, null);
  assert.ok(cup.geometry.getAttribute("position"), "not thrown away");
  hands.dispose();
});

import { sportsHandPose } from "./sportsHandPose";

test("sports hands animate racket contact, dribble, gather and defensive block from server snapshots", () => {
  const state: ActivitySnapshot = { kind: "badminton", propId: "b", phase: "playing", startedAtMs: 0, players: [{ sessionId: "me", name: "Me", score: 0 }], badminton: createBadmintonState(0) };
  const idle = sportsHandPose(state, "me", 1000)!;
  state.badminton!.actions.me = { kind: "hit", startedAtMs: 1000 };
  const hit = sportsHandPose(state, "me", 1000 + BADMINTON_ACTION_DURATION_MS / 2)!;
  assert.equal(idle.equipment, "racket");
  assert.ok(hit.hands.right.y > idle.hands.right.y);
  assert.ok(Math.abs(hit.swingRad) > .5);
  assert.equal(sportsHandPose(state, "spectator", 1100), undefined);
  state.kind = "basketball"; state.basketball = createBasketballState(0);
  state.basketball.ball.ownerSessionId = "me";
  const high = sportsHandPose(state, "me", 0)!, low = sportsHandPose(state, "me", 220)!;
  assert.ok(high.hands.right.y > low.hands.right.y + .3);
  state.basketball.chargingSessionId = "me"; state.basketball.chargeStartedAtMs = 1000;
  const gathered = sportsHandPose(state, "me", 1500)!;
  assert.ok(gathered.hands.right.y > low.hands.right.y);
  assert.ok(gathered.hands.right.y < -.4, "the gathered ball remains below the hoop");
  assert.equal(gathered.hands.left.y, gathered.hands.right.y);
  state.basketball.ball.ownerSessionId = undefined; state.basketball.chargingSessionId = undefined;
  state.basketball.actions!.me = { kind: "block", startedAtMs: 2000 };
  const block = sportsHandPose(state, "me", 2000 + BASKETBALL_ACTION_DURATION_MS.block / 2)!;
  assert.equal(block.equipment, null);
  assert.ok(block.hands.left.y > high.hands.left.y);
});
