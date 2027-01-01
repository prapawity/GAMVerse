import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { tennisDisplayPosition, tennisLandingPosition } from "./tennisVisual";
import { TennisWorld } from "./TennisWorld";
import { BadmintonAvatars } from "./BadmintonAvatars";
import { sportsHandPose } from "../firstPerson/sportsHandPose";
import { sportsCameraPose } from "./sportsCamera";
import type { ActivitySnapshot } from "@gammyverse/shared";
import { footballProjection } from "../map2d/footballProjection";
import { worldToScreen } from "../map2d/map2dProjection";
const game = { propId: "t", kind: "tennis", phase: "playing", startedAtMs: 0, players: [{ sessionId: "a", name: "A", score: 0, team: "blue" }], tennis: { scores: {blue:0,orange:0}, servingTeam:"blue", serveReadyAtMs:0, bounceCount:0, rally: true, shuttle: { position: { x: 1, y: 2, z: 3 }, velocity: { x: 2, y: 1, z: -4 }, atMs: 1000 }, actions: { a: { kind: "smash", startedAtMs: 1000 } } } } as ActivitySnapshot;
const prop = { id: "t", asset: "activity-tennis", x: 4, z: 8, rotation: 0, width: 10, depth: 24, collision: false };
test("tennis extrapolates with gravity, bounds stale snapshots and predicts bounce", () => {
 const ball = game.tennis!.shuttle, point = tennisDisplayPosition(ball, 1100);
 assert.equal(point.x, 1.2); assert.ok(point.y < 2.1 && point.z < 3);
 assert.deepEqual(tennisDisplayPosition(ball, 3000), point);
 const landing = tennisLandingPosition(ball); assert.ok(landing.x > 1 && landing.z < 3);
});
test("tennis world mounts a visible ball, tracks target and removes it on leave", () => {
 const scene = new THREE.Scene(), view = new TennisWorld(scene);
 view.frame([prop], [game], 1000, 0, 0, () => 0, new Map());
 assert.ok(scene.getObjectByName("activity-tennis-ball"));
 assert.deepEqual(view.targetPosition("t")?.toArray(), [5, 2, 11]);
 view.frame([prop], [], 1000, 0, 0, () => 0, new Map());
 assert.equal(view.targetPosition("t"), undefined); view.dispose();
});
test("tennis smash animates avatar and first person racket and camera fits the court", () => {
 const model = new THREE.Group(), arm = new THREE.Group(), fore = new THREE.Group();
 arm.name="armR";fore.name="foreR";model.add(arm);arm.add(fore);
 const avatars = new BadmintonAvatars(), base=arm.quaternion.clone();
 avatars.apply(model,[game],"a",1200);
 assert.ok(model.getObjectByName("activity-tennis-racket"));
 assert.ok(arm.quaternion.angleTo(base)>.3);
 avatars.begin(model); assert.ok(arm.quaternion.angleTo(base)<1e-8);avatars.dispose();
 const hands = sportsHandPose(game,"a",1200)!;assert.equal(hands.equipment,"racket");assert.ok(hands.swingRad<-.3);
 for (const aspect of [390/844,1.6]) {
 const pose=sportsCameraPose({state:game,prop,sessionId:"a",aspect})!;
 assert.ok(pose); const camera=new THREE.PerspectiveCamera(pose.fov,aspect,.05,500);
 camera.position.copy(pose.position);camera.lookAt(pose.lookAt.x,pose.lookAt.y,pose.lookAt.z);camera.updateMatrixWorld();
 for(const x of [-5,5]) for(const z of [-12,12]) {const p=new THREE.Vector3(prop.x+x,0,prop.z+z).project(camera);assert.ok(Math.abs(p.x)<1&&Math.abs(p.y)<1);}
 }
});
test("tennis serve raises the tossing hand separately from the return stroke", () => {
 const serve = { ...game, tennis: { ...game.tennis!, actions: { a: { kind: "serve" as const, startedAtMs: 1000 } } } };
 const hit = { ...game, tennis: { ...game.tennis!, actions: { a: { kind: "hit" as const, startedAtMs: 1000 } } } };
 const servePose = sportsHandPose(serve, "a", 1200)!;
 const hitPose = sportsHandPose(hit, "a", 1200)!;
 assert.ok(servePose.hands.left.y > hitPose.hands.left.y);
 assert.ok(Math.abs(servePose.swingRad) > Math.abs(hitPose.swingRad));
});
test("portrait tennis baselines clear the two-button strip and its timing hint", () => {
 const p=footballProjection({center:{x:0,z:0},pxPerM:20,widthPx:390,heightPx:844,dpr:1},prop,245);
 for(const x of[-5,5]) for(const z of[-12,12]){
 const q=worldToScreen(p,{x:prop.x+x,z:prop.z+z});
 assert.ok(q.x>10&&q.x<380);assert.ok(q.y>145&&q.y<599);
 }
});
