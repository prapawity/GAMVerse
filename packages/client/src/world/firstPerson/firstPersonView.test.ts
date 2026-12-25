import assert from "node:assert/strict";
import test from "node:test";
import { KENNEY_BLASTER_IDS, weaponAction } from "@gammyverse/shared";
import * as THREE from "three";
import { computeCameraFrame } from "../camera/cameraFrame";
import type { CameraPose } from "../camera/cameraPose";
import { createCameraState } from "../camera/cameraState";
import { BlasterModels } from "../weapons/blasterModels";
import { ShotEffects } from "../weapons/shotEffects";
import { VIEW_GLIDE_S } from "./comfort";
import { FirstPersonView, type OwnPerson } from "./firstPersonView";
import type { FloatingSign } from "./ownReaction";

const FRAME_S = 1 / 60, TOY = KENNEY_BLASTER_IDS[0];
const ME: OwnPerson = { activity: { motion: "stand" }, seatId: "", characterId: "character-a" };
const FPP = { ...createCameraState(true), mode: "fpp" as const };

function office({ reduceMotion = false } = {}) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(38, 1.6, 0.1, 500), yaw = { current: 0 }, body = new THREE.Group(), other = new THREE.Group(), people = new Map<string, THREE.Object3D>([["me", body], ["other", other]]);
  other.add(new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.5, 0.4).translate(0, 0.75, 0), new THREE.MeshBasicMaterial()));
  body.position.set(10, 0, 10);
  other.position.set(10, 0, 4);
  scene.add(camera, body, other);
  const view = new FirstPersonView({ scene, camera, layout: null, mapOffset: { x: 0, z: 0 }, size: { width: 20, depth: 20 }, painted: false, lights: null, reduceMotion, yaw, models: new BlasterModels() });
  let nowMs = 1000;
  /** One frame of the world, in the order of the canvas. */
  const frame = ({ on = true, keys = new Set<string>(), vehicle, toy = "" as const, own = ME, editing = false, signs = [] }: { on?: boolean; keys?: Set<string>; vehicle?: THREE.Object3D; toy?: typeof TOY | ""; own?: OwnPerson; editing?: boolean; signs?: FloatingSign[] } = {}) => {
    nowMs += FRAME_S * 1000;
    body.visible = !vehicle;
    other.visible = true;
    view.follow(own);
    const state = on ? FPP : createCameraState(true), eyeHeightM = view.beforeCamera({ active: on, body: body.position, keys, vehicle, deltaS: FRAME_S });
    const target = computeCameraFrame({ state, localPosition: body.position, panTarget: new THREE.Vector3(), width: 20, depth: 20, aspect: 1.6, yaw: yaw.current, pitch: view.pitch, eyeHeightM, campusFitDistanceM: 40 });
    const shown: CameraPose = view.throughGlide(target.pose, target.mode, FRAME_S, reduceMotion);
    camera.position.copy(shown.position);
    camera.lookAt(shown.lookAt);
    camera.updateMatrixWorld(true);
    scene.updateMatrixWorld(true);
    return { shows: view.frame({ eye: on ? target.pose.position : null, editing, body, ownId: "me", people: people.values(), signs, toyId: toy, nowMs, deltaS: FRAME_S, aspect: 1.6 }), shown, target };
  };
  const frames = (seconds: number, options: Parameters<typeof frame>[0] = {}) => { let last = frame(options); for (let i = 1; i < seconds / FRAME_S; i += 1) last = frame(options); return last; };
  return { view, camera, yaw, body, other, people, scene, frame, frames, now: () => nowMs };
}

test("the own body stays in sight on the way down and is gone once the eyes are in it", () => {
  const { body, frame, frames } = office();
  frames(0.2, { on: false });
  const start = frame();
  assert.equal(start.shows.ownBody, true);
  assert.equal(body.visible, true);
  assert.ok(start.shown.position.distanceTo(start.target.pose.position) > 3, "no cut");
  const there = frames(VIEW_GLIDE_S + 0.1);
  assert.equal(body.visible, false);
  assert.equal(there.shows.hands, true);
  assert.ok(there.shown.position.distanceTo(there.target.pose.position) < 1e-6);
  const back = frame({ on: false });
  assert.ok(back.shown.position.distanceTo(there.shown.position) < 1, "and glides back");
});

test("with less motion the view changes with a cut", () => {
  const { frame, frames } = office({ reduceMotion: true });
  frames(0.1, { on: false });
  const { shown, target, shows } = frame();
  assert.ok(shown.position.distanceTo(target.pose.position) < 1e-6);
  assert.equal(shows.ownBody, false);
});

test("the right arrow turns to the right, slowly and only in this view", () => {
  const { yaw, frames } = office(), keys = new Set(["ArrowRight"]);
  frames(0.5, { on: false, keys });
  assert.equal(yaw.current, 0);
  frames(1, { keys });
  assert.ok(yaw.current < -0.8 && yaw.current > -1.6, `${yaw.current}`);
});

