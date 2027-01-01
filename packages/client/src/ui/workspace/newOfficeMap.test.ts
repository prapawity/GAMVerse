import { addTemplateSports, countMeetingRoomSeats, generateResidentialVillage, readRoomLayout } from "@gammyverse/shared";
import { createOfficeWithLayout } from "./officeCreation";
import assert from "node:assert/strict";
import { test } from "node:test";
import { desksPerTeam, keptTeamCount, maxPeopleForOfficeMap, officeTeamCount, peopleCountFits, newOfficeMap, NEW_OFFICE_MAPS, teamsNeeded, type NewOfficeMapKind } from "./newOfficeMap";

test("new offices offer Village, Town and an unfurnished campus", () => {
  assert.deepEqual(Object.keys(NEW_OFFICE_MAPS), ["village", "town", "campus-empty"]);
});

test("every new office template contains the complete sports collection", () => {
  for (const kind of Object.keys(NEW_OFFICE_MAPS) as NewOfficeMapKind[]) {
    const layout = newOfficeMap({ kind, people: 7, teamNames: ["Sales", "Design"], seed: 3, language: "en" });
    for (const asset of ["activity-kart", "activity-race", "activity-chess", "activity-basketball", "activity-football", "activity-tennis", "activity-badminton", "activity-pingpong", "activity-golf"])
      assert.ok(layout.props.some(prop => prop.asset === asset), `${kind} supplies ${asset}`);
  }
});

test("new Village offices have personal rooms and all team and civic spaces", () => {
  const layout = newOfficeMap({ kind: "village", people: 7, teamNames: ["Sales", "Design"], seed: 3, language: "en" });
  const saved = readRoomLayout(JSON.parse(JSON.stringify({ layout })));
  const privateRooms = saved.zones.filter(zone => zone.kind === "private");
  assert.equal(privateRooms.length, 7);
  assert.ok(privateRooms.every(zone => zone.width === 5 && zone.depth === 5));
  const seats = countMeetingRoomSeats(saved.zones, saved.props);
  for (let team = 1; team <= 2; team += 1) {
    assert.equal(saved.zones.find(zone => zone.id === `team-${team}-lounge`)?.kind, "place");
    assert.equal(saved.zones.find(zone => zone.id === `team-${team}-table`)?.kind, "meeting");
    assert.equal(seats[`team-${team}-table`], team === 1 ? 4 : 3);
  }
  for (const name of ["Village square", "Village hall", "Large meeting room", "Sports court", "Village park"]) assert.ok(saved.zones.some(zone => zone.name === name), name);
  assert.equal(saved.props.length, layout.props.length);
});

test("Town population validation follows its supported map limit", () => {
  assert.equal(maxPeopleForOfficeMap("town"), 1000);
  assert.ok(peopleCountFits(1000, maxPeopleForOfficeMap("town")));
  assert.equal(peopleCountFits(1001, maxPeopleForOfficeMap("town")), false);
  assert.equal(maxPeopleForOfficeMap("village"), 1000);
  assert.equal(peopleCountFits(1001, maxPeopleForOfficeMap("village")), false);
});

test("Town limits teams to members when counts or the selected map change", () => {
  assert.equal(officeTeamCount(2, 4, "village"), 2);
  assert.equal(officeTeamCount(2, 4, "campus-empty"), 4);
  assert.equal(officeTeamCount(2, 4, "town"), 2, "switching to Town caps the chosen count");
  assert.equal(officeTeamCount(1, 2, "town"), 1, "reducing population caps teams");
  assert.equal(officeTeamCount(2, 8, "town"), 2, "editing team count cannot create empty teams");
  assert.equal(officeTeamCount(20, null, "town"), 2, "automatic team count is preserved");
  assert.equal(officeTeamCount(1000, 250, "town"), 245, "large Towns respect shared room-count limits");
  const teams = officeTeamCount(2, 8, "town");
  const layout = newOfficeMap({ kind: "town", people: 2, teamNames: Array.from({ length: teams }, (_, index) => `Team ${index + 1}`), seed: 7, language: "en" });
  assert.equal(layout.zones.filter(zone => zone.kind === "private").length, 2);
});

test("Town creates furnished private five-metre rooms and survives office persistence", () => {
  const layout = newOfficeMap({ kind: "town", people: 20, teamNames: ["Design", "Sales"], seed: 7, language: "en" });
  const saved = readRoomLayout(JSON.parse(JSON.stringify({ layout })));
  const rooms = saved.zones.filter(zone => zone.kind === "private");
  assert.equal(rooms.length, 20);
  assert.ok(rooms.every(room => room.width === 5 && room.depth === 5));
  assert.ok(saved.props.some(prop => prop.asset.includes("-desk")));
  assert.ok(saved.ground, "Town supplies painted ground for city rendering");
  assert.equal(saved.props.length, layout.props.length);
  assert.deepEqual(saved.zones.map(zone => zone.id), layout.zones.map(zone => zone.id));
});

test("people who do not divide evenly still get a desk each", () => {
  assert.equal(desksPerTeam(20, 2), 10);
  assert.equal(desksPerTeam(20, 3), 7);
  assert.equal(desksPerTeam(1, 4), 1);
  for (const [people, teams] of [[0, 1], [10, 0], [1.5, 1], [61, 2], [Number.NaN, 1]] as const) assert.ok(Number.isNaN(desksPerTeam(people, teams)), `${people} people in ${teams} teams`);
});

test("every kind of map has a desk for everybody under the names of the teams", () => {
  for (const kind of Object.keys(NEW_OFFICE_MAPS) as NewOfficeMapKind[]) {
    const { zones, props, spawnPoint } = newOfficeMap({ kind, people: 7, teamNames: ["Sales", "Design"], seed: 3, language: "en" }), desks = zones.filter((zone) => zone.kind === "private");
    assert.equal(desks.length, kind === "campus-empty" ? 28 : 7, kind);
    for (const [index, team] of ["Sales", "Design"].entries()) assert.equal(desks.filter((desk) => desk.name.startsWith(team)).length, kind === "campus-empty" ? 14 : index === 1 ? 3 : 4, kind);
    assert.ok(spawnPoint, kind);
    assert.equal(props.some((prop) => prop.asset.includes("-desk")), kind !== "campus-empty", kind);
  }
  assert.throws(() => newOfficeMap({ kind: "village", people: 40, teamNames: ["One"], seed: 1, language: "en" }), /Add more teams/);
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

test("all new Village populations receive private rooms and civic spaces", () => {
  for (const people of [130, 131, 139, 141]) {
    const teamCount = TEN_TEAM_NAMES.length;
    const options = { totalPeople: people, teamCount, peoplePerTeam: desksPerTeam(people, teamCount), teamNames: TEN_TEAM_NAMES, seed: 3, language: "en" as const };
    assert.deepEqual(newOfficeMap({ kind: "village", people, teamNames: TEN_TEAM_NAMES, seed: 3, language: "en" }), addTemplateSports(generateResidentialVillage(options).layout), `${people} people`);
  }
});

test("a different Village team count receives the same residential room program", () => {
  for (const teamNames of [TEN_TEAM_NAMES.slice(0, 9), [...TEN_TEAM_NAMES, "ทีมสิบเอ็ด"]]) {
    const expected = generateResidentialVillage({ totalPeople: 140, teamCount: teamNames.length, peoplePerTeam: desksPerTeam(140, teamNames.length), teamNames, seed: 3, language: "en" }).layout;
    assert.deepEqual(newOfficeMap({ kind: "village", people: 140, teamNames, seed: 3, language: "en" }), addTemplateSports(expected));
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
