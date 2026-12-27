import assert from "node:assert/strict";
import test from "node:test";
import { generateVillage, teamHouses, type RoomLayout } from "@gammyverse/shared";
import { ROOM_SIGN } from "./roomSign";
import { createTeamZoneLabels, houseLabelPlace, showsZoneOutlines, zoneSign, zoneSignPlace } from "./teamZoneLabels";

test("3D team signs share team names, sit over their rooms and have light words on wood", () => {
  const layout = {
    zones: [
      { id: "team-1-office-01", name: "Design Office 01", kind: "private", x: 4, z: 6, width: 4, depth: 4, color: "#ffffff" },
      { id: "team-1-office-02", name: "Design Office 02", kind: "private", x: 8, z: 6, width: 4, depth: 4, color: "#ffffff" },
      { id: "meeting", name: "Meeting Room", kind: "meeting", x: 8, z: 16, width: 4, depth: 4, color: "#ffffff" },
    ],
    walls: [{ x: 4, z: 6, height: 3 }, { x: 8, z: 6, height: 4 }],
  } as RoomLayout;
  const fills: string[] = [], words: string[] = [];
  const context = {
    fillStyle: "",
    measureText: () => ({ width: 120 }),
    fillRect() { fills.push(this.fillStyle); },
    fillText(text: string) { words.push(text, this.fillStyle); },
  };
  const previousDocument = globalThis.document;
  Object.assign(globalThis, { document: { createElement: () => ({ getContext: () => context }) } });
  try {
    const labels = createTeamZoneLabels(layout, 100, 50);
    assert.equal(labels.length, 1);
    const [label] = labels;
    assert.equal(label.name, "Team zone: Design");
    assert.deepEqual(label.position.toArray(), [106, 24, 56]);
    assert.deepEqual(fills, [ROOM_SIGN.frame, ROOM_SIGN.board]);
    assert.deepEqual(words, ["Design", ROOM_SIGN.words]);
    assert.equal(label.visible, false, "shown only from far above");
    label.material.map?.dispose();
    label.material.dispose();
  } finally {
    Object.assign(globalThis, { document: previousDocument });
  }
});

test("the board of a team house stands on its far wall, low enough that it is seen over its own house", () => {
  const { layout } = generateVillage({ teamCount: 8, peoplePerTeam: 8 }), houses = teamHouses(layout);
  assert.equal(houses.length, 8);
  for (const house of houses) {
    const { x, y, z } = houseLabelPlace(house, layout.walls, 1.5);
    assert.deepEqual([x, z], [house.area.x, house.area.z - house.area.depth / 2]);
    assert.ok(y > 1.5 + 2.6 && y < 1.5 + 5, `${house.name}: ${y} m`);
  }
});

test("in a village free desks show their number, and team tables and restrooms have no second sign", () => {
  const { layout } = generateVillage({ teamCount: 2, peoplePerTeam: 4 }), houses = teamHouses(layout), zone = (id: string) => layout.zones.find((one) => one.id === id)!, [first, second] = houses[0]!.desks;
  assert.deepEqual([zoneSign(zone(first!.zoneId), houses).text, zoneSign(zone(second!.zoneId), houses).text], ["1", "2"]);
  assert.ok(zoneSign(zone(first!.zoneId), houses).heightM < zoneSign(zone("cafe-1"), houses).heightM);
  assert.equal(zoneSign({ ...zone(first!.zoneId), ownerUsername: "somchai" }, houses).silent, true);
  assert.equal(zoneSign(zone(houses[0]!.tableId), houses).silent, true);
  assert.equal(zoneSign(zone("restroom-1"), houses).silent, true);
  assert.equal(zoneSign(zone("cafe-1"), houses).silent, false);
  // Maps from other generators keep the signs they had.
  assert.deepEqual(zoneSign(zone(first!.zoneId), []), { text: "Available desk", heightM: 0.62, silent: false });
  assert.equal(zoneSign(zone("restroom-1"), []).silent, false);
});

test("the lines around areas are hidden in a village unless one edits the map", () => {
  const houses = teamHouses(generateVillage({ teamCount: 1, peoplePerTeam: 5 }).layout);
  assert.deepEqual([showsZoneOutlines(false, houses), showsZoneOutlines(true, houses), showsZoneOutlines(false, [])], [false, true, true]);
});

