import assert from "node:assert/strict";
import test from "node:test";
import { generateVillage, groundHeight } from "@gammyverse/shared";
import * as THREE from "three";
import { EyeLevelWorld } from "./eyeLevelWorld";
import { findHouses, houseDoors } from "./houses";
import type { FirstPersonShows } from "./viewRules";

// A real small village with real lights. Only the drawing area for the letters of the signs is a stand-in.
const page = { documentElement: { dataset: {} as { appTheme?: string } }, createElement: () => ({ width: 0, height: 0, getContext: () => ({ measureText: (text: string) => ({ width: text.length * 22 }), fillRect() {}, fillText() {} }) }) };
Object.assign(globalThis, { document: page });
const { layout } = generateVillage({ teamCount: 2, peoplePerTeam: 4, teamNames: ["Design", "Sales"], seed: 3 }), size = layout.dimensions!, OFFSET = { x: size.width / 2, z: size.depth / 2 };
const houses = findHouses(layout), doors = houseDoors(layout, houses);
const FROM_ABOVE: FirstPersonShows = { backdrop: false, roofs: 0, ownBody: true, hands: false, toy: false, bigNames: false, wallsHideNames: false }, EYES: FirstPersonShows = { backdrop: true, roofs: 1, ownBody: false, hands: true, toy: false, bigNames: true, wallsHideNames: true };

function village() {
  page.documentElement.dataset.appTheme = "app";
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1.6, 0.05, 500), lights = new THREE.Group(), sun = new THREE.DirectionalLight(0xfff1d0, 2.1), sky = new THREE.HemisphereLight(0xbfdcff, 0x6b8f4e, 1.3);
  lights.add(sun, sky);
  scene.add(camera, lights);
  scene.fog = new THREE.Fog(0xcfe4ea, 60, 180);
  const world = new EyeLevelWorld({ scene, camera, layout, mapOffset: OFFSET, size, painted: true, lights, reduceMotion: false }), state = () => ({ sun: sun.color.getHex(), sunPower: sun.intensity, sky: sky.color.getHex(), skyPower: sky.intensity, haze: (scene.fog as THREE.Fog).color.getHex() });
  let nowMs = 0;
  const frame = (shows: FirstPersonShows, more: { map2d?: boolean; editing?: boolean; ms?: number } = {}) => { nowMs += more.ms ?? 16; world.frame({ shows, map2d: more.map2d ?? false, editing: more.editing ?? false, nowMs }); };
  const named = (name: string) => scene.children.find((child) => child.name === name);
  /** Puts the camera at a place of the map and lets it look at another one. */
  const stand = (from: { x: number; z: number }, to: { x: number; z: number }, y = 1.3) => { camera.position.set(from.x + OFFSET.x, y, from.z + OFFSET.z); camera.lookAt(to.x + OFFSET.x, y, to.z + OFFSET.z); camera.updateMatrixWorld(true); };
  return { scene, camera, world, state, frame, named, stand, now: () => nowMs };
}

test("cold first-person entry shows sky immediately and spreads scenery across frames", () => {
  const { frame, named, world } = village();
  frame(FROM_ABOVE);
  assert.equal(named("Sky and far land"), undefined, "nothing is made in the first frame");
  frame(EYES);
  assert.ok(named("Sky and far land")?.visible);
  assert.equal(named("Tufts of grass"), undefined);
  for (let i = 0; i < 10; i++) frame(EYES);
  for (const part of ["Sky and far land", "Roofs", "Tufts of grass", "Fronts of houses and meadow", "Edges of steps"]) if (part !== "Edges of steps" || layout.floors!.some((floor) => floor.steps)) assert.equal(named(part)?.visible, true, part);
  frame(FROM_ABOVE);
  assert.deepEqual([named("Sky and far land")!.visible, named("Roofs")!.visible, named("Tufts of grass")!.visible], [false, false, false]);
  assert.equal(named("Fronts of houses and meadow")!.visible, true, "one world: the fronts stay");
  frame(FROM_ABOVE, { editing: true });
  assert.equal(named("Fronts of houses and meadow")!.visible, false, "an editor shows the map as it is stored");
  world.dispose();
});

test("while one looks from above, the parts are made one at a time", () => {
  const { frame, scene, world, named } = village(), counts: number[] = [];
  for (let i = 0; i < 40; i += 1) { frame(FROM_ABOVE, { ms: 250 }); counts.push(scene.children.length); }
  for (let i = 1; i < counts.length; i += 1) assert.ok(counts[i]! - counts[i - 1]! <= 1);
  assert.equal(named("Sky and far land")!.visible, false);
  assert.ok(named("Roofs"));
  const pictures = named("Sky and far land")!.children.flatMap((child) => [child, ...child.children]).filter((part): part is THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> => part instanceof THREE.Mesh);
  assert.ok(pictures.length === 5 && pictures.every((mesh) => mesh.material.map), "painted before somebody presses V");
  world.dispose();
});

test("the evening is in both views, and the day comes back exactly as it was", () => {
  const { frame, state, world } = village(), day = state();
  page.documentElement.dataset.appTheme = "dark";
  frame(FROM_ABOVE, { ms: 600 });
  const evening = state();
  assert.ok(evening.sunPower < day.sunPower && evening.sun !== day.sun && evening.haze !== day.haze);
  frame(EYES, { ms: 600 });
  assert.deepEqual(state(), evening, "the same light through the own eyes, not twice of it");
  frame(FROM_ABOVE, { map2d: true, ms: 600 });
  assert.deepEqual(state(), day, "the 2D map has no evening");
  frame(EYES, { ms: 600 });
  assert.deepEqual(state(), evening);
  page.documentElement.dataset.appTheme = "app";
  frame(EYES, { ms: 600 });
  assert.deepEqual(state(), day);
  page.documentElement.dataset.appTheme = "dark";
  frame(EYES, { ms: 600 });
  world.dispose();
  assert.deepEqual(state(), day, "leaving the office in the evening gives the lights back too");
});

