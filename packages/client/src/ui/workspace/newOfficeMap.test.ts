import { countMeetingRoomSeats, generateVillage, isTenTeamVillage, readRoomLayout } from "@gammyverse/shared";
import { createOfficeWithLayout } from "./officeCreation";
import assert from "node:assert/strict";
import { test } from "node:test";
import { desksPerTeam, keptTeamCount, minimumTeamCount, newOfficeMap, NEW_OFFICE_MAPS, officeCreationCounts, teamCorrection, teamPeopleLimit, teamsNeeded, type NewOfficeMapKind } from "./newOfficeMap";
import { officeLayoutPreview } from "./officeLayoutPreview";

test("people who do not divide evenly still get a desk each", () => {
  assert.equal(desksPerTeam(20, 2), 14);
  assert.equal(desksPerTeam(20, 3), 14);
  assert.equal(desksPerTeam(1, 4), 14);
  assert.equal(desksPerTeam(43, 3), 15);
  for (const [people, teams] of [[0, 1], [10, 0], [1.5, 1], [61, 2], [Number.NaN, 1]] as const) assert.ok(Number.isNaN(desksPerTeam(people, teams)), `${people} people in ${teams} teams`);
});

test("a chosen village team can have thirty people while each campus keeps sixteen", () => {
  for (const people of [14, 15, 16, 17, 20, 24, 29, 30]) {
    assert.equal(desksPerTeam(people, 1, "village"), people);
    assert.equal(keptTeamCount(people, 1, "village"), 1);
    for (const kind of ["campus", "campus-empty"] as const) {
      assert.equal(Number.isNaN(desksPerTeam(people, 1, kind)), people > 16);
      assert.equal(keptTeamCount(people, 1, kind), people > 16 ? null : 1);
    }
  }
  assert.ok(Number.isNaN(desksPerTeam(31, 1, "village")));
  assert.equal(teamsNeeded(100), 7);
});

test("changing map kind keeps chosen teams and makes an unsupported size correctable", () => {
  const village = officeCreationCounts(30, 1, "village");
  assert.deepEqual(village, { teams: 1, desks: 30, valid: true, paired: true });
  for (const kind of ["campus", "campus-empty"] as const) {
    const changed = officeCreationCounts(30, village.teams, kind);
    assert.equal(changed.teams, 1);
    assert.equal(changed.valid, false);
    assert.equal(changed.paired, false, "an unsupported kind cannot request a preview");
    assert.equal(minimumTeamCount(30, kind), 2);
    assert.equal(teamPeopleLimit(kind), 16);
  }
  assert.deepEqual(officeCreationCounts(30, village.teams, "village"), village);
  assert.equal(minimumTeamCount(100, "village"), 4, "the help gives the actual minimum");
  assert.equal(teamPeopleLimit("village"), 30);
  for (const kind of Object.keys(NEW_OFFICE_MAPS) as NewOfficeMapKind[]) assert.equal(officeCreationCounts(100, null, kind).teams, 7, "automatic suggestions stay at sixteen");
});

test("a village that cannot fit its desk zones is refused before creating an office", () => {
  assert.equal(officeCreationCounts(4_001, 250, "village").valid, false);
  assert.throws(() => newOfficeMap({ kind: "village", people: 4_000, teamNames: Array(250).fill("Team"), seed: 7, language: "en" }), /too large to save/);
});

test("every kind of map has a desk for everybody under the names of the teams", () => {
  for (const kind of Object.keys(NEW_OFFICE_MAPS) as NewOfficeMapKind[]) {
    const { zones, props, spawnPoint } = newOfficeMap({ kind, people: 7, teamNames: ["Sales", "Design"], seed: 3, language: "en" }), desks = zones.filter((zone) => zone.kind === "private");
    assert.equal(desks.length, 28, kind);
    const prefixes = kind === "village" ? ["01 Sales · ", "02 Design · "] : ["Sales Office ", "Design Office "];
    for (const team of prefixes) assert.equal(desks.filter((desk) => desk.name.startsWith(team)).length, 14, kind);
    assert.ok(spawnPoint, kind);
    assert.equal(props.some((prop) => prop.asset.includes("-desk")), kind !== "campus-empty", kind);
  }
  assert.throws(() => newOfficeMap({ kind: "village", people: 40, teamNames: ["One"], seed: 1, language: "en" }), /Add more teams/);
});

