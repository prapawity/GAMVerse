import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createBadmintonState, createBasketballState, type ActivitySnapshot, type RoomLayoutProp } from "@gammyverse/shared";
import { ActivityWorld } from "./ActivityWorld";
import { BadmintonWorld, shuttleDisplayPosition } from "./BadmintonWorld";
import { BadmintonAvatars } from "./BadmintonAvatars";
import { sportsCameraPose } from "./sportsCamera";
import { SportsCamera } from "./SportsCameraController";
import { shuttleLandingPosition } from "./badmintonVisual";
import { basketballGuidePoints } from "./basketballGuide";

test("sports camera restores bearing on leave and preserves 2D and first person", () => {
  const sports = new SportsCamera(), yaw = { current: 0.7 };
  const frame = { mode: "tpp", pose: { position: new THREE.Vector3(), lookAt: new THREE.Vector3(), fov: 45 }, focus: new THREE.Vector3(), near: 0.1, far: 200 } as const;
  const prop = { id: "c", asset: "activity-badminton", x: 0, z: 0, rotation: 0, width: 6, depth: 14, collision: false };
  const game: ActivitySnapshot = { propId: "c", kind: "badminton", phase: "playing", startedAtMs: 0, players: [{ sessionId: "a", name: "A", score: 0, team: "orange" }] };
  assert.equal(sports.apply(frame, [game], [prop], "a", 1, yaw, () => 0), true);
  assert.ok(Math.abs(Math.abs(yaw.current) - Math.PI) < 1e-6);
  assert.equal(sports.apply(frame, [], [prop], "a", 1, yaw, () => 0), false);
  assert.equal(yaw.current, 0.7);
  for (const mode of ["fpp", "map2d"] as const) assert.equal(sports.apply({ ...frame, mode }, [game], [prop], "a", 1, yaw, () => 0), false);
});

test("floor target and basketball dotted arc meet their predicted destination", () => {
  const landing = shuttleLandingPosition({ position: { x: 0, y: 2, z: 0 }, velocity: { x: 1, y: 2, z: 3 }, atMs: 0 });
  assert.ok(landing.x > 0 && landing.z > landing.x);
  const points = basketballGuidePoints({ x: 0, z: -5 }, -10, 0);
  assert.ok(points.length > 5);
  assert.ok(Math.abs(points.at(-1)!.z + 10) < 1e-6);
  assert.ok(Math.abs(points.at(-1)!.y - 3.05) < 0.1);
});

test("sports view fits the full court and flips behind each participant's own end", () => {
  const prop = { id: "sport", x: 10, z: 20, rotation: 0, width: 6, depth: 14, asset: "activity-badminton", collision: false };
  const state: ActivitySnapshot = { propId: prop.id, kind: "badminton", phase: "playing", startedAtMs: 0, players: [
    { sessionId: "blue", name: "Blue", score: 0, team: "blue" }, { sessionId: "orange", name: "Orange", score: 0, team: "orange" },
  ] };
  for (const aspect of [390 / 844, 1440 / 900]) {
    const blue = sportsCameraPose({ state, prop, sessionId: "blue", aspect })!;
    const orange = sportsCameraPose({ state, prop, sessionId: "orange", aspect })!;
    assert.ok(blue.position.z > prop.z && orange.position.z < prop.z);
    assert.ok(blue.position.y > 8);
    const camera = new THREE.PerspectiveCamera(blue.fov, aspect, 0.05, 300);
    camera.position.copy(blue.position); camera.lookAt(blue.lookAt.x, blue.lookAt.y, blue.lookAt.z); camera.updateMatrixWorld();
    for (const x of [-3.5, 3.5]) for (const z of [-7.5, 7.5]) for (const y of [0, 2]) {
      const p = new THREE.Vector3(prop.x + x, y, prop.z + z).project(camera);
      assert.ok(Math.abs(p.x) < 0.96 && Math.abs(p.y) < 0.92, `${aspect} fits ${p.toArray()}`);
    }
  }
  prop.rotation = Math.PI / 2;
  const turned = sportsCameraPose({ state, prop, sessionId: "blue", aspect: 1 })!;
  assert.ok(turned.position.x > prop.x);
  assert.equal(sportsCameraPose({ state, prop, sessionId: "spectator", aspect: 1 }), undefined);
});