test("everything that was made is thrown away again: shapes, materials and pictures", () => {
  const { frame, scene, world } = village(), alive = new Set<string>();
  for (let i = 0; i < 10; i++) frame(EYES);
  const watch = (what: string, thing: { addEventListener(type: "dispose", on: () => void): void }) => { alive.add(what); thing.addEventListener("dispose", () => alive.delete(what)); };
  const made = scene.children.filter((child) => child.name && !(child instanceof THREE.Camera));
  assert.ok(made.length >= 4);
  for (const root of made) root.traverse((part) => {
    // The models of the fronts are one batch with the material that all things of the map share.
    if (!(part instanceof THREE.Mesh)) return;
    watch(`${root.name}: ${part.name || part.id} shape`, part.geometry);
    if (part instanceof THREE.BatchedMesh) return;
    watch(`${root.name}: ${part.name || part.id} material`, part.material as THREE.Material);
    const { map } = part.material as THREE.MeshBasicMaterial;
    if (map) watch(`${root.name}: ${part.name || part.id} picture`, map);
  });
  assert.ok(alive.size > 20, `${alive.size}`);
  world.dispose();
  assert.deepEqual([...alive], []);
  assert.deepEqual(scene.children.filter((child) => child.name && !(child instanceof THREE.Camera)).map((child) => child.name), []);
});

test("a wall hides a name, an open door does not, and people deep in another house have none", () => {
  const { frame, stand, world, now } = village(), door = doors.find((candidate) => candidate.label && candidate.open)!, at = (out: number, aside = 0) => ({ x: door.x + door.out[0] * out + door.out[1] * aside, z: door.z + door.out[1] * out + door.out[0] * aside }), inWorld = ({ x, z }: { x: number; z: number }) => ({ x: x + OFFSET.x, z: z + OFFSET.z });
  stand(at(2), at(-2));
  frame(EYES);
  assert.equal(world.nameHidden("in-the-door", inWorld(at(-1)), now()), false);
  stand(at(2, 3), at(-2, 3));
  assert.equal(world.nameHidden("behind-the-wall", inWorld(at(-1, 3)), now()), true);
  assert.equal(world.behindWall("behind-the-wall", inWorld(at(-1, 3)), now()), true);
  stand(at(6), at(6, 5));
  assert.equal(world.nameHidden("inside", inWorld(at(-1)), now()), true, "far inside and not looked at");
  stand(at(6), at(-1));
  assert.equal(world.nameHidden("looked-at", inWorld(at(-1)), now()), false);
  world.dispose();
});

test("the sign over a door has its place in the picture, from its front only", () => {
  const { frame, stand, world } = village(), door = doors.find((candidate) => candidate.label && candidate.open)!, view = { widthPx: 1440, heightPx: 900 };
  const front = { x: door.x + door.out[0] * 5, z: door.z + door.out[1] * 5 }, inside = { x: door.x - door.out[0] * 1.5, z: door.z - door.out[1] * 1.5 }, eyesY = groundHeight(layout)(front.x, front.z) + 1.3;
  stand(front, door, eyesY);
  frame(EYES);
  frame(EYES);
  const [sign] = world.signRects(view).filter((rect) => Math.abs(rect.leftPx + rect.widthPx / 2 - 720) < 60);
  assert.ok(sign && sign.topPx > 0 && sign.topPx + sign.heightPx < 450 && sign.widthPx > sign.heightPx, JSON.stringify(sign));
  stand(inside, { x: door.x, z: door.z }, eyesY);
  assert.equal(world.signRects(view).filter((rect) => Math.abs(rect.leftPx + rect.widthPx / 2 - 720) < 60).length, 0);
  world.dispose();
});

test("plants right before the eyes make room and come back", () => {
  const { frame, stand, world } = village(), plant = new THREE.Object3D(), desk = new THREE.Object3D(), hidden = new THREE.Object3D(), eyes = { x: 10, z: 10 };
  plant.userData.boxModelId = "gv-flowers-sun"; desk.userData.boxModelId = "gv-desk"; hidden.userData.boxModelId = "gv-bush-round-deep"; hidden.visible = false;
  for (const thing of [plant, desk, hidden]) thing.position.set(10.5, 0, 10);
  stand({ x: eyes.x - OFFSET.x, z: eyes.z - OFFSET.z }, { x: 0, z: 0 });
  frame(EYES);
  world.clearEyes([plant, desk, hidden], eyes, true);
  assert.deepEqual([plant.visible, desk.visible], [false, true]);
  world.clearEyes([plant, desk, hidden], eyes, false);
  assert.deepEqual([plant.visible, hidden.visible], [true, false], "what somebody else hid stays hidden");
  world.dispose();
});

test("maps of the old kind keep their own look", () => {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(), world = new EyeLevelWorld({ scene, camera, layout, mapOffset: OFFSET, size, painted: false, lights: null, reduceMotion: false });
  world.frame({ shows: EYES, map2d: false, editing: false, nowMs: 5000 });
  assert.equal(scene.children.length, 0);
  assert.equal(world.nameHidden("a", { x: 0, z: 0 }, 5000), false);
  world.dispose();
});
