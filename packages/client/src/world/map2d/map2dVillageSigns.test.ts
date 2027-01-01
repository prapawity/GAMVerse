import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { personSettings } from "../../settings/browserSettings";
import { generateVillage, groundHeight, roomPropDefinition, teamHouses, wallPieces, type RoomLayout } from "@gammyverse/shared";
import { placeMap2dRoomSigns } from "./map2dRoomLabels";
import { DESK_PLATE_MIN_PX_PER_M, drawVillageSign, namedInVillage, placeVillageSigns, platePlace, type VillageSign } from "./map2dVillageSigns";
import type { Map2dProjection } from "./map2dProjection";
import { propBoxOnScreen } from "./map2dPropEditing";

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

const VILLAGES = ([[1, 5], [2, 4], [8, 8], [20, 10]] as const).flatMap(([teamCount, peoplePerTeam]) => [1, 2, 3].map((seed) => generateVillage({ teamCount, peoplePerTeam, seed, teamNames: TEAMS.slice(0, teamCount), language: "th" }).layout));

test("no team name is cut at the smallest zoom, and no two boards touch, in villages of every size", () => {
  for (const map of VILLAGES) for (const pxPerM of [6, 8]) {
    const boards = signsAt(pxPerM, map), names = teamHouses(map).map(({ name }) => name);
    assert.deepEqual(boards.filter(({ kind }) => kind === "team").map(({ text }) => text).sort(), names.sort());
    boards.forEach((board, i) => boards.slice(i + 1).forEach((other) => assert.ok(!overlap(board, other), `${pxPerM} px/m: ${board.text} on ${other.text}`)));
  }
});

test("near enough to see them, a board covers no screen, picture, tree or tall landmark of its house, also where the house has an alcove", () => {
  let alcoves = 0;
  for (const map of VILLAGES) {
    const pxPerM = 32, p = { ...view(pxPerM), widthPx: 30_000, heightPx: 30_000, heightAt: groundHeight(map) }, boards = placeVillageSigns(pen, p, map).filter(({ kind }) => kind === "team"), far = wallPieces(map).filter(({ axis, lowIn2d, post }) => axis === "horizontal" && !lowIn2d && !post);
    teamHouses(map).forEach(({ name, area, parts }) => {
      const board = boards.find((sign) => sign.text === name && Math.abs((sign.leftPx + sign.widthPx / 2 - 15_000) / pxPerM - area.x) < area.width / 2)!;
      for (const prop of map.props.filter(({ asset, x, z }) => parts.some((floor) => Math.abs(x - floor.x) < floor.width / 2 && Math.abs(z - floor.z) < floor.depth / 2) && (roomPropDefinition(asset)!.wallMounted || roomPropDefinition(asset)!.height > 1.8))) {
        const box = propBoxOnScreen(p, prop), across = Math.min(box.right, board.leftPx + board.widthPx) - Math.max(box.left, board.leftPx), down = Math.min(box.bottom, board.topPx + board.heightPx) - Math.max(box.top, board.topPx);
        assert.ok(across <= 3 || down < 0.3 * pxPerM, `${name}: ${down} px of ${prop.asset}`);
      }
      if (new Set(far.filter(({ x, z }) => Math.abs(x - area.x) < area.width / 2 && Math.abs(z - area.z) < area.depth / 2 + 0.5 && z < area.z).map(({ z }) => z.toFixed(1))).size > 1) alcoves += 1;
    });
  }
  assert.ok(alcoves > 10, `${alcoves} houses with an alcove`);
});

test("squares and gardens have a board at their far edge, also zoomed out", () => {
  const boards = signsAt(8), square = layout.zones.find(({ id }) => id === "square-1")!, board = boards.find(({ text }) => text === square.name)!;
  assert.equal(board.kind, "room");
  assert.ok(Math.abs((board.topPx + board.heightPx - 2000) / 8 - (square.z - square.depth / 2)) < 0.3, "it stands on the ground, outside of the square");
  assert.ok(!placeMap2dRoomSigns(pen, view(48), layout).some(({ text }) => text === square.name), "and it has no second one");
});

test("a team name with no end is cut, and a house at the edge of the screen shows as much of its name as it can", () => {
  const long = { ...layout, zones: layout.zones.map((zone) => (zone.id === houses[0]!.tableId ? { ...zone, name: "ฝ่าย".repeat(40) } : zone)) };
  const cut = signsAt(8, long).find(({ text }) => text.endsWith("…"))!;
  assert.ok(cut.widthPx <= 340);
  const { x, z } = houses.find(({ name }) => name === "บริการลูกค้า")!.area, narrow = placeVillageSigns(pen, { ...view(8, { x: x + 20, z }), widthPx: 390 }, layout).find(({ text }) => text === "บริการลูกค้า")!;
  const plain = signsAt(8, layout, undefined, { x: x + 20, z }).find(({ text }) => text === "บริการลูกค้า")!;
  assert.ok(narrow.leftPx > plain.leftPx - (2000 - 195), `it moves in from ${plain.leftPx - 1805} to ${narrow.leftPx}`);
});