test("racket swings restore locomotion bones and hide after leaving badminton", () => {
  const model = new THREE.Group(), arm = new THREE.Group(), fore = new THREE.Group();
  arm.name = "armR"; fore.name = "foreR"; model.add(arm); arm.add(fore);
  const animation = new BadmintonAvatars();
  const badminton = createBadmintonState(0);
  badminton.actions.a = { kind: "smash", startedAtMs: 1000 };
  const game: ActivitySnapshot = { kind: "badminton", propId: "bad", phase: "playing", startedAtMs: 0, players: [{ sessionId: "a", name: "A", score: 0 }], badminton };
  const base = arm.quaternion.clone();
  animation.apply(model, [game], "a", 1200);
  assert.ok(arm.quaternion.angleTo(base) > 0.5);
  assert.ok(model.getObjectByName("activity-badminton-racket")?.visible);
  animation.begin(model);
  assert.ok(arm.quaternion.angleTo(base) < 1e-8);
  animation.apply(model, [], "a", 1400);
  assert.equal(model.getObjectByName("activity-badminton-racket"), undefined);
  animation.dispose();
});

test("badminton shuttle follows authoritative flight and disappears when the match leaves", () => {
  const point = shuttleDisplayPosition({ position: { x: 1, y: 2, z: 3 }, velocity: { x: 2, y: 1, z: -4 }, atMs: 1000 }, 1100);
  assert.ok(Math.abs(point.x - 1.2) < 1e-9);
  assert.ok(point.z < 3);
  const scene = new THREE.Scene(), world = new BadmintonWorld(scene);
  const prop = { id: "bad", asset: "activity-badminton", x: 4, z: 8, rotation: 0, width: 6, depth: 14, collision: false };
  const state = { propId: "bad", kind: "badminton", phase: "playing", players: [], startedAtMs: 0, badminton: { shuttle: { position: { x: 1, y: 2, z: 3 }, velocity: { x: 0, y: 0, z: 0 }, atMs: 1000 }, scores: { blue: 0, orange: 0 }, servingTeam: "blue", serveReadyAtMs: 0, rally: true, actions: {} } } as ActivitySnapshot;
  world.frame([prop], [state], 1000, 0, 0, () => 0, new Map());
  const shuttle = scene.getObjectByName("activity-badminton-shuttle")!;
  assert.ok(shuttle.visible);
  assert.deepEqual(shuttle.getWorldPosition(new THREE.Vector3()).toArray(), [5, 2, 11]);
  const landing = scene.getObjectByName("activity-badminton-landing")!;
  assert.ok(landing.visible && landing.position.y > 1 / 16);
  landing.traverse(part => {
    if (part instanceof THREE.Mesh) assert.equal((part.material as THREE.Material).depthWrite, true, "floor must not overwrite the landing guide");
  });
  world.frame([prop], [], 1100, 0, 0, () => 0, new Map());
  assert.equal(scene.getObjectByName("activity-badminton-shuttle"), undefined);
  world.dispose();
});

test("dribble follows the actual palm and a released shot leaves it smoothly", () => {
  const scene = new THREE.Scene(), world = new ActivityWorld(scene);
  const prop: RoomLayoutProp = { id: "court", asset: "activity-basketball", x: 0, z: 0, rotation: 0, width: 14, depth: 24, collision: false };
  const basketball = createBasketballState(0);
  basketball.ball.ownerSessionId = "a";
  basketball.ball.mode = "held";
  const state: ActivitySnapshot = { propId: "court", kind: "basketball", phase: "playing", startedAtMs: 0, players: [{ sessionId: "a", name: "A", score: 0 }], basketball };
  const context = { players: new Map([["a", { x: 0, z: 0, rotation: 0 }]]), ballHand: () => new THREE.Vector3(0.4, 0.7, 0.2) };
  world.frame([prop], [state], 220, 0, 0, () => 0, context);
  const ball = scene.getObjectByName("activity-basketball-ball")!;
  assert.ok(Math.abs(ball.position.x - 0.44) < 0.001);
  assert.ok(ball.position.y < 0.7 && ball.position.y > 0.6);
  basketball.chargingSessionId = "a";
  basketball.chargeStartedAtMs = 220;
  world.frame([prop], [state], 420, 0, 0, () => 0, context);
  assert.ok(ball.position.distanceTo(new THREE.Vector3(0.4, 0.7, 0.2)) < 0.001);
  basketball.ball.ownerSessionId = undefined;
  basketball.ball.mode = "shot";
  basketball.ball.position = { x: 2, y: 1.8, z: 3 };
  basketball.ball.atMs = basketball.releasedAtMs = 420;
  world.frame([prop], [state], 420, 0, 0, () => 0, context);
  assert.ok(ball.position.distanceTo(new THREE.Vector3(0.4, 0.7, 0.2)) < 0.001);
  world.frame([prop], [state], 600, 0, 0, () => 0, context);
  assert.equal(ball.position.x, 2);
  world.dispose();
});

