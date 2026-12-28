import assert from "node:assert/strict";
import test from "node:test";
import type { RoomLayoutZone } from "@gammyverse/shared";
import { buildZoneMapRegions, zoneMapViewBox } from "./zoneMapModel";

const zone = (id: string, name: string, kind: RoomLayoutZone["kind"], x: number, z: number, size = 8): RoomLayoutZone => ({ id, name, kind, x, z, width: size, depth: size, color: "#fff" });
const ZONES = [
  zone("a", "T1 Office 01", "private", -90, -60),
  zone("b", "T1 Office 02", "private", -82, -60),
  zone("c", "T2 Office 01", "private", 40, -60),
  zone("th", "Town Hall", "meeting", 0, 0, 42),
  zone("m", "Meeting 3", "meeting", 0, 90, 20),
  zone("cafe", "Cafeteria", "meeting", 50, 0, 20),
  zone("wc", "Restroom", "restroom", 112, 90, 10),
];

test("team desks collapse into one team region with seats", () => {
  const regions = buildZoneMapRegions(ZONES);
  const team = regions.find((r) => r.id === "team-1")!;
  assert.equal(team.category, "team");
  assert.equal(team.label, "Team 1");
  assert.equal(team.seats.length, 2);
  assert.equal(regions.filter((r) => r.category === "team").length, 2);
});

test("shared rooms are categorised", () => {
  const byId = Object.fromEntries(buildZoneMapRegions(ZONES).map((r) => [r.id, r.category]));
  assert.deepEqual([byId.th, byId.m, byId.cafe, byId.wc], ["townhall", "meeting", "common", "restroom"]);
});

test("view box prefers layout dimensions", () => {
  assert.deepEqual(zoneMapViewBox({ dimensions: { width: 100, depth: 60 } }, { width: 1, depth: 1 }), { minX: -50, minZ: -30, width: 100, depth: 60 });
  assert.equal(zoneMapViewBox(null, { width: 10, depth: 10 }).width, 10);
});

test("paired village meetings use meeting colours and distinct numbered team and room names", async () => {
  const { generateVillage } = await import("@gammyverse/shared");
  const { layout } = generateVillage({ teamCount: 10, peoplePerTeam: 14, variant: "ten-teams-fourteen", teamNames: Array(10).fill("Engineering"), seed: 7 });
  for (const language of ["th", "en"] as const) {
    const regions = buildZoneMapRegions(layout.zones, layout, language);
    for (let i = 1; i <= 10; i += 1) {
      const team = regions.find(r => r.id === `team-${i}`)!, room = regions.find(r => r.id === `team-${i}-table`)!;
      assert.equal(room.category, "meeting");
      assert.equal(team.label, `${language === "en" ? "Team" : "ทีม"} ${String(i).padStart(2, "0")} · Engineering`);
      assert.equal(room.label, `${language === "en" ? "Meeting room" : "ห้องประชุม"} ${String(i).padStart(2, "0")} · Engineering`);
      assert.equal(team.teamNumber, i);
      assert.equal(room.teamNumber, i);
      assert.notEqual(team.label, room.label);
    }
  }
});

test("overview keeps screen-sized numbers apart and retains every team at phone and desktop sizes", async () => {
  const { generateVillage } = await import("@gammyverse/shared");
  const { overviewLabels, OVERVIEW_LETTERS_PX } = await import("./overviewLabels");
  const { layout } = generateVillage({teamCount:10,peoplePerTeam:14,variant:"ten-teams-fourteen",seed:7});
  const regions = buildZoneMapRegions(layout.zones,layout,"en");
  for (const scale of [1.3, 1.8, 2.2, 4]) for (const fontPx of [18,27]) {
    const labels = overviewLabels(regions,scale,fontPx);
    assert.equal(labels.filter(label=>label.category==="team").length,10);
    assert(OVERVIEW_LETTERS_PX>=16);
    for(const [i,a] of labels.entries()) for(const b of labels.slice(i+1)) assert(Math.abs(a.x-b.x)>=(a.widthM+b.widthM)/2 || Math.abs(a.z-b.z)>=(a.heightM+b.heightM)/2);
    assert(!labels.some(label=>label.id.startsWith("library")));
    assert([0,10].includes(labels.filter(label=>label.category==="meeting").length), "room badges appear consistently for all teams or none");
    const phone = overviewLabels(regions,scale,fontPx,false);
    assert.equal(phone.filter(label=>label.category==="team").length,10);
    assert.equal(phone.filter(label=>label.category==="meeting").length,0);
  }
});

test("a fractional phone scale keeps both last-column numbers, even at 150 percent", async () => {
  const { overviewLabels } = await import("./overviewLabels");
  // A 172 m village displayed at 233 CSS pixels. The last two centres are only 22.1 m apart.
  const teams = [46.05, 68.15].map((z, index) => ({
    id: index ? "team-10" : "team-8", teamNumber: index ? 10 : 8, label: index ? "Ten" : "Eight",
    category: "team" as const, seats: [], x: 33.35, z, width: 26.4, depth: 12.8,
  }));
  for (let px = 233; px <= 275; px++) {
    const labels = overviewLabels(teams, px / 172, 27, false);
    assert.deepEqual(labels.map(label => label.text), ["08", "10"], `height ${px}px`);
    assert.ok(labels[1]!.z - labels[0]!.z >= (labels[0]!.heightM + labels[1]!.heightM) / 2);
  }
});