for (const kind of ["village", "campus", "campus-empty"] as const) {
  const largest = kind === "village" ? 89 : 16;
  const make = (people: number, teams: number) => newOfficeMap({
    kind, people, teamNames: Array.from({ length: teams }, (_, i) => `Team ${i + 1}`), seed: 7, language: "en",
  });
  test(`${kind} gives each team its desks and meeting room, including at the team limit`, () => {
    for (const [people, chosen, expected] of [
      [20, 10, 14], [20, 2, 14], [3, 1, 14], [140, 10, 14], [141, 10, 15],
      [72, 3, 24], [100, null, 15], [20, largest, 14],
    ] as const) {
      const count = officeCreationCounts(people, chosen, kind), teams = chosen ?? 7;
      if (expected > 16 && kind !== "village") {
        assert.equal(count.valid, false);
        assert.throws(() => make(people, teams), /Maximum 16/);
        assert.equal(teamCorrection(people, teams, kind).teams, 5);
        continue;
      }
      assert.deepEqual(count, { teams, desks: expected, valid: true, paired: kind === "village" });
      const layout = make(people, teams), seats = countMeetingRoomSeats(layout.zones, layout.props);
      if (kind === "village") {
        assert.equal(isTenTeamVillage(layout), teams === 10 && expected === 14);
        const preview = officeLayoutPreview(layout);
        assert.equal(preview.meetingRooms, teams);
        assert.equal(preview.desks, expected * teams);
        assert.equal(new Set(preview.rectangles.filter(rect => rect.kind === "meeting").map(rect => rect.team)).size, teams);
      }
      for (let team = 1; team <= teams; team++) {
        const id = `team-${team}`;
        assert.equal(layout.zones.filter(zone => zone.kind === "private" && zone.id.startsWith(`${id}-office-`)).length, expected);
        const room = layout.zones.find(zone => kind === "village" ? zone.id === `${id}-table` : zone.name === `Meeting ${team}`);
        assert.ok(room && room.kind === "meeting", id);
        if (kind === "village") assert.equal(seats[room.id], expected);
        else if (kind === "campus") assert.ok((seats[room.id] ?? 0) >= expected, room.id);
        else assert.equal(seats[room.id] ?? 0, 0, "the same room is left for custom furnishing");
      }
    }
  });

  test(`${kind} refuses the next team before generation and always offers a fitting count when possible`, () => {
    const invalid = officeCreationCounts(20, largest + 1, kind);
    assert.equal(invalid.valid, false);
    assert.equal(invalid.paired, false);
    const correction = teamCorrection(20, largest + 1, kind);
    assert.equal(correction.teams, largest);
    assert.throws(() => make(20, largest + 1), { message: correction.problem });
    const maxPeople = kind === "village" ? 1290 : 225;
    for (let people = 1; people <= maxPeople; people++) {
      const automatic = officeCreationCounts(people, null, kind);
      assert.ok(automatic.valid, `${people} members`);
      const preferred = Math.ceil(people / 16);
      if (officeCreationCounts(people, preferred, kind).valid) assert.equal(automatic.teams, preferred);
      assert.ok(automatic.teams * automatic.desks >= people);
      assert.ok(automatic.desks >= 14);
    }
    const none = officeCreationCounts(maxPeople + 1, null, kind);
    assert.equal(none.valid, false);
    assert.equal(teamCorrection(maxPeople + 1, none.teams, kind).teams, null);
  });
}

test("when rounding exceeds the zone budget, suggestions and corrections work for the entered headcount", () => {
  assert.deepEqual(officeCreationCounts(1249, null, "village"), { teams: 74, desks: 17, valid: true, paired: true });
  assert.equal(teamCorrection(1249, 79, "village").teams, 74);
  assert.equal(teamCorrection(1250, 52, "village").teams, 74, "the viable counts can have gaps");
  for (const kind of ["campus", "campus-empty"] as const) {
    assert.equal(teamCorrection(225, 16, kind).teams, 15);
    assert.deepEqual(officeCreationCounts(225, null, kind), { teams: 15, desks: 15, valid: true, paired: false });
  }
});

test("100 people are not refused: the number of teams is found by itself", () => {
  assert.deepEqual([1, 16, 17, 20, 100, 4_000].map(teamsNeeded), [1, 1, 2, 2, 7, 250]);
  for (const people of [1, 33, 100, 150, 4_000]) assert.ok(!Number.isNaN(desksPerTeam(people, teamsNeeded(people))), `${people} people`);
  assert.equal(teamsNeeded(Number.NaN), 1);
  assert.equal(keptTeamCount(100, 10), 10, "a chosen number stays while it is enough");
  assert.deepEqual([keptTeamCount(100, 2), keptTeamCount(100, null)], [null, null]);
});

test("a village gets the names of its places in the language of the person who makes it", () => {
  const names = (language: "th" | "en") => newOfficeMap({ kind: "village", people: 20, teamNames: ["บัญชี", "ขาย"], seed: 3, language }).zones.filter(({ kind }) => kind !== "private").map(({ name }) => name);
  const thai = names("th"), english = names("en");
  for (const name of ["ลานหมู่บ้าน", "คาเฟ่"]) assert.ok(thai.includes(name), name);
  assert.deepEqual(thai.filter((name) => /[A-Za-z]/.test(name)), [], "no English name in a Thai village");
  for (const name of ["Village square", "Café"]) assert.ok(english.includes(name), name);
});