test("the sign of the square stands at its far edge, not in the fountain in its middle", () => {
  const { layout } = generateVillage({ teamCount: 8, peoplePerTeam: 8 }), houses = teamHouses(layout), square = layout.zones.find(({ id }) => id === "square-1")!;
  const { x, z } = zoneSignPlace(square, houses);
  assert.equal(x, square.x);
  assert.ok(z < square.z - square.depth / 2 + 1 && z > square.z - square.depth / 2, "inside, at the far edge");
  const meeting = layout.zones.find(({ kind }) => kind === "meeting")!;
  assert.deepEqual(zoneSignPlace(meeting, houses), { x: meeting.x, z: meeting.z });
  assert.deepEqual(zoneSignPlace(square, []), { x: square.x, z: square.z }, "maps from other generators keep their signs");
});

test("numbered village desk names keep the team label on the map and house entrance", async () => {
  const { TEN_TEAM_VILLAGE_VARIANT } = await import("@gammyverse/shared");
  const { groupTeamZones } = await import("../teamZones");
  const { buildZoneMapRegions } = await import("../ui/zoneMap/zoneMapModel");
  const { findHouses, houseDoors } = await import("./firstPerson/houses");
  const { layout } = generateVillage({ teamCount: 10, peoplePerTeam: 14, variant: TEN_TEAM_VILLAGE_VARIANT, teamNames: ["Sales", "ทีมบัญชีและการเงินกลาง"], seed: 7 });
  assert.deepEqual(groupTeamZones(layout.zones).teams.slice(0, 2).map(team => team.label), ["01 Sales", "02 ทีมบัญชีและการเงินกลาง"]);
  assert.equal(buildZoneMapRegions(layout.zones).find(region => region.id === "team-1")?.label, "01 Sales");
  const door = layout.doors.find(door => door.id === "team-1-door-front")!, wall = layout.walls.find(wall => wall.id === door.wallId)!;
  const front = houseDoors(layout, findHouses(layout)).find(front => front.x === wall.x + door.offset && front.z === wall.z);
  assert.equal(front?.label, "Team 01 · Sales");
});

test("paired 3D signs have separate building anchors and update their language", async () => {
  const { personSettings } = await import("../settings/browserSettings");
  const previous = personSettings.shown().language, previousDocument = globalThis.document;
  const context = { measureText: (text: string) => ({ width: text.length * 20 }), fillRect() {}, fillText() {}, fillStyle: "" };
  Object.assign(globalThis, { document: { createElement: () => ({ getContext: () => context }) } });
  const labels: ReturnType<typeof createTeamZoneLabels> = [];
  try {
    personSettings.change({ language: "en" });
    const { layout } = generateVillage({ teamCount: 10, peoplePerTeam: 14, variant: "ten-teams-fourteen", seed: 7, teamNames: Array(10).fill("Care") });
    labels.push(...createTeamZoneLabels(layout, 0, 0));
    assert.equal(labels.length, 20);
    for (let i = 1; i <= 10; i += 1) {
      const office = labels.find(s => s.userData.placeId === `team-${i}`)!, meeting = labels.find(s => s.userData.placeId === `team-${i}-table`)!;
      assert(layout.floors!.filter(f => f.id.startsWith(`team-${i}-offices-floor`)).some(f => Math.abs(office.position.x - f.x) <= f.width / 2));
      const zone = layout.zones.find(z => z.id === `team-${i}-table`)!;
      assert.equal(meeting.position.x, zone.x);
      assert.equal(meeting.position.z, zone.z - zone.depth / 2);
      assert.equal(meeting.name, `Meeting ${String(i).padStart(2, "0")} · 14 seats`);
    }
    personSettings.change({ language: "th" });
    for (const label of labels) label.onBeforeRender(...([] as unknown as Parameters<typeof label.onBeforeRender>));
    assert.equal(labels.find(s => s.userData.placeId === "team-1")!.name, "ทีม 01 · Care");
    assert.equal(labels.find(s => s.userData.placeId === "team-1-table")!.name, "ประชุม 01 · 14 ที่นั่ง");
  } finally {
    labels.forEach(label => { label.material.map?.dispose(); label.material.dispose(); });
    personSettings.change({ language: previous });
    Object.assign(globalThis, { document: previousDocument });
  }
});