test("FPP hides its own held basketball while opponents and free balls remain visible", () => {
  const scene = new THREE.Scene(), world = new ActivityWorld(scene);
  const prop: RoomLayoutProp = { id: "court", asset: "activity-basketball", x: 4, z: 7, rotation: Math.PI / 2, width: 14, depth: 24, collision: false };
  const basketball = createBasketballState(0);
  basketball.ball.ownerSessionId = "a";
  basketball.ball.mode = "held";
  const state: ActivitySnapshot = { propId: prop.id, kind: "basketball", phase: "playing", startedAtMs: 0, players: [{ sessionId: "a", name: "A", score: 0 }], basketball };
  const context = { firstPerson: true, localSessionId: "a", players: new Map([["a", { x: 4, z: 7, rotation: 0 }], ["b", { x: 5, z: 8, rotation: 0 }]]) };
  world.frame([prop], [state], 1000, 20, 30, () => 2, context);
  const ball = scene.getObjectByName("activity-basketball-ball")!;
  assert.equal(ball.visible, false, "the camera hand owns the local ball");
  assert.equal(world.targetPosition(prop.id), undefined);
  world.frame([prop], [state], 1000, 20, 30, () => 2, { ...context, firstPerson: false });
  assert.equal(ball.visible, true, "TPP restores the world ball");
  basketball.ball.ownerSessionId = "b";
  world.frame([prop], [state], 1000, 20, 30, () => 2, context);
  assert.equal(ball.visible, true);
  assert.deepEqual(world.targetPosition(prop.id)?.toArray(), ball.getWorldPosition(new THREE.Vector3()).toArray());
  basketball.ball.ownerSessionId = undefined;
  basketball.ball.mode = "loose";
  world.frame([prop], [state], 1200, 20, 30, () => 2, context);
  assert.equal(ball.visible, true);
  world.frame([prop], [], 1300, 20, 30, () => 2, context);
  assert.equal(world.targetPosition(prop.id), undefined);
  world.dispose();
});

test("badminton tracking target uses the rendered shuttle in world coordinates", () => {
  const scene = new THREE.Scene(), world = new BadmintonWorld(scene);
  const prop: RoomLayoutProp = { id: "bad", asset: "activity-badminton", x: 4, z: 7, rotation: Math.PI / 2, width: 6, depth: 14, collision: false };
  const badminton = createBadmintonState(0);
  badminton.shuttle.position = { x: 1, y: 2, z: 3 };
  const state: ActivitySnapshot = { propId: prop.id, kind: "badminton", phase: "playing", startedAtMs: 0, players: [], badminton };
  world.frame([prop], [state], 0, 20, 30, () => 2, new Map());
  const shuttle = scene.getObjectByName("activity-badminton-shuttle")!;
  assert.deepEqual(world.targetPosition(prop.id)?.toArray(), shuttle.getWorldPosition(new THREE.Vector3()).toArray());
  assert.deepEqual(world.targetPosition(prop.id)?.toArray(), [27, 4, 36]);
  world.frame([prop], [], 100, 20, 30, () => 2, new Map());
  assert.equal(world.targetPosition(prop.id), undefined);
  world.dispose();
});

