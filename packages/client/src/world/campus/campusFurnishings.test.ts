import assert from "node:assert/strict";
import test from "node:test";
import { BoxGeometry, Group, Mesh, MeshStandardMaterial, Sprite, SpriteMaterial, Vector3 } from "three";
import { campusPropPlacements, type CampusRoom } from "@gammyverse/shared";
import { StaticSceneGroup } from "../staticSceneGroup.js";
import { createCampusFurnishings } from "./campusFurnishings.js";

const room: CampusRoom = { id: "room", name: "Room", kind: "private-office", floor: 0, x: 20, z: 30, width: 10, depth: 8, furniture: [] };
const model = (name: string) => { const group = new Group(); group.name = name; group.add(new Mesh(new BoxGeometry(2, 2, 4), new MeshStandardMaterial())); return group; };
function setup(hasFloor = true, selectedRoom = room) {
  let disposed = false;
  const requests = new Map<string, { loaded(object: Group): void; failed(cause: unknown): void }>();
  const released: Group[] = [], floor = new StaticSceneGroup(), labels: Sprite[] = [], views: Group[] = [];
  const furnishing = createCampusFurnishings({ campusFloorGroups: new Map(hasFloor ? [[0, floor]] : []), campusRoomNameLabels: labels,
    mapWorld: { width: 20, depth: 10 }, rooms: [selectedRoom], isDisposed: () => disposed,
    loadModel: (name, loaded, failed) => { requests.set(name, { loaded, failed }); }, disposeObject: object => { released.push(object as Group); },
    makeRoom: () => {
      const view = new Group(), fallback = new Group(), label = new Sprite(new SpriteMaterial());
      fallback.name = "campus-furniture-fallback"; label.userData.campusRoomNameLabel = true;
      view.add(fallback, label); views.push(view); return view;
    } });
  return { furnishing, requests, released, floor, labels, views, end: () => { disposed = true; furnishing.disposeTemplates(); } };
}
test("room roots and labels retain their floor ownership while all legacy template loads start in order", async () => {
  const work = setup();
  assert.deepEqual([...work.requests.keys()], ["desk", "chairDesk", "computerScreen", "table", "chair", "toilet", "bathroomSink"]);
  assert.equal(work.floor.children[0], work.views[0]);
  assert.equal(work.labels.length, 1);
  assert.equal(work.labels[0]?.userData.roomLabelX, 30);
  assert.equal(work.labels[0]?.userData.roomLabelZ, 35);
  for (const [name, request] of work.requests) request.loaded(model(name));
  await work.furnishing.ready;
  // The current private-office placements use voxel ids; preserve the old fallback rather than silently changing the asset set in this refactor.
  assert.equal(work.views[0]?.getObjectByName("campus-furniture-fallback")?.visible, true);
  assert.equal(work.views[0]?.getObjectByName("Kenney room furnishings"), undefined);
  assert.equal(work.released.length, 0);
  work.end();
  assert.deepEqual(work.released.map(item => item.name), [...work.requests.keys()]);
});
test("late OBJ completions and templates resolved before Promise.all are each released once after disposal", async () => {
  for (const earlyCount of [0, 2, 7]) {
    const work = setup(), entries = [...work.requests];
    for (const [name, request] of entries.slice(0, earlyCount)) request.loaded(model(name));
    work.end();
    for (const [name, request] of entries.slice(earlyCount)) request.loaded(model(name));
    await work.furnishing.ready;
    assert.equal(work.released.length, 7);
    assert.equal(new Set(work.released).size, 7);
    assert.equal(work.views[0]?.children.length, 2, "disposed loads never append models to a room");
  }
});
test("failed templates keep the visible fallback, and successful siblings retain explicit cleanup", async () => {
  const work = setup();
  for (const [name, request] of work.requests) if (name === "desk") request.failed(new Error("Missing OBJ")); else request.loaded(model(name));
  await work.furnishing.ready;
  assert.equal(work.views[0]?.children[0]?.visible, true);
  work.end();
  assert.equal(work.released.length, 6);
});
test("painted maps with no legacy floor still keep the previous loader and cleanup lifecycle", async () => {
  const work = setup(false);
  assert.equal(work.views.length, 0); assert.equal(work.labels.length, 0); assert.equal(work.requests.size, 7);
  for (const request of work.requests.values()) request.failed(new Error("Missing legacy model"));
  await work.furnishing.ready;
  work.end();
  assert.equal(work.released.length, 0);
});


test("successful restroom templates replace the fallback with measured, shadowed props and invalidate the cached floor", async () => {
  const restroom: CampusRoom = { ...room, kind: "restroom" }, work = setup(true, restroom);
  const view = work.views[0]!;
  view.position.set(7, 0, 11);
  work.floor.updateMatrixWorld(true);
  const invalidate = work.floor.invalidate.bind(work.floor);
  let invalidations = 0;
  work.floor.invalidate = () => { invalidations++; invalidate(); };
  const sources = new Map<string, Group>();
  for (const [name, request] of work.requests) { const object = model(name); sources.set(name, object); request.loaded(object); }
  await work.furnishing.ready;
  assert.equal(view.getObjectByName("campus-furniture-fallback")?.visible, false);
  const furnished = view.getObjectByName("Kenney room furnishings")!;
  assert.ok(furnished);
  const placements = campusPropPlacements(restroom);
  assert.equal(furnished.children.length, 5);
  assert.equal(placements.length, 5);
  assert.equal(invalidations, 1);
  work.floor.updateMatrixWorld(true);
  for (const [index, prop] of furnished.children.entries()) {
    const placement = placements[index]!, source = sources.get(placement.asset)!;
    assert.notEqual(prop, source);
    assert.equal(prop.parent, furnished);
    assert.deepEqual(prop.position.toArray(), [placement.x, placement.y, placement.z]);
    assert.equal(prop.userData.collision, placement.collision);
    const height = placement.asset === "toilet" ? 0.62 : 0.88;
    assert.deepEqual(prop.userData.collisionFootprint, { width: height, depth: height * 2 });
    assert.deepEqual(new Vector3().setFromMatrixPosition(prop.matrixWorld).toArray(), [7 + placement.x, placement.y, 11 + placement.z]);
    prop.traverse(child => { if (child instanceof Mesh) { assert.equal(child.castShadow, true); assert.equal(child.receiveShadow, true); } });
    assert.equal((prop.children[0] as Mesh).geometry, (source.children[0] as Mesh).geometry, "clones retain shared template geometry ownership");
  }
  work.end();
  assert.equal(work.released.length, 7);
  assert.ok(work.released.every(template => !furnished.children.includes(template)));
});
