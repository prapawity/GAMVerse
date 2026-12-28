import assert from "node:assert/strict";
import test from "node:test";
import { DEFAULT_CHARACTER_ID, type RoomLayout, type RoomLayoutProp } from "@gammyverse/shared";
import { createOfficeFrame } from "./officeFrame";
import type { PlayerSnapshot, WorldProps } from "./worldProps";

const car: RoomLayoutProp = { id: "speedster", asset: "vehicle-speedster", x: -2, z: 0, width: 1.5, depth: 2.5, rotation: 0, collision: true };
const person = (x: number, name: string): PlayerSnapshot => ({
  x,
  z: 0,
  rotation: 0,
  username: name,
  displayName: name,
  characterId: DEFAULT_CHARACTER_ID,
});
function office() {
  const me = person(0, "me"),
    other = person(1, "other");
  const layout: RoomLayout = { version: 1, props: [car], walls: [], doors: [], zones: [] };
  const props: WorldProps = {
    activeRoomKey: "lobby",
    playersRef: {
      current: new Map([
        ["me", me],
        ["other", other],
      ]),
    },
    localSessionIdRef: { current: "me" },
    roomLayout: layout,
    firstPersonViewRef: { current: false },
    cameraBehindCharacterRef: { current: false },
    cameraYawRef: { current: 0 },
    map2dViewRef: { current: true },
    proximityGroupIdRef: { current: "near" },
  };
  return { me, other, props, layout };
}

test("the same office frame in both views sees occupancy, moving parking spots and new layout versions", () => {
  const changes: unknown[] = [];
  const frame = createOfficeFrame((driving, vehicle) => changes.push(driving ? "driving" : (vehicle?.propId ?? "none")));
  const { props, other, me, layout } = office();
  assert.equal(frame(props, 0).driveableProps.length, 1);
  props.map2dViewRef!.current = false;
  other.vehicleId = car.asset;
  other.vehiclePropId = car.id;
  assert.equal(frame(props, 20).occupantsByProp.get(car.id), other);
  other.vehicleId = "";
  other.vehiclePropX = -10;
  assert.equal(frame(props, 40).parkedByProp.get(car.id), other);
  other.vehiclePropX = 2;
  frame(props, 60);
  me.vehicleId = car.asset;
  me.vehiclePropId = car.id;
  frame(props, 80);
  props.map2dViewRef!.current = true;
  me.vehicleId = "";
  props.roomLayout = { ...layout, props: [] };
  assert.equal(frame(props, 100).driveableProps.length, 0);
  assert.deepEqual(changes, [car.id, "none", car.id, "driving", "none"]);
});

test("in both views only detailed people outside meeting and private zones join the visible voice group", () => {
  for (const view of [true, false]) {
    const { props, other, layout } = office();
    props.map2dViewRef!.current = view;
    const read = () => createOfficeFrame(() => {})(props, 60).sharedDomes;
    assert.equal(read()[0]?.shape.x, 0.5, "the visible pair shares a ring");
    other.hasDetailedPosition = false;
    assert.equal(read()[0]?.shape.x, 0, "the ring stays on me while the server still reports a group");
    props.proximityGroupIdRef!.current = null;
    assert.deepEqual(read(), []);
    props.proximityGroupIdRef!.current = "near";
    other.hasDetailedPosition = true;
    props.roomLayout = {
      ...layout,
      zones: [{ id: "meeting", name: "Room", kind: "meeting", x: 0, z: 0, width: 8, depth: 8, color: "#000000" }],
    };
    assert.deepEqual(read(), []);
    props.roomLayout = layout;
    props.mapEditMode = true;
    assert.deepEqual(read(), []);
  }
});

test("lazy 2D and 3D frames share dismount prediction and signals while interaction hints keep server distance", async () => {
  const { ManualMovement } = await import("./manualMovement");
  const { Map2dPlayerFrames } = await import("./map2d/map2dPlayerFrames");
  const { props, me } = office();
  const movement = new ManualMovement();
  movement.reset("me"); movement.available(true);
  props.manualMovementRef = { current: movement };
  Object.assign(me, { ridingHorse: true, lastMoveSeq: 0, handThingId: "coffee", gestureId: "wave", gestureLocalStartedAtMs: 0 });
  const hints: unknown[] = [];
  const read = createOfficeFrame((_driving, near) => hints.push(near?.propId ?? null));
  const room = { connection: { isOpen: true }, send: () => {} };
  movement.send(room, { x: 1, z: 0, sprint: false }, 0, false);
  const moving = read(props, 100);
  assert.ok(Math.abs(moving.localPlayer!.x - me.x - 0.315) < 1e-9, "manual input predicts dismount immediately");
  assert.equal(moving.authoritativeLocal, me);
  assert.equal(moving.players.get("me")?.thing, "coffee");
  assert.equal(moving.players.get("me")?.gesture?.id, "wave");
  assert.deepEqual(hints, [car.id], "prediction cannot remove a nearby vehicle's authoritative prompt");
  movement.send(room, { x: 0, z: 0, sprint: false }, 120, false);
  props.map2dViewRef!.current = false;
  const stopped = read(props, 150, true);
  assert.equal(stopped.localPlayer?.manualMoving, false);
  assert.equal(stopped.players.get("me")?.gestureStill, true);
  const frames = new Map2dPlayerFrames();
  frames.update(stopped.players, "me", 0.05);
  assert.equal(frames.players.get("me")?.visual.motion, "riding");
  assert.equal(props.playersRef.current.get("me")?.x, 0);
});

test("communal indoor floors suppress domes and own fallback but outdoor named plazas keep them", () => {
 const {props,layout,me,other}=office();
 const read=createOfficeFrame(()=>{});
 const zone={id:"plaza",name:"Plaza",kind:"place" as const,x:0,z:0,width:20,depth:20,color:"#fff"};
 props.roomLayout={...layout,zones:[zone]};
 assert.equal(read(props,0).sharedDomes.length,1);
 props.roomLayout={...layout,zones:[zone], floors:[{id:"public-office",x:0,z:0,width:20,depth:20,look:"planks"}], walls:[{id:"n",axis:"horizontal",x:0,z:-10,length:20,thickness:.2,height:2.6},{id:"s",axis:"horizontal",x:0,z:10,length:20,thickness:.2,height:2.6},{id:"w",axis:"vertical",x:-10,z:0,length:20,thickness:.2,height:2.6},{id:"e",axis:"vertical",x:10,z:0,length:20,thickness:.2,height:2.6}]};
 assert.deepEqual(read(props,16).sharedDomes,[],"entry must immediately remove own fallback");
 props.roomLayout=layout;
 assert.equal(read(props,32).sharedDomes.length,1);
});

test("an indoor authoritative player cannot acquire an outdoor fallback through predicted motion", async () => {
 const {ManualMovement}=await import("./manualMovement");
 const {props,me,other,layout}=office();
 props.roomLayout={...layout,props:[],zones:[{id:"desk",name:"Desk",kind:"private",x:0,z:0,width:1,depth:1,color:"#fff"}]};
 const movement=new ManualMovement();movement.reset("me");movement.available(true);
 props.manualMovementRef={current:movement};
 me.x=.2;other.x=5;
 movement.frame = (people, ownId) => {
   const predicted = new Map(people);
   const own = ownId && predicted.get(ownId);
   if (ownId && own) predicted.set(ownId, { ...own, x: 2 });
   return predicted;
 };
 const output=createOfficeFrame(()=>{})(props,200);
 assert.ok(output.localPlayer!.x>.5,"predicted figure has left the zone while server position remains indoors");
 assert.deepEqual(output.sharedDomes,[]);
});