test("physical basketball shows the held ball at its carrier instead of the old shooting spot", () => {
  const scene = new THREE.Scene(),
    world = new ActivityWorld(scene);
  const prop: RoomLayoutProp = {
    id: "court",
    asset: "activity-basketball",
    x: 2,
    z: 4,
    rotation: 0,
    width: 14,
    depth: 24,
    collision: false,
  };
  const game: ActivitySnapshot = {
    propId: "court",
    kind: "basketball",
    phase: "playing",
    players: [{ sessionId: "a", name: "A", score: 0, team: "blue" }],
    startedAtMs: 0,
    basketball: {
      ball: {
        mode: "held",
        position: { x: 0, y: 1, z: 0 },
        velocity: { x: 0, y: 0, z: 0 },
        atMs: 1000,
        ownerSessionId: "a",
      },
      scores: { blue: 0, orange: 0 },
      releasedAtMs: 0,
    },
  };
  world.frame([prop], [game], 1500, 0, 0, () => 0, { players: new Map([["a", { x: 5, z: 7, rotation: 0 }]]) });
  const ball = scene.getObjectByName("activity-basketball-ball")!;
  assert.ok(ball?.visible);
  assert.ok(ball.getWorldPosition(new THREE.Vector3()).distanceTo(new THREE.Vector3(5.35, 0.6, 7)) < 1);
  const context = { players: new Map([["a", { x: 5, z: 7, rotation: 0 }]]), localSessionId: "a" };
  for (let replay = 0; replay < 2; replay++) {
    world.frame([prop], [], 1600, 0, 0, () => 0, context);
    assert.equal(ball.visible, false);
    world.frame([prop], [game], 1700, 0, 0, () => 0, context);
    assert.equal(ball.visible, true);
    let visibleMarkers = 0;
    scene.traverse((object) => {
      if (object instanceof THREE.Mesh && object !== ball && object.visible && object.parent?.name !== "activity-basketball-shot-guide") visibleMarkers++;
    });
    assert.equal(visibleMarkers, 3, "team ring, possession ring and aim survive between games");
  }
  world.dispose();
});

test("3D chess ray picking keeps rotated saved boards aligned and frames the real table", () => {
  const scene = new THREE.Scene(),
    world = new ActivityWorld(scene);
  const prop: RoomLayoutProp = {
    id: "board",
    asset: "activity-chess",
    x: 3,
    z: 7,
    rotation: Math.PI / 2,
    width: 2,
    depth: 2,
    collision: true,
  };
  const state: ActivitySnapshot = {
    propId: prop.id,
    kind: "chess",
    phase: "playing",
    players: [],
    startedAtMs: 0,
    legalMoves: [{ from: "e2", to: "e4" }],
  };
  world.frame([prop], [state], 0, 20, 20, () => 0);
  const camera = new THREE.PerspectiveCamera(45, 1, 0.05, 20);
  const point = new THREE.Vector3(0.09375, 0.9375, 0.46875)
    .applyAxisAngle(new THREE.Vector3(0, 1, 0), prop.rotation)
    .add(new THREE.Vector3(23, 0, 27));
  camera.position.copy(point).add(new THREE.Vector3(0, 3, 1));
  camera.lookAt(point);
  camera.updateMatrixWorld();
  assert.equal(world.pickSquare(camera, 0, 0, prop.id), "e2");
  assert.equal(world.legalDestination(prop.id, "e2", "e4"), true);
  assert.equal(world.legalDestination(prop.id, "e2", "e5"), false);
  world.dispose();
});

test("pressing a raised chess piece picks the square under that piece", () => {
  const scene = new THREE.Scene(),
    world = new ActivityWorld(scene);
  const prop: RoomLayoutProp = {
    id: "board",
    asset: "activity-chess",
    x: 0,
    z: 0,
    rotation: 0,
    width: 2,
    depth: 2,
    collision: true,
  };
  world.frame([prop], [], 0, 0, 0, () => 0);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.05, 20);
  const head = new THREE.Vector3(0.09375, 1.0975, 0.46875);
  camera.position.set(0.09375, 2.1, 2.0);
  camera.lookAt(head);
  camera.updateMatrixWorld();
  assert.equal(world.pickSquare(camera, 0, 0, prop.id), "e2");
  world.dispose();
});

