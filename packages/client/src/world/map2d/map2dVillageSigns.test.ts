import assert from "node:assert/strict";
import { test } from "node:test";
import { generateVillage, roomPropDefinition, teamHouses, type RoomLayout, type WallPiece } from "@gammyverse/shared";
import { placeMap2dRoomSigns } from "./map2dRoomLabels";
import { boardPlace, DESK_PLATE_MIN_PX_PER_M, drawVillageSign, namedInVillage, placeVillageSigns, type VillageSign } from "./map2dVillageSigns";
import type { Map2dProjection } from "./map2dProjection";

const TEAMS = ["ฝ่ายบัญชี", "ฝ่ายบุคคล", "ฝ่ายขาย", "ฝ่ายการตลาด", "ฝ่ายไอที", "ฝ่ายจัดซื้อ", "ฝ่ายผลิต", "บริการลูกค้า"];
const { layout } = generateVillage({ teamCount: 8, peoplePerTeam: 8, teamNames: TEAMS, language: "th" }), houses = teamHouses(layout);
/** Letters are about half as wide as they are high; the marks over and under Thai letters take no room of their own. */
const pen = { save() {}, restore() {}, font: "", measureText: (text: string) => ({ width: text.replace(/\p{M}/gu, "").length * 11 }) } as unknown as CanvasRenderingContext2D;
const view = (pxPerM: number, center = { x: 0, z: 0 }): Map2dProjection => ({ center, pxPerM, widthPx: 4000, heightPx: 4000, dpr: 1 });
const signsAt = (pxPerM: number, map: RoomLayout = layout, own?: string, center?: { x: number; z: number }) => placeVillageSigns(pen, view(pxPerM, center), map, own);
const overlap = (a: VillageSign, b: VillageSign) => a.leftPx < b.leftPx + b.widthPx && b.leftPx < a.leftPx + a.widthPx && a.topPx < b.topPx + b.heightPx && b.topPx < a.topPx + a.heightPx;

test("every team house has its name once, from the smallest zoom on, and no two names touch", () => {
  for (const pxPerM of [7, 12, 24]) {
    const signs = signsAt(pxPerM);
    assert.deepEqual(signs.filter(({ kind }) => kind === "team").map(({ text }) => text).sort(), [...TEAMS].sort(), `${pxPerM} px/m`);
    signs.forEach((sign, i) => signs.slice(i + 1).forEach((other) => assert.ok(!overlap(sign, other), `${pxPerM} px/m: ${sign.text} on ${other.text}`)));
  }
});

test("a board stands on the far wall of its house and covers nothing inside", () => {
  for (const pxPerM of [8, 32]) {
    const boards = signsAt(pxPerM);
    for (const house of houses) {
      const board = boards.find(({ text }) => text === house.name)!, bottomM = (board.topPx + board.heightPx - 2000) / pxPerM, middleM = (board.leftPx + board.widthPx / 2 - 2000) / pxPerM;
      // The foot of the far wall lies at the north end of the house, or a little further south beside an alcove.
      assert.ok(bottomM < house.area.z - house.area.depth / 2 + house.area.depth * 0.35 - 1.5, `${house.name} at ${pxPerM} px/m`);
      assert.ok(Math.abs(middleM - house.area.x) < house.area.width / 2);
      const halfM = board.widthPx / 2 / pxPerM, topM = board.topPx / pxPerM;
      if (pxPerM === 32) for (const prop of layout.props.filter(({ x, z }) => Math.abs(x - house.area.x) < house.area.width / 2 && Math.abs(z - house.area.z) < house.area.depth / 2 && Math.abs(x - middleM) < halfM))
        assert.ok(prop.z - ((prop.elevation ?? 0) + roomPropDefinition(prop.asset)!.height) * 0.75 + 0.05 > bottomM - 0.4 || topM > prop.z, `${prop.asset} in ${house.name} rises behind the board`);
    }
  }
});