test("the plate of a desk on the near wall moves out from behind the chairs of the terrace", () => {
  const desk = { x: 10, width: 2 };
  assert.equal(platePlace(desk, [], 0.4), 10);
  assert.equal(platePlace(desk, [{ from: 9.5, to: 10.3 }], 0.4), 10.5);
  assert.equal(platePlace(desk, [{ from: 9.5, to: 10.3 }, { from: 10.6, to: 12 }], 0.4), 9.3, "not behind the next one");
  assert.equal(platePlace(desk, [{ from: 8, to: 12 }], 0.4), 10, "it stays with its desk where all of it is hidden");
  // Desk 7 of the team in the second house was hidden behind a deck chair.
  const p = { ...view(64, houses[1]!.area), heightAt: groundHeight(layout) }, plates = placeVillageSigns(pen, p, layout).filter(({ kind, depth }) => kind === "desk" && depth > -1e8), chairs = layout.props.filter(({ asset }) => asset.startsWith("gv-deck-chair") || asset.startsWith("gv-bench-park"));
  const hidden = plates.filter((plate) => chairs.some((chair) => { const box = propBoxOnScreen(p, chair); return chair.z > plate.depth && box.left < plate.leftPx + plate.widthPx - 2 && box.right > plate.leftPx + 2 && box.top < plate.topPx + plate.heightPx && box.bottom > plate.topPx; }));
  assert.deepEqual(hidden.map(({ text }) => text), []);
  assert.ok(plates.length > 10 && chairs.length > 3, `${plates.length} plates, ${chairs.length} chairs`);
});

function useEnglishSigns(t: TestContext) {
  const language = personSettings.shown().language;
  t.after(() => { personSettings.change({ language }); });
  personSettings.change({ language: "en" });
}

for (const seed of [1, 7, 101]) test(`paired team buildings have separate readable boards on their own walls, seed ${seed}`, (t) => {
  useEnglishSigns(t);
  const map = generateVillage({ teamCount: 10, peoplePerTeam: 14, variant: "ten-teams-fourteen", seed, teamNames: Array(10).fill("Customer Care") }).layout;
  const p = { ...view(32), widthPx: 20_000, heightPx: 20_000 };
  const signs = placeVillageSigns(pen, p, map);
  assert.equal(signs.filter(sign => /^Meeting \d{2}/.test(sign.text)).length, 10);
  assert.equal(signs.filter(sign => /^Team \d{2}/.test(sign.text)).length, 10);
  for (let team = 1; team <= 10; team += 1) {
    const number = String(team).padStart(2, "0"), office = map.floors!.filter(f => f.id.startsWith(`team-${team}-offices-floor`));
    const board = signs.find(sign => sign.text.startsWith(`Team ${number}`))!;
    const centerX = (board.leftPx + board.widthPx / 2 - p.widthPx / 2) / p.pxPerM;
    assert(office.some(f => Math.abs(centerX - f.x) < f.width / 2), `team ${number} sign stays on its office`);
    assert(signs.find(sign => sign.text === `Meeting ${number} · 14 seats`));
  }
  for (const [i, sign] of signs.entries()) for (const other of signs.slice(i + 1)) assert(!overlap(sign, other), `${sign.text} overlaps ${other.text}`);
});

for (const seed of [1, 7, 101]) test(`paired buildings keep twenty separate boards with duplicate long names, seed ${seed}`, (t) => {
  useEnglishSigns(t);
  const map = generateVillage({ teamCount: 10, peoplePerTeam: 14, variant: "ten-teams-fourteen", seed, teamNames: Array(10).fill("Customer experience") }).layout;
  for (const pxPerM of [6, 8, 12, 24]) {
    const p = { ...view(pxPerM), widthPx: 20_000, heightPx: 20_000 }, signs = placeVillageSigns(pen, p, map);
    assert.equal(signs.filter(s => /^Team \d{2}/.test(s.text)).length, 10, `team boards at ${pxPerM}`);
    assert.equal(signs.filter(s => /^Meeting \d{2}/.test(s.text)).length, 10, `meeting boards at ${pxPerM}`);
    assert(signs.every(s => !s.text.includes("…")), "the role and number are never cut");
    for (const [i, sign] of signs.entries()) for (const other of signs.slice(i + 1)) assert(!overlap(sign, other), `${pxPerM}: ${sign.text} overlaps ${other.text}`);
  }
});

test("paired boards use the chosen language and actual room capacity", () => {
  const previous = personSettings.shown().language;
  try {
    const map = generateVillage({ teamCount: 10, peoplePerTeam: 14, variant: "ten-teams-fourteen", seed: 7, teamNames: Array(10).fill("ฝ่ายดูแลลูกค้า") }).layout;
    const p = { ...view(48), widthPx: 20_000, heightPx: 20_000 };
    personSettings.change({ language: "th" });
    assert.equal(placeVillageSigns(pen, p, map).filter(s => /^ประชุม \d{2} · 14 ที่นั่ง/.test(s.text)).length, 10);
    personSettings.change({ language: "en" });
    assert.equal(placeVillageSigns(pen, p, map).filter(s => /^Meeting \d{2} · 14 seats/.test(s.text)).length, 10);
    const room = map.zones.find(z => z.id === "team-1-table")!;
    const chair = map.props.find(p => roomPropDefinition(p.asset)?.interaction === "sit" && Math.abs(p.x - room.x) < room.width / 2 && Math.abs(p.z - room.z) < room.depth / 2)!;
    assert(placeVillageSigns(pen, p, { ...map, props: map.props.filter(p => p !== chair) }).some(s => s.text === "Meeting 01 · 13 seats"));
  } finally { personSettings.change({ language: previous }); }
});