test("sports FPP entry faces across a rotated court once and keeps free look", () => {
  for (const kind of ["badminton", "basketball"] as const) for (const team of ["blue", "orange"] as const) {
    const sports = new SportsCamera(), yaw = { current: 0.7 };
    const prop = { id: "c", asset: "activity-" + kind, x: 0, z: 0, rotation: Math.PI / 2, width: 6, depth: 14, collision: false };
    const game: ActivitySnapshot = { propId: "c", kind, phase: "playing", startedAtMs: 0, players: [{ sessionId: "a", name: "A", score: 0, team }] };
    const frame = { mode: "tpp", pose: { position: new THREE.Vector3(), lookAt: new THREE.Vector3(), fov: 45 }, focus: new THREE.Vector3(), near: 0.1, far: 200 } as const;
    sports.apply(frame, [game], [prop], "a", 1, yaw, () => 0);
    sports.prepareFirstPerson("fpp", [game], [prop], "a", yaw);
    assert.ok(Math.abs(yaw.current - (prop.rotation + (team === "orange" ? Math.PI : 0))) < 1e-6);
    yaw.current = 1.12;
    sports.apply({ ...frame, mode: "fpp" }, [game], [prop], "a", 1, yaw, () => 0);
    sports.prepareFirstPerson("fpp", [game], [prop], "a", yaw);
    assert.equal(yaw.current, 1.12);
    sports.prepareFirstPerson("tpp", [game], [prop], "a", yaw);
    sports.apply(frame, [game], [prop], "a", 1, yaw, () => 0);
    sports.apply(frame, [], [prop], "a", 1, yaw, () => 0);
    assert.equal(yaw.current, .7);
  }
});

test("table tennis renders a round ball above the table and equips a paddle in both views", async () => {
  const { sportsHandPose } = await import("../firstPerson/sportsHandPose");
  const game = { ...createBadmintonState(0), bounces: 0, serveBouncePending: false };
  game.shuttle.position = { x: 0.4, y: 1.1, z: 1 };
  const state = { kind: "pingpong", propId: "ping", phase: "playing", startedAtMs: 0, players: [{ sessionId: "me", name: "Me", score: 0, team: "blue" }], pingpong: game } as unknown as ActivitySnapshot;
  const prop: RoomLayoutProp = { id: "ping", asset: "activity-pingpong", x: 10, z: 20, rotation: 0, width: 6, depth: 9, collision: false };
  const scene = new THREE.Scene(), world = new BadmintonWorld(scene);
  world.frame([prop], [state], 0, 0, 0, () => 0, new Map());
  assert.deepEqual(world.targetPosition("ping")?.toArray(), [10.4, 1.1, 21]);
  assert.ok(scene.getObjectByName("activity-pingpong-ball"));
  assert.equal(scene.getObjectByName("activity-badminton-shuttle"), undefined);
  assert.equal(sportsHandPose(state, "me", 0)?.equipment, "paddle");
  assert.ok(sportsCameraPose({ state, prop, sessionId: "me", aspect: 390 / 844 }));
  const avatar = new THREE.Group(), animation = new BadmintonAvatars();
  animation.apply(avatar, [state], "me", 0);
  assert.ok(avatar.getObjectByName("activity-pingpong-paddle"));
  animation.dispose(); world.dispose();
});

test("table tennis bounce guidance stays on the tabletop and interpolation waits for authoritative bounce", async () => {
  const { pingpongDisplayPosition, pingpongBouncePosition } = await import("./pingpongVisual");
  const ball = { position: { x: 0, y: 0.8, z: 0.8 }, velocity: { x: 0, y: -2, z: 1 }, atMs: 0 };
  const point = pingpongDisplayPosition(ball, 100);
  assert.ok(point.y >= 0.76);
  const bounce = pingpongBouncePosition(ball)!;
  assert.ok(bounce.y > 0.76 && bounce.z > ball.position.z && bounce.z < 2.5);
  assert.equal(pingpongBouncePosition({ ...ball, position: { x: 4, y: 1, z: 0 } }), undefined);
  assert.ok(pingpongDisplayPosition({ ...ball, position: { x: 4, y: 0.2, z: 0 } }, 100).y < 0.76);
});

 test("golf overlays follow own ball and aim across rotated course in both views", async () => {
  const { GolfWorld } = await import("./GolfWorld");
  const { golfAimPoints, golfCameraPose } = await import("./golfVisual");
  const ball = {position:{x:0,y:.09,z:5.5},velocity:{x:0,y:0,z:0},atMs:0,strokes:0,holed:false};
  const state = {propId:"g",kind:"golf",phase:"playing",startedAtMs:0,players:[{sessionId:"me",name:"Me",score:0}],golf:{balls:{me:ball}}} as unknown as ActivitySnapshot;
  const prop:RoomLayoutProp = {id:"g",asset:"activity-golf",x:10,z:20,rotation:Math.PI/2,width:6,depth:16,collision:false};
  const scene=new THREE.Scene(),world=new GolfWorld(scene);
  world.frame([prop],[state],0,0,0,()=>0,"me",{propId:"g",yawRad:Math.PI/2,power:.5});
  assert.ok(scene.getObjectByName("activity-golf-ball-me"));
  assert.deepEqual(world.targetPosition("g")?.toArray(),[15.5,.09,20]);
  const points=golfAimPoints(ball.position,Math.PI/2,.5);
  assert.ok(points.at(-1)!.x>ball.position.x);
  assert.equal(points.at(-1)!.z,ball.position.z);
  assert.ok(golfCameraPose(state,prop,"me",1));
  world.frame([],[],0,0,0,()=>0,"me",null);
  assert.equal(world.targetPosition("g"),undefined);
  world.dispose();
});