test("omitting a crowded set of meeting numbers leaves space for landmarks", async () => {
  const { overviewLabels } = await import("./overviewLabels");
  const bounds = { x: 0, z: 0, width: 24, depth: 6, seats: [] };
  const regions = [
    ...[1, 2].map(teamNumber => ({ ...bounds, id: `team-${teamNumber}-table`, label: "Meeting", category: "meeting" as const, teamNumber })),
    { ...bounds, id: "cafe-1", label: "Café", category: "common" as const },
  ];
  const labels = overviewLabels(regions, 3);
  assert.deepEqual(labels.map(label => label.id), ["cafe-1"]);
});

test("overflow and hand-written desk IDs stay in their physical team house", async () => {
  const { generateVillage, tenTeamDeskZones } =
    await import("@gammyverse/shared");
  const { groupTeamZones } = await import("../../teamZones");
  const old = generateVillage({
    teamCount: 6,
    peoplePerTeam: 16,
    seed: 7,
  }).layout.zones.filter((z) => z.kind === "private");
  const target = generateVillage({
    teamCount: 10,
    peoplePerTeam: 14,
    variant: "ten-teams-fourteen",
    seed: 7,
  }).layout;
  const ordered = [
    ...old.filter((z) => Number(z.id.split("-").at(-1)) <= 14),
    ...old.filter((z) => Number(z.id.split("-").at(-1)) > 14),
  ];
  let at = 0;
  const layout = {
    ...target,
    zones: target.zones.map((zone) =>
      zone.kind !== "private"
        ? zone
        : { ...zone, ...(at < ordered.length ? { id: ordered[at++].id } : {}) },
    ),
  };
  assert(
    tenTeamDeskZones(layout, "team-7").some((z) => z.id === "team-1-office-15"),
  );
  tenTeamDeskZones(layout, "team-7")[0].id = "handmade-desk";
  tenTeamDeskZones(layout, "team-2")[0].id = "team-8-office-legacy";
  layout.zones.find((z) => z.id === "team-7-table")!.id = "old-meeting-seven";
  const groups = groupTeamZones(layout.zones, layout.floors);
  assert.deepEqual(
    groups.teams.map((t) => t.members.length),
    Array(10).fill(14),
  );
  assert(
    groups.teams
      .find((t) => t.id === "team-7")!
      .members.some((z) => z.id === "handmade-desk"),
  );
  assert(
    groups.teams
      .find((t) => t.id === "team-2")!
      .members.some((z) => z.id === "team-8-office-legacy"),
  );
  for (const team of groups.teams) {
    const floors = layout.floors!.filter((f) =>
      f.id.startsWith(team.id + "-offices-floor"),
    );
    assert(
      team.x - team.width / 2 >=
        Math.min(...floors.map((f) => f.x - f.width / 2)) - 1e-8,
    );
    assert(
      team.x + team.width / 2 <=
        Math.max(...floors.map((f) => f.x + f.width / 2)) + 1e-8,
    );
    const region = buildZoneMapRegions(layout.zones, layout, "en").find(
      (r) => r.id === team.id,
    )!;
    assert.equal(region.seats.length, 14);
    assert(
      region.label.startsWith("Team " + team.id.split("-")[1].padStart(2, "0")),
    );
    assert(region.width < 50);
  }
  const aliasedMeeting = buildZoneMapRegions(layout.zones, layout, "en").find(
    (r) => r.id === "old-meeting-seven",
  )!;
  assert.equal(aliasedMeeting.category, "meeting");
  assert.equal(aliasedMeeting.teamNumber, 7);
  const { drawMap2dSimplified } =
    await import("../../world/map2d/map2dSimplifiedDrawing");
  const blocks: number[][] = [];
  const ctx = {
    fillStyle: "",
    font: "",
    textAlign: "",
    textBaseline: "",
    fillRect(this: { fillStyle: string }, ...args: number[]) {
      if (this.fillStyle === "#cfe3f4") blocks.push(args);
    },
    fillText() {},
  } as unknown as CanvasRenderingContext2D;
  drawMap2dSimplified(
    ctx,
    {
      center: { x: 0, z: 0 },
      widthPx: 2000,
      heightPx: 2000,
      pxPerM: 1,
      dpr: 1,
    },
    layout,
  );
  assert.equal(blocks.length, 10);
  assert(
    blocks.every((rect) => rect[2] < 50 && rect[3] < 20),
    "simplified house blocks cannot span another house",
  );
  const { findHouses, houseDoors } =
    await import("../../world/firstPerson/houses");
  const front = layout.doors.find((d) => d.id === "team-7-table-door-s")!,
    wall = layout.walls.find((w) => w.id === front.wallId)!;
  const sign = houseDoors(layout, findHouses(layout)).find(
    (d) => d.x === wall.x + front.offset && d.z === wall.z,
  )!;
  assert.equal(sign.labels?.en, "Meeting 07");
});

test("room names that fit get paper on paired maps too, without displacing a team number", async () => {
  const { overviewLabels } = await import("./overviewLabels");
  const hall = { x: 0, z: 0, width: 30, depth: 8, seats: [], id: "atrium", category: "common" as const, label: "Atrium" };
  const team = { ...hall, id: "team-1", teamNumber: 1, category: "team" as const };
  assert.deepEqual(overviewLabels([hall, team], 4).map(label => label.text), ["01"]);
  assert.deepEqual(overviewLabels([hall, { ...team, z: 25 }], 4).map(label => label.text), ["01", "Atrium"]);
});