test("sitting down turns the look to the table once, and the person may look away", () => {
  const { view, yaw, frame, frames } = office(), sitting: OwnPerson = { ...ME, activity: { motion: "sit" }, seatId: "chair", seatFacingRad: Math.PI / 2 };
  const standing = frames(1).target.pose.position.y;
  const seated = frames(1.5, { own: sitting }).target.pose.position.y;
  assert.ok(Math.abs(Math.cos(yaw.current) - Math.cos(Math.PI * 1.5)) < 0.02 && Math.sin(yaw.current) < -0.99, "looks east");
  assert.ok(seated < standing);
  view.look(200, 0, 0.004);
  const away = yaw.current;
  frames(1, { own: sitting });
  assert.equal(yaw.current, away);
  frame();
  assert.equal(yaw.current, away, "standing up does not turn the look");
});

test("a step of the stairs lifts the eyes over several frames", () => {
  const { body, frame, frames } = office(), eyes = () => frame().target.pose.position.y;
  frames(1);
  const before = eyes();
  body.position.y = 0.25;
  assert.ok(eyes() - before < 0.06, "no jolt");
  frames(0.8);
  assert.ok(Math.abs(eyes() - before - 0.25) < 0.005);
});

test("somebody who stands in the eyes is not drawn, everybody else is", () => {
  const { other, frames } = office();
  frames(1);
  assert.equal(other.visible, true);
  other.position.set(10.2, 0, 9.8);
  frames(0.1);
  assert.equal(other.visible, false);
  other.position.set(10, 0, 4);
  frames(0.1, { on: false });
  assert.equal(other.visible, true);
});

test("in a vehicle one looks over its roof and has no hands", () => {
  const { frames } = office(), car = new THREE.Group();
  car.add(new THREE.Mesh(new THREE.BoxGeometry(2, 1.6, 4).translate(0, 0.8, 0), new THREE.MeshBasicMaterial()));
  car.position.set(10, 0, 10);
  car.updateMatrixWorld(true);
  const { target, shows } = frames(1, { vehicle: car });
  assert.ok(target.pose.position.y > 1.7);
  assert.equal(shows.hands, false);
});

test("empty hands do not shoot; a toy that was taken hits what the dot is on", async () => {
  const { view, frames, people, scene, now } = office(), scenery = new THREE.Group();
  scene.add(scenery);
  frames(1);
  assert.equal(view.play(now(), scenery, people, "me"), null);
  frames(0.2, { toy: TOY });
  const shot = view.play(now(), scenery, people, "me")!;
  assert.equal(shot.targetId, "other");
  assert.ok(shot.start.distanceTo(shot.reachedTo) <= weaponAction(TOY).rangeM, "inside the range that the server accepts");
  // The server only counts a hit when the way passes the middle of the person (OfficeRoom, "blaster-shot").
  const way = shot.reachedTo.clone().sub(shot.start), middle = people.get("other")!.position.clone().setY(1).sub(shot.start);
  assert.ok(middle.dot(way) / way.lengthSq() <= 1, "the way ends behind the middle of the person");
  assert.ok(shot.end.z > 4.1, "and the picture shows it on the front");
  assert.equal(view.play(now() + 50, scenery, people, "me"), null, "it rests between two shots");
  frames(0.1);
  assert.equal(view.play(now() + 5000, scenery, people, "me"), null, "put away again");
});

test("a click finds the person under the pointer and nobody beside", () => {
  const { view, frames, people, now } = office();
  frames(1);
  assert.equal(view.personAt(0, -0.1, people, "me", now()), "other");
  assert.equal(view.personAt(0.6, -0.1, people, "me", now()), null);
  assert.equal(view.personAt(0, 0.9, people, "me", now()), null);
});

test("a wave to others is seen on the own hand, somebody else's is not", () => {
  const { view, frames, now } = office(), highest = () => { const box = new THREE.Box3().setFromObject(view.hands.root); return box.max.y; };
  frames(1);
  const rest = highest(), sign = (sessionId: string) => [{ sessionId, text: "👋", expiresAtMs: now() + 1500 }];
  frames(0.8, { signs: sign("other") });
  assert.ok(Math.abs(highest() - rest) < 0.02);
  frames(0.8, { signs: sign("me") });
  assert.ok(highest() > rest + 0.05, `${rest} ${highest()}`);
  frames(1);
  assert.ok(Math.abs(highest() - rest) < 0.02, "and it rests again");
});

test("names of people near leave the upper edge", () => {
  const { view, frames } = office();
  frames(1);
  assert.equal(view.nameHeight({ x: 10, y: 0, z: 2 }, 1.7), 1.7);
  assert.ok(view.nameHeight({ x: 10, y: 0, z: 8.9 }, 1.7) < 1);
  frames(1, { on: false });
  assert.equal(view.nameHeight({ x: 10, y: 0, z: 8.9 }, 1.7), 1.7);
});

test("effects of toys fade and leave nothing behind", () => {
  const scene = new THREE.Scene(), thrown: THREE.Object3D[] = [], effects = new ShotEffects(scene, (root) => thrown.push(root)), splat = new THREE.Group();
  splat.add(new THREE.Mesh(new THREE.CircleGeometry(0.1), new THREE.MeshBasicMaterial({ transparent: true })));
  effects.shot(new THREE.Vector3(), new THREE.Vector3(0, 0, -5), "blaster", 0, splat);
  effects.shot(new THREE.Vector3(), new THREE.Vector3(0, 0, -5), "blaster", 0);
  assert.equal(scene.children.length, 3);
  effects.update(600);
  assert.equal(scene.children.length, 2, "the beam alone is gone first");
  effects.update(800);
  assert.equal(scene.children.length, 0);
  assert.equal(thrown.length, 3);
});