const TEN_TEAM_NAMES = ["ทีมบัญชีและการเงินกลาง", "ทีมพัฒนาระบบสำนักงาน", "Customer Experience", "Research and Design", "ทีมบุคคลและสวัสดิการ", "Operations and Support", "ทีมขายและดูแลลูกค้า", "Product Engineering", "ทีมข้อมูลและวิเคราะห์", "Quality and Delivery"];

for (const language of ["th", "en"] as const) {
  test(`existing village inputs create ten teams with fourteen desks and real meeting seats (${language})`, () => {
    const layout = newOfficeMap({ kind: "village", people: 140, teamNames: TEN_TEAM_NAMES, seed: 3, language });
    const saved = readRoomLayout(JSON.parse(JSON.stringify({ layout })));
    assert.equal(isTenTeamVillage(saved), true, "creation keeps the ten-team preset");
    assert.equal(saved.zones.filter(zone => zone.kind === "private").length, 140);
    const seats = countMeetingRoomSeats(saved.zones, saved.props);
    TEN_TEAM_NAMES.forEach((name, index) => {
      const team = `team-${index + 1}`;
      const desks = saved.zones.filter(zone => zone.id.startsWith(`${team}-office-`));
      assert.equal(desks.length, 14, name);
      const meeting = saved.zones.find(zone => zone.id === `${team}-table`);
      assert.ok(meeting, name);
      assert.equal(meeting.kind, "meeting");
      assert.ok(meeting.name.includes(name), meeting.name);
      assert.equal(seats[meeting.id], 14, name);
    });
    assert.deepEqual(saved.zones.map(zone => zone.id), layout.zones.map(zone => zone.id), "persistence preserves every room");
    assert.equal(saved.props.length, layout.props.length, "persistence preserves all real seats and furniture");
  });
}

test("nearby head counts use the shared rounded team size rule", () => {
  for (const people of [130, 131, 139, 141]) {
    const teamCount = TEN_TEAM_NAMES.length;
    const options = { teamCount, peoplePerTeam: desksPerTeam(people, teamCount), teamNames: TEN_TEAM_NAMES, seed: 3, language: "en" as const };
    assert.deepEqual(newOfficeMap({ kind: "village", people, teamNames: TEN_TEAM_NAMES, seed: 3, language: "en" }), generateVillage(options).layout, `${people} people`);
  }
});

test("140 people with a different team count use the shared team size rule", () => {
  for (const teamNames of [TEN_TEAM_NAMES.slice(0, 9), [...TEN_TEAM_NAMES, "ทีมสิบเอ็ด"]]) {
    const expected = generateVillage({ teamCount: teamNames.length, peoplePerTeam: desksPerTeam(140, teamNames.length), teamNames, seed: 3, language: "en" }).layout;
    assert.deepEqual(newOfficeMap({ kind: "village", people: 140, teamNames, seed: 3, language: "en" }), expected);
  }
});

test("submit sends the real ten-team layout and all its furniture through the existing creation sequence", async () => {
  const layout = newOfficeMap({ kind: "village", people: 140, teamNames: TEN_TEAM_NAMES, seed: 3, language: "th" });
  const calls: { url: string; body: Record<string, unknown> }[] = [];
  const office = { id: "test-office", name: "Test", ownerUsername: "owner", role: "owner" as const };
  const fetcher: typeof fetch = async (url, options) => {
    calls.push({ url: String(url), body: JSON.parse(String(options?.body)) });
    const body = calls.length === 1 ? { office } : calls.length === 2 ? { config: { version: 1 } } : { props: layout.props };
    return new Response(JSON.stringify(body), { status: calls.length === 1 ? 201 : 200 });
  };
  assert.deepEqual(await createOfficeWithLayout({ endpoint: "https://fixture.invalid", name: "Test", layout, fetcher }), { ok: true, office });
  assert.deepEqual(calls.map(call => call.url), ["https://fixture.invalid/offices", "https://fixture.invalid/offices/test-office/map", "https://fixture.invalid/offices/test-office/props"]);
  assert.deepEqual(calls[1]!.body.layout, JSON.parse(JSON.stringify(layout)));
  assert.deepEqual(calls[2]!.body.props, JSON.parse(JSON.stringify(layout.props)));
  const stored = readRoomLayout({ layout: calls[1]!.body.layout });
  assert.equal(countMeetingRoomSeats(stored.zones, stored.props)["team-10-table"], 14);
});
