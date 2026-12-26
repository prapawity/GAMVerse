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