test("golf uses a putter pose and keeps the initial aim guide visible", async () => {
  const { sportsHandPose } = await import("../firstPerson/sportsHandPose");
  const { golfAimPoints } = await import("./golfVisual");
  const ball = {position:{x:0,y:.09,z:5.5},velocity:{x:0,y:0,z:0},atMs:0,strokes:1,holed:false,lastPuttAtMs:0};
  const state = {propId:"g",kind:"golf",phase:"playing",startedAtMs:0,players:[{sessionId:"me",name:"Me",score:0}],golf:{balls:{me:ball}}} as unknown as ActivitySnapshot;
  assert.equal(sportsHandPose(state,"me",0)?.equipment,"putter");
  assert.notEqual(sportsHandPose(state,"me",0)?.swingRad,sportsHandPose(state,"me",200)?.swingRad);
  assert.ok(golfAimPoints(ball.position,0,0)[1].z<=3.5);
});

test("portrait golf camera keeps the flag below the score and golfers above the controls", async () => {
  const {golfCameraPose}=await import("./golfVisual");
  const prop:RoomLayoutProp={id:"g",asset:"activity-golf",x:0,z:0,rotation:0,width:6,depth:16,collision:false};
  const state={kind:"golf",propId:"g",golf:{balls:{me:{position:{x:0,y:.09,z:5.5}}}}} as unknown as ActivitySnapshot;
  const pose=golfCameraPose(state,prop,"me",390/844)!;
  const camera=new THREE.PerspectiveCamera(pose.fov,390/844,.05,100);
  camera.position.copy(pose.position);camera.lookAt(pose.lookAt.x,pose.lookAt.y,pose.lookAt.z);camera.updateMatrixWorld(true);
  const screenY=(v:THREE.Vector3)=>(1-v.project(camera).y)*844/2;
  assert.ok(screenY(new THREE.Vector3(0,1.6,-5.5))>105, String(screenY(new THREE.Vector3(0,1.6,-5.5))));
  assert.ok(screenY(new THREE.Vector3(0,0,6.8))<600, String(screenY(new THREE.Vector3(0,0,6.8))));
});
import { FootballWorld } from "./FootballWorld";
import { FootballAvatars } from "./FootballAvatars";
import { footballPose } from "./footballVisual";

test("football world tracks the rotated authoritative ball and disposes markers", () => {
  const scene = new THREE.Scene(), world = new FootballWorld(scene);
  const prop = { id: "football", asset: "activity-football", x: 10, z: 20, rotation: Math.PI / 2, width: 18, depth: 28, collision: false };
  const state = { propId: prop.id, kind: "football", phase: "playing", startedAtMs: 0, players: [{sessionId:"a",name:"A",score:0,team:"blue"}], football: {ball:{position:{x:1,y:.2,z:2},velocity:{x:0,y:0,z:0},atMs:1000},scores:{blue:0,orange:0},actions:{},kickoffReadyAtMs:0} } as ActivitySnapshot;
  world.frame([prop], [state], 1000, 0, 0, () => 0);
  assert.deepEqual(world.targetPosition(prop.id)?.toArray(), [12, .2, 19]);
  assert.equal(scene.getObjectByName("activity-football-ball")?.visible, true);
  world.frame([], [], 1100, 0, 0, () => 0);
  assert.equal(world.targetPosition(prop.id), undefined);
  world.dispose();
});