test("restrooms have no sign, and desks and team tables no second one", () => {
  const all = signsAt(32).map(({ text }) => text), old = placeMap2dRoomSigns(pen, view(32), layout).map(({ text }) => text), restroom = layout.zones.find(({ kind }) => kind === "restroom")!;
  assert.ok(namedInVillage(layout, restroom.id) && !all.includes(restroom.name) && !old.includes(restroom.name));
  for (const house of houses) assert.equal([...all, ...old].filter((text) => text === house.name).length, 1);
  assert.ok(!old.some((text) => text.includes("Office")), "the long name of a desk is not shown");
});

test("desks have a short plate only from nearby: their owner or their number", () => {
  assert.deepEqual(signsAt(DESK_PLATE_MIN_PX_PER_M - 1).filter(({ kind }) => kind === "desk"), []);
  const [first, second] = houses[0]!.desks, zones = layout.zones.map((zone) => (zone.id === first!.zoneId ? { ...zone, ownerUsername: "somchai" } : zone.id === second!.zoneId ? { ...zone, ownerUsername: "a.very.long.account.name.indeed" } : zone));
  const plates = signsAt(64, { ...layout, zones }, "Somchai", houses[0]!.area).filter(({ kind }) => kind === "desk"), own = plates.filter((plate) => plate.own);
  assert.deepEqual(own.map(({ text }) => text), ["somchai"]);
  assert.ok(plates.some(({ text }) => text.endsWith("…")) && plates.some(({ text }) => text === "3"));
  assert.ok(plates.every(({ widthPx, text }) => widthPx <= 1.5 * 64 + 1 && !text.includes("Office")));
});

test("people walk over the plates on the floor, and a board turns faint while somebody is behind it", () => {
  const signs = signsAt(64), onFloor = signs.filter(({ kind, depth }) => kind === "desk" && depth < -1e9);
  assert.ok(onFloor.length > 5);
  const board = signsAt(32).find(({ kind }) => kind === "team")!, alphas: number[] = [];
  const ctx = new Proxy({ globalAlpha: 1 } as Record<string, unknown>, { get: (target, key: string) => (key in target ? target[key] : (...args: unknown[]) => { if (key === "fillText") alphas.push(Number(target.globalAlpha) + args.length * 0); }), set: (target, key: string, value) => { target[key] = value; return true; } }) as unknown as CanvasRenderingContext2D;
  const behind = { x: (board.leftPx + board.widthPx / 2 - 2000) / 32, z: (board.topPx + board.heightPx - 2000) / 32 };
  drawVillageSign(ctx, view(32), board, []);
  ctx.globalAlpha = 1;
  drawVillageSign(ctx, view(32), board, [behind]);
  assert.ok(alphas[0] === 1 && alphas[1]! < 0.5);
});

test("maps from other generators keep the signs they had", () => {
  const plain = { ...layout, floors: [] };
  assert.deepEqual(signsAt(32, plain), []);
  assert.equal(namedInVillage(plain, layout.zones[0]!.id), false);
});

test("a board makes way for a tree that rises above the wall, and keeps the middle otherwise", () => {
  const wall = (x: number, z: number, length: number) => ({ x, z, length }) as WallPiece, straight = [wall(-5, 0, 10), wall(5, 0, 10)];
  assert.equal(boardPlace({ walls: straight, tall: [], middle: 0 }, 4).x, 0);
  assert.equal(boardPlace({ walls: straight, tall: [{ from: -1, to: 2 }], middle: 0 }, 4).x, -3);
  assert.equal(boardPlace({ walls: straight, tall: [{ from: -9, to: 9 }], middle: 0 }, 4).x, 0, "there is no other place");
  const alcove = boardPlace({ walls: [wall(-4, 0, 12), wall(6, -1.5, 8)], tall: [], middle: 1 }, 4);
  assert.deepEqual([alcove.x, alcove.wall.z], [0, 0], "it stands on one wall, not across the step beside an alcove");
});
