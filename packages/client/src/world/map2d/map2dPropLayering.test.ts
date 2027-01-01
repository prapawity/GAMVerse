import assert from "node:assert/strict";
import { test } from "node:test";
import { roomPropDefinition } from "@gammyverse/shared";
import { isFlatGroundProp, isWalkOnPlatform } from "./map2dPropLayering";
import { sceneItems } from "./map2dSceneItems";
import type { Map2dProjection } from "./map2dProjection";
import { activityPartCubes } from "./map2dActivityParts";

test("rugs and floor tiles are ground cover, desks and tabletop items are not", () => {
  assert.equal(isFlatGroundProp(roomPropDefinition("vx-rug-border-navy")), true);
  assert.equal(isFlatGroundProp(roomPropDefinition("vx-rug-round-plum")), true);
  assert.equal(isFlatGroundProp(roomPropDefinition("vx-desk-dual-oak")), false);
  assert.equal(isFlatGroundProp(roomPropDefinition("vx-decor-photo-teal"), 0.75), false, "a flat item on a desk stays with the desk");
});

test("a stage is a walk-on platform drawn as ground; a desk is not", () => {
  assert.equal(isWalkOnPlatform(roomPropDefinition("office-townhall-stage")), true);
  assert.equal(isWalkOnPlatform(roomPropDefinition("vx-desk-dual-oak")), false);
});

test("activity floors lie under every avatar while hoops and the finish gate sort independently", () => {
  const p = { center: { x: 0, z: 0 }, widthPx: 800, heightPx: 800, pxPerM: 20, dpr: 1 } as Map2dProjection;
  for (const asset of ["activity-basketball", "activity-race"]) {
    const definition = roomPropDefinition(asset)!;
    const result = sceneItems(p, [{ id: asset, asset, x: 0, z: 0, rotation: 0, width: definition.width, depth: definition.depth, collision: false }], null, new Map());
    assert.equal(result.deepObstacles.length, 0, asset);
    assert.equal(result.items.filter(item => item.depth < -1000).length, 1, asset + " has one ground surface");
    assert.equal(result.items.filter(item => item.depth > -1000).length, asset === "activity-basketball" ? 2 : 1);
  }
});

test("activity sprite slices cover each cube once at every facing", () => {
  for (const quarter of [0, 1, 2, 3]) {
    const grid = { nx: 8, nz: 12 };
    const predicates = ["surface", "first-end", "second-end"].map(part => activityPartCubes(part as never, quarter, grid));
    for (const y of [0, 3, 4, 30]) for (let x = 0; x < grid.nx; x++) for (let z = 0; z < grid.nz; z++) {
      assert.equal(predicates.filter(keep => keep(x, y, z)).length, 1);
    }
  }
});

test("badminton net sorts at the court centre while its surface stays under players", () => {
  const p = { center: { x: 0, z: 0 }, widthPx: 800, heightPx: 800, pxPerM: 20, dpr: 1 } as Map2dProjection;
  for (const rotation of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    const result = sceneItems(p, [{ id: "bad", asset: "activity-badminton", x: 0, z: 0, rotation, width: 6, depth: 14, collision: false }], null, new Map());
    assert.equal(result.deepObstacles.length, 0);
    assert.equal(result.items.length, 2);
    assert.ok(result.items[0]!.depth < -1000);
    assert.ok(Math.abs(result.items[1]!.depth) <= 3);
  }
});
test("golf and table tennis floors stay under avatars across rotations", () => {
  const p = { center: { x: 0, z: 0 }, widthPx: 800, heightPx: 800, pxPerM: 20, dpr: 1 } as Map2dProjection;
  for (const [asset, depth, count] of [["activity-football", 28, 3], ["activity-golf", 16, 3], ["activity-pingpong", 9, 2]] as const) {
    for (const rotation of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      const result = sceneItems(p, [{ id: asset, asset, x: 0, z: 0, rotation, width: 6, depth, collision: false }], null, new Map());
      assert.equal(result.deepObstacles.length, 0);
      assert.equal(result.items.length, count);
      assert.ok(result.items[0]!.depth < -1000);
    }
  }
});
import { footballProjection } from "./footballProjection";
import { worldToScreen } from "./map2dProjection";
test("football projection fits both goals and the rotated pitch between score and media", () => {
  for(const [widthPx,heightPx]of [[390,844],[1440,900]])for(const rotation of [0,Math.PI/2,Math.PI,-Math.PI/2]) {
    const base={center:{x:100,z:200},pxPerM:40,widthPx,heightPx,dpr:1};
    const prop={id:"pitch",asset:"activity-football",x:10,z:20,rotation,width:18,depth:28,collision:false};
    const p=footballProjection(base,prop);
    for(const x of [-9,9])for(const z of [-14,14])for(const elevationM of [0,2.4]) {
      const point=worldToScreen(p,{x:prop.x+x*Math.cos(rotation)+z*Math.sin(rotation),z:prop.z-x*Math.sin(rotation)+z*Math.cos(rotation)},elevationM);
      assert.ok(point.x>=19 && point.x<=widthPx-19);
      assert.ok(point.y>=145 && point.y<=heightPx-145,JSON.stringify({widthPx,heightPx,rotation,point}));
    }
    assert.equal(base.center.x,100);
    assert.equal(base.pxPerM,40);
  }
});
