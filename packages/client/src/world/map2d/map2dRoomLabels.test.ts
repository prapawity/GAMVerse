import assert from "node:assert/strict";
import test from "node:test";
import type { RoomLayout, RoomLayoutDoor, RoomLayoutProp, RoomLayoutZone } from "@gammyverse/shared";
import { abbreviateRoomName } from "../roomLabel";
import type { Map2dSceneActor } from "./map2dDynamicLayer";
import { placeMap2dNameTags } from "./map2dNameTags";
import { drawMap2dRoomSign, placeMap2dRoomSigns, ROOM_LABEL_MIN_SCALE_PX_PER_M } from "./map2dRoomLabels";
import { drawMap2dSceneOverlay } from "./map2dSceneOverlay";
import { map2dWallDrawItems } from "./map2dWallDrawing";

const view = { center: { x: 0, z: 0 }, pxPerM: 64, widthPx: 1600, heightPx: 1200, dpr: 1 };
function recorder() {
  const calls: { method: string; args: unknown[]; alpha: number }[] = [], state: Record<string, unknown> = { globalAlpha: 1, canvas: {} };
  const ctx = new Proxy(state as unknown as CanvasRenderingContext2D, {
    get: (target, key: string) => key in target ? Reflect.get(target, key) : (...args: unknown[]) => {
      calls.push({ method: key, args, alpha: Number(state.globalAlpha) });
      if (key === "restore") state.globalAlpha = 1;
      return key === "measureText" ? { width: String(args[0]).length * 8 } : undefined;
    },
    set: (target, key, value) => Reflect.set(target, key, value),
  });
  return { ctx, calls };
}
const zone = (id: string, name: string, z: number, width = 8): RoomLayoutZone => ({ id, name, kind: "meeting", x: 0, z, width, depth: 6, color: "#ffffff" });
function rooms({ zones = [zone("room", "Meeting room", 0)], doors = [], painted = true, walls = true }: { zones?: RoomLayoutZone[]; doors?: RoomLayoutDoor[]; painted?: boolean; walls?: boolean } = {}): RoomLayout {
  return {
    version: 1, dimensions: { width: 40, depth: 40 }, ...(painted ? { ground: { look: "grass" as const }, floors: zones.map(({ id, x, z, width, depth }) => ({ id, x, z, width, depth, look: "planks" as const })) } : {}), zones, props: [], doors,
    walls: walls ? zones.map((one) => ({ id: `${one.id}-far`, axis: "horizontal" as const, x: one.x, z: one.z - one.depth / 2, length: one.width, thickness: 0.2, height: 2.6 })) : [],
  };
}
const signsOf = (layout: RoomLayout, pxPerM = 64) => placeMap2dRoomSigns(recorder().ctx, { ...view, pxPerM }, layout);
/** The upper and lower edge of the far wall on the screen. */
const wallOnScreen = (pxPerM: number) => ({ top: 600 + (-2.9 - 2.6 * 0.75) * pxPerM, bottom: 600 - 2.9 * pxPerM });

test("a room sign hangs on the far wall under its upper edge, at every zoom at which it fits there", () => {
  for (const pxPerM of [20, 32, 64, 96, 110]) {
    const [sign] = signsOf(rooms(), pxPerM), { top, bottom } = wallOnScreen(pxPerM);
    assert.ok(sign && sign.topPx > top && sign.topPx + sign.heightPx < bottom, `${pxPerM} px/m`);
    assert.ok(sign.topPx - top < 8 && Math.abs(sign.leftPx + sign.widthPx / 2 - 800) <= 1);
  }
  assert.deepEqual(signsOf(rooms(), 12), [], "it would be higher than the wall");
  assert.deepEqual(signsOf(rooms({ zones: [zone("a", "Quiet reading room", 0, 2), zone("b", " ", 0)] })), [], "wider than the room, or without a name");
});

test("a sign hangs beside a door, and over it only where there is no other place", () => {
  const door = (width: number): RoomLayoutDoor[] => [{ id: "door", wallId: "room-far", offset: 0, width }];
  const [beside] = signsOf(rooms({ doors: door(1.2) }));
  assert.ok(beside!.leftPx >= 800 + 0.6 * 64 - 1 || beside!.leftPx + beside!.widthPx <= 800 - 0.6 * 64 + 1);
  const [over] = signsOf(rooms({ doors: door(7) }));
  assert.ok(Math.abs(over!.leftPx + over!.widthPx / 2 - 800) <= 1);
});