test("football kick layers over legs and restores their locomotion pose", () => {
  const model = new THREE.Group(), leg = new THREE.Group(), shin = new THREE.Group();
  leg.name = "legR"; shin.name = "shinR"; model.add(leg); leg.add(shin);
  const state = { propId:"pitch",kind:"football",phase:"playing",startedAtMs:0,players:[{sessionId:"a",name:"A",score:0,team:"blue"}],football:{ball:{position:{x:0,y:.2,z:0},velocity:{x:0,y:0,z:0},atMs:1000},scores:{blue:0,orange:0},actions:{a:{kind:"shoot",startedAtMs:1000}},kickoffReadyAtMs:0}} as ActivitySnapshot;
  const animations = new FootballAvatars(), base = leg.quaternion.clone();
  animations.apply(model, [state], "a", 1170);
  assert.ok(leg.quaternion.angleTo(base) > .2);
  animations.begin(model);
  assert.ok(leg.quaternion.angleTo(base) < 1e-8);
  animations.dispose();
  assert.equal(footballPose(state.football!, "a", 2000).active, false);
});
import { FootballFeet } from "../firstPerson/FootballFeet";

test("football first person shows owned ball once, restores the field ball and draws a kick", () => {
  const scene = new THREE.Scene(), world = new FootballWorld(scene), feet = new FootballFeet();
  const prop = { id: "football", asset: "activity-football", x: 0, z: 0, rotation: 0, width: 18, depth: 28, collision: false };
  const state = { propId: prop.id, kind: "football", phase: "playing", startedAtMs: 0, players: [{sessionId:"a",name:"A",score:0,team:"blue"}], football: {ball:{position:{x:0,y:.24,z:0},velocity:{x:0,y:0,z:0},atMs:1000,ownerSessionId:"a"},scores:{blue:0,orange:0},actions:{},kickoffReadyAtMs:0} } as ActivitySnapshot;
  world.frame([prop], [state], 1000, 0, 0, () => 0, new Map(), "a", true);
  assert.equal(world.targetPosition(prop.id), undefined);
  feet.frame(state, "a", 1000, true);
  assert.equal(feet.root.visible, true);
  assert.equal(feet.root.children[2].visible, true);
  state.football!.ball.ownerSessionId = undefined;
  state.football!.actions.a = {kind:"shoot",startedAtMs:1000};
  feet.frame(state, "a", 1170, true);
  assert.equal(feet.root.children[2].visible, false);
  assert.ok(feet.root.children[1].position.z < -.9);
  world.frame([prop], [state], 1170, 0, 0, () => 0, new Map(), "a", true);
  assert.ok(world.targetPosition(prop.id));
  feet.frame(undefined, "a", 1200, false);
  assert.equal(feet.root.visible, false);
  feet.dispose(); world.dispose();
});

test("football sports view covers the pitch and faces the opponent on first person entry", () => {
  const prop = { id:"pitch",asset:"activity-football",x:0,z:0,width:18,depth:28,collision:false,rotation:0 };
  const state = { propId:"pitch",kind:"football",phase:"playing",startedAtMs:0,players:[{sessionId:"a",name:"A",score:0,team:"orange"}]} as ActivitySnapshot;
  const sports = new SportsCamera(), yaw={current:.9};
  sports.prepareFirstPerson("fpp",[state],[prop],"a",yaw);
  assert.equal(yaw.current,Math.PI);
  yaw.current=.6;
  sports.prepareFirstPerson("fpp",[state],[prop],"a",yaw);
  assert.equal(yaw.current,.6);
  for(const aspect of [390/844,1440/900]) {
    const pose=sportsCameraPose({state,prop,sessionId:"a",aspect})!;
    assert.ok(pose.position.z<0);
    const camera=new THREE.PerspectiveCamera(pose.fov,aspect,.05,300);
    camera.position.copy(pose.position);camera.lookAt(pose.lookAt.x,pose.lookAt.y,pose.lookAt.z);camera.updateMatrixWorld();
    for(const x of [-9,9])for(const z of [-14,14]) {
      const p=new THREE.Vector3(x,0,z).project(camera);
      assert.ok(Math.abs(p.x)<1 && Math.abs(p.y)<1);
    }
  }
});
import { FootballBallArt } from "./footballBall";
test("football has twelve flush pentagon panels in both scales", () => {
  for (const radius of [.18,.105]) {
    const art = new FootballBallArt(radius);
    const mesh = art.root.children[1] as THREE.Mesh;
    const position = mesh.geometry.getAttribute("position");
    assert.equal(position.count,12*5*3*16);
    for(let i=0;i<position.count;i++) {
      const r=Math.hypot(position.getX(i),position.getY(i),position.getZ(i));
      assert.ok(r>radius && r<radius*1.01);
    }
    art.dispose();
  }
});
