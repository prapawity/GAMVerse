import assert from "node:assert/strict";
import test from "node:test";
import { KENNEY_BLASTER_IDS, weaponAction, createBadmintonState, createBasketballState, type ActivitySnapshot, type RoomLayout } from "@gammyverse/shared";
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

function office({ reduceMotion = false, layout = null as RoomLayout | null } = {}) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(38, 1.6, 0.1, 500), yaw = { current: 0 }, body = new THREE.Group(), other = new THREE.Group(), people = new Map<string, THREE.Object3D>([["me", body], ["other", other]]);
  other.add(new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.5, 0.4).translate(0, 0.75, 0), new THREE.MeshBasicMaterial()));
  body.position.set(10, 0, 10);
  other.position.set(10, 0, 4);
  scene.add(camera, body, other);
  const view = new FirstPersonView({ scene, camera, layout, mapOffset: { x: 0, z: 0 }, size: { width: 20, depth: 20 }, painted: false, lights: null, reduceMotion, yaw, models: new BlasterModels() });
  let nowMs = 1000;
  /** One frame of the world, in the order of the canvas. */
  const frame = ({ on = true, keys = new Set<string>(), vehicle, toy = "" as const, own = ME, editing = false, signs = [], zoom = 0, sports = [] }: { zoom?: number; on?: boolean; keys?: Set<string>; vehicle?: THREE.Object3D; toy?: typeof TOY | ""; own?: OwnPerson; editing?: boolean; signs?: FloatingSign[]; sports?: ActivitySnapshot[] } = {}) => {
    nowMs += FRAME_S * 1000;
    body.visible = !vehicle;
    other.visible = true;
    view.follow(own);
    const state = on ? FPP : createCameraState(true), eyeHeightM = view.beforeCamera({ active: on, body: body.position, keys, vehicle, deltaS: FRAME_S, zoom });
    const target = computeCameraFrame({ state, localPosition: body.position, panTarget: new THREE.Vector3(), width: 20, depth: 20, aspect: 1.6, yaw: yaw.current, pitch: view.pitch, eyeHeightM, campusFitDistanceM: 40 });
    const shown: CameraPose = view.throughGlide(target.pose, target.mode, FRAME_S, reduceMotion);
    camera.position.copy(shown.position);
    camera.lookAt(shown.lookAt);
    camera.updateMatrixWorld(true);
    scene.updateMatrixWorld(true);
    return { shows: view.frame({ sports, sportsNowMs: nowMs, editing, body, ownId: "me", people, signs, toyId: toy, nowMs, deltaS: FRAME_S, aspect: 1.6 }), shown, target };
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

test("the name of somebody near is under the chin, of somebody farther away over the head", () => {
  const { view, frames } = office(), screen = { widthPx: 1440, heightPx: 900 }, tag = { sessionId: "other", text: "Somchai", xPx: 720, widthPx: 120, heightPx: 34, speaking: false, handRaised: false, distance: 0, topPx: 0 };
  frames(1);
  const place = (z: number, seated = false) => { view.nameHeight("other", { x: 10, y: 0, z }, 1.7, seated); return view.arrangeNames([{ ...tag, topPx: 300 } as never], screen)[0]!; };
  assert.equal(place(3).topPx, 300, "over the head");
  assert.ok(place(8.7).topPx > 450, `${place(8.7).topPx}: the head fills the upper half`);
  assert.ok(place(7.4, true).topPx > 450, "across a table the face stays free");
  assert.deepEqual(view.arrangeNames([tag as never], screen), [], "somebody who is gone has no name");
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

test("leaving never shows the own face from inside: the body comes back once the camera is out of it", () => {
  const { body, frame, frames } = office();
  frames(1);
  const first = frame({ on: false });
  assert.equal(first.shows.ownBody, false);
  assert.equal(body.visible, false);
  const end = frames(VIEW_GLIDE_S + 0.1, { on: false });
  assert.equal(end.shows.ownBody, true);
  assert.equal(body.visible, true);
});

const NORTH_WALL = { version: 1, props: [], zones: [], doors: [], walls: [{ id: "north", axis: "horizontal", x: 10, z: 9.55, length: 12, thickness: 0.2, height: 2.6 }] } as unknown as RoomLayout;
test("right in front of a wall the eyes step back and look down a little, and a toy still aims from the own head", () => {
  const { view, frames, scene, people, now } = office({ layout: NORTH_WALL }), way = (pose: CameraPose) => pose.lookAt.clone().sub(pose.position).normalize(), { shown } = frames(2, { toy: TOY });
  assert.ok(shown.position.z > 10.4, `${shown.position.z}: back from the wall`);
  assert.ok(way(shown).y < -0.15, "the floor is in the picture");
  const free = office(), open = free.frames(2, { toy: TOY }).shown;
  assert.ok(Math.abs(open.position.z - 10) < 0.01, "without a wall the eyes are in the head");
  const shot = view.play(now(), scene, people, "me")!, usual = free.view.play(free.now(), free.scene, free.people, "me")!;
  assert.ok(Math.abs(shot.start.z - usual.start.z) < 0.15, `${shot.start.z} ${usual.start.z}: the server counts from where one stands`);
});

test("at a desk one leans back and sees the own keyboard", () => {
  const { frames } = office(), desk: OwnPerson = { ...ME, activity: { motion: "sit", working: true }, seatId: "desk", seatFacingRad: Math.PI }, { shown } = frames(2, { own: desk }), way = shown.lookAt.clone().sub(shown.position).normalize();
  assert.ok(Math.asin(way.y) < (-18 * Math.PI) / 180 && Math.asin(way.y) > (-25 * Math.PI) / 180);
  assert.ok(Math.abs(shown.position.z - 10.3) < 0.02, `${shown.position.z}`);
});

test("the picture comes nearer, the hands keep their size, and leaving brings the normal look back", () => {
  const { view, camera, frames } = office(), handsHigh = () => new THREE.Box3().setFromObject(view.hands.root).getSize(new THREE.Vector3()).y / Math.tan((camera.fov * Math.PI) / 360);
  frames(1);
  const normal = camera.fov, size = handsHigh();
  frames(1.5, { zoom: 2 });
  assert.ok(camera.fov < normal * 0.7);
  assert.ok(Math.abs(handsHigh() / size - 1) < 0.05, `${handsHigh()} ${size}`);
  frames(1, { on: false });
  assert.ok(Math.abs(frames(1).shown.fov - normal) < 0.01);
});

test("somebody the office walks sees where they go; own steps to the side do not turn", () => {
  const { yaw, body, frame, frames } = office(), walk = (seconds: number, keys = new Set<string>()) => { for (let i = 0; i < seconds / FRAME_S; i += 1) { body.position.x += 6 * FRAME_S; frame({ keys }); } };
  frames(1);
  walk(1, new Set(["KeyD"]));
  assert.equal(yaw.current, 0);
  frames(1);
  let before = yaw.current, fastest = 0;
  for (let i = 0; i < 3 / FRAME_S; i += 1) { body.position.x += 6 * FRAME_S; frame(); fastest = Math.max(fastest, Math.abs(yaw.current - before) / FRAME_S); before = yaw.current; }
  assert.ok(Math.abs(-Math.sin(yaw.current) - 1) < 0.02, `${yaw.current}: east`);
  assert.ok(fastest <= 1.31, `${fastest} rad/s`);
});

test("own FPP hand items appear, clear for a toy or desk work, and return after a temporary gesture", () => {
  const { view, frames } = office({ reduceMotion: true });
  const own = (activity: OwnPerson["activity"]): OwnPerson => ({ ...ME, activity });
  frames(0.3, { own: own({ motion: "stand", thing: "apple" }) });
  const held = () => view.hands.root.getObjectByName("held-thing");
  assert.ok(held());
  const selected = held();
  frames(0.2, { own: own({ motion: "stand", thing: "apple", gesture: { id: "drink", elapsedS: 1 } }) });
  assert.ok(held()); assert.notEqual(held(), selected);
  frames(0.2, { own: own({ motion: "stand", thing: "apple" }) });
  assert.ok(held());
  frames(0.2, { own: own({ motion: "stand", thing: "apple" }), toy: TOY });
  assert.equal(held(), undefined);
  frames(0.2, { own: own({ motion: "sit", working: true, thing: "apple" }) });
  assert.equal(held(), undefined);
  frames(0.2, { own: own({ motion: "walk", thing: "apple" }) });
  assert.ok(held(), "walking keeps the selected thing");
  frames(0.2, { own: own({ motion: "stand" }) });
  assert.equal(held(), undefined);
});

test("first person sports equipment replaces weapons and restores them after leaving", () => {
  const { frame, frames, view, scene, people } = office({ reduceMotion: true });
  const badminton: ActivitySnapshot = { kind: "badminton", propId: "b", phase: "playing", startedAtMs: 0, players: [{ sessionId: "me", name: "Me", score: 0 }], badminton: createBadmintonState(0) };
  const visible = (name: string) => { const node = view.hands.root.getObjectByName(name); return Boolean(node && view.hands.root.visible); };
  let result = frame({ toy: TOY, sports: [badminton] });
  assert.equal(result.shows.toy, false);
  assert.ok(visible("first-person-badminton-racket"));
  assert.equal(view.play(2000, scene, people, "me"), null);
  const pingpong: ActivitySnapshot = { ...badminton, kind: "pingpong", badminton: undefined, pingpong: { ...createBadmintonState(0), bounces: 0, serveBouncePending: false } };
  result = frame({ toy: TOY, sports: [pingpong] });
  assert.equal(result.shows.toy, false);
  assert.ok(visible("first-person-pingpong-paddle"));
  assert.equal(view.play(2000, scene, people, "me"), null);
  const basketball: ActivitySnapshot = { ...badminton, kind: "basketball", badminton: undefined, basketball: createBasketballState(0) };
  basketball.basketball!.ball.ownerSessionId = "me";
  result = frame({ toy: TOY, sports: [basketball] });
  assert.equal(result.shows.toy, false);
  assert.ok(visible("first-person-basketball"));
  basketball.basketball!.ball.ownerSessionId = undefined;
  frame({ sports: [basketball] });
  assert.equal(visible("first-person-basketball"), false, "released ball belongs to world simulation");
  result = frames(.1, { toy: TOY });
  assert.equal(result.shows.toy, true);
  assert.equal(visible("first-person-badminton-racket"), false);
});

test("table tennis eye view tips down once, keeps mouse look and restores the previous pitch on exit", () => {
  const { view } = office({ reduceMotion: true });
  const state: ActivitySnapshot = { kind: "pingpong", propId: "p", phase: "playing", startedAtMs: 0, players: [{ sessionId: "me", name: "Me", score: 0 }], pingpong: { ...createBadmintonState(0), bounces: 0, serveBouncePending: false } };
  view.look(0, -15, 0.004);
  const previous = view.pitch;
  view.prepareSportView("fpp", [state], "me");
  assert.ok(Math.abs(view.pitch + Math.PI / 15) < 1e-8);
  view.look(0, 10, 0.004);
  const looked = view.pitch;
  view.prepareSportView("fpp", [state], "me");
  assert.equal(view.pitch, looked);
  view.prepareSportView("tpp", [state], "me");
  assert.equal(view.pitch, previous);
});

test("golf eye view sees down the lane and restores free-look pitch after leaving", () => {
  const { view } = office({ reduceMotion: true });
  const state: ActivitySnapshot = { kind: "golf", propId: "g", phase: "playing", startedAtMs: 0, players: [{ sessionId: "me", name: "Me", score: 0 }], golf: { balls: {} } };
  view.look(0, -15, 0.004);
  const previous = view.pitch;
  view.prepareSportView("fpp", [state], "me");
  assert.ok(view.pitch < 0 && view.pitch > -Math.PI / 6);
  view.look(0, 10, 0.004);
  const looked = view.pitch;
  view.prepareSportView("fpp", [state], "me");
  assert.equal(view.pitch, looked);
  view.prepareSportView("tpp", [state], "me");
  assert.equal(view.pitch, previous);
});
test("football eye view preserves free look, restores pitch and blocks selected weapons", () => {
  const { view, frame, scene, people } = office({ reduceMotion: true });
  const state = { kind: "football", propId: "f", phase: "playing", startedAtMs: 0, players: [{ sessionId: "me", name: "Me", score: 0, team:"blue" }], football: { ball:{position:{x:0,y:.24,z:0},velocity:{x:0,y:0,z:0},ownerSessionId:"me",atMs:0},scores:{blue:0,orange:0},actions:{},kickoffReadyAtMs:0 } } as ActivitySnapshot;
  const previous = view.pitch;
  view.prepareSportView("fpp", [state], "me");
  assert.ok(view.pitch < 0);
  view.look(0,10,.004);
  const looked = view.pitch;
  view.prepareSportView("fpp", [state], "me");
  assert.equal(view.pitch,looked);
  const result=frame({toy:TOY,sports:[state]});
  assert.equal(result.shows.toy,false);
  assert.equal(view.play(2000,scene,people,"me"),null);
  view.prepareSportView("tpp",[state],"me");
  assert.equal(view.pitch,previous);
});

test("kart cockpit camera keeps its supplied position, pitch and field of view",()=>{const {view}=office({reduceMotion:true});const kart={kind:'kart',players:[{sessionId:'me'}],kart:{racers:{}}} as unknown as ActivitySnapshot;view.prepareSportView('fpp',[kart],'me');const wanted={position:new THREE.Vector3(-12,1.35,0),lookAt:new THREE.Vector3(-12,.85,8),fov:76};const actual=view.throughGlide(wanted,'fpp',FRAME_S,true);assert.deepEqual(actual,wanted);view.prepareSportView('fpp',[],'me');assert.notDeepEqual(view.throughGlide(wanted,'fpp',FRAME_S,true),wanted);view.dispose()});