test("a sign hangs beside a window that reaches as high, over it only where there is no other place, and else in the middle", () => {
  const window = (elevation: number, width = 1): RoomLayoutProp => ({ id: "window", asset: "vx-neon-sign-star-cyan", x: 0, z: -2.86, width, depth: 0.5, rotation: 0, collision: false, elevation });
  const middle = (prop: RoomLayoutProp, pxPerM = 64) => { const [sign] = signsOf({ ...rooms(), props: [prop] }, pxPerM); return { ...sign!, xM: (sign!.leftPx + sign!.widthPx / 2 - 800) / pxPerM, halfM: sign!.widthPx / 2 / pxPerM }; };
  const beside = middle(window(1.4));
  assert.ok(Math.abs(beside.xM) >= 0.5 + beside.halfM - 0.02 && Math.abs(beside.xM) < 0.5 + beside.halfM + 0.02, `${beside.xM} m`);
  assert.ok(Math.abs(middle(window(0.6)).xM) < 0.02, "the window ends below the sign");
  assert.ok(Math.abs(middle(window(0.6), 40).xM) > 0.5, "further away the sign takes up more of the wall");
  assert.ok(Math.abs(middle(window(1.4, 7)).xM) < 0.02);
  assert.ok(Math.abs(middle({ ...window(1.4), z: -3.14 }).xM) < 0.02, "it hangs on the other side of the wall");
  assert.ok(Math.abs(middle({ ...window(1.4), rotation: Math.PI }).xM) > 0.5, "older maps turn things on this side the other way round");
});

test("without a wall the sign stands on the ground at the far side of the place", () => {
  const [sign] = signsOf(rooms({ walls: false }));
  assert.equal(sign!.topPx + sign!.heightPx, 600 - 3 * 64);
  assert.deepEqual(signsOf(rooms({ walls: false }), 20), [], "zoomed out it would hide the ground behind it");
});

test("older maps show short names, and only from the usual zoom on", () => {
  const layout = rooms({ painted: false });
  assert.deepEqual(signsOf(layout, ROOM_LABEL_MIN_SCALE_PX_PER_M).map((sign) => sign.text), [abbreviateRoomName("Meeting room")]);
  assert.deepEqual(signsOf(layout, ROOM_LABEL_MIN_SCALE_PX_PER_M - 1), []);
});

test("people in front of the wall are drawn over the sign, and names keep clear of it", () => {
  const layout = rooms(), signs = signsOf(layout), [sign] = signs, wall = map2dWallDrawItems(layout)[0]!;
  assert.ok(sign!.depth > wall.depth());
  const { ctx, calls } = recorder(), person: Map2dSceneActor = { x: 0, z: -2.5, local: true, draw: () => { calls.push({ method: "person", args: [], alpha: 1 }); } };
  drawMap2dSceneOverlay(ctx, view, [], { ...layout, walls: [] }, [person], [person], 0, undefined, signs);
  assert.deepEqual(calls.map((call) => call.method).filter((method) => method === "person" || method === "fillText"), ["fillText", "person"]);
  const alice = { x: 0, z: -2.6, rotation: 0, username: "alice", displayName: "Alice" }, tag = (taken: typeof signs) => placeMap2dNameTags(recorder().ctx, view, new Map([["alice", alice]]), "alice", new Set(), new Set(), taken)[0]!;
  const overlaps = (place: ReturnType<typeof tag>) => place.topPx < sign!.topPx + sign!.heightPx && place.topPx + place.heightPx > sign!.topPx;
  assert.ok(overlaps(tag([])) && !overlaps(tag(signs)));
});

test("a sign is faint while the own person is behind its wall, and readable through the frost of a locked room", () => {
  const layout = rooms({ zones: [zone("room", "Meeting room", 0), zone("behind", "Library", -6)] }), [sign] = signsOf(layout), { ctx, calls } = recorder();
  drawMap2dRoomSign(ctx, sign!, [{ x: 0, z: -3.5, local: true }]);
  drawMap2dRoomSign(ctx, sign!, [{ x: 0, z: -3.5 }]);
  const [own, others] = calls.filter((call) => call.method === "fillText").map((call) => call.alpha);
  assert.ok(own! < 0.5 && others === 1);
  const frosted = recorder();
  drawMap2dSceneOverlay(frosted.ctx, view, [], { ...layout, walls: [] }, [], [], 0, { editing: false, editProps: false, lockedZoneIds: ["behind"] }, [sign!]);
  const methods = frosted.calls.map((call) => call.method);
  assert.ok(methods.lastIndexOf("fillText") > methods.lastIndexOf("drawImage"), "the name is written after the frost");
});
