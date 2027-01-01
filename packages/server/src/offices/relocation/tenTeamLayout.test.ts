import assert from "node:assert/strict";
import test from "node:test";
import {
  countMeetingRoomSeats,
  generateCampusMap,
  generateVillage,
  isTenTeamVillage,
  teamHouses,
  teamNameFromDeskName,
  tenTeamVillageEntries,
  type RoomLayout,
  type RoomLayoutProp,
  type VillageSwitch,
} from "@gammyverse/shared";
import { VillageProblem, type VillageSnapshot } from "../village/types.js";
import { planOfficeSwitch, previewOfficeSwitch, villageStatus } from "./officePlan.js";
import { reviewDestination } from "./reviewDestination.js";

const names = ["ทีมผลิตภัณฑ์", "Sales", "Support", "People", "IT", "Ops", "Design", "Engineering", "QA", "Research"];
const base = { teamCount: 10, teamNames: names, peoplePerTeam: 14, seed: 7 };
const campus = generateCampusMap({ ...base, totalPeople: 140 }).layout;
function source(layout: RoomLayout, people = 140): VillageSnapshot {
  return {
    officeId: "transfer",
    actor: "owner",
    state: "original",
    layout,
    shelf: [],
    opposite: null,
    bookedRoomIds: [],
    bookedCount: 0,
    requiredSeats: {},
    rawConfig: { version: 1, layout },
    rawProps: layout.props,
    versions: { configVersion: 1, propsVersion: 2, desksVersion: 3, people, transferVersion: 0, bookedRooms: [], reservations: 0 },
  };
}
const preview = (state: VillageSnapshot) => previewOfficeSwitch(state, "th", { action: "expand" });
const failure = (code: string) => (e: unknown) => e instanceof VillageProblem && e.code === code;

test("paired houses outside the preset remain ordinary villages for transfers", () => {
  for (const [teamCount, peoplePerTeam] of [[10, 15], [11, 14]] as const) {
    const layout = generateVillage({ teamCount, peoplePerTeam }).layout;
    const state = source(layout, teamCount * peoplePerTeam);
    assert.equal(villageStatus(state).state, "native");
    assert.equal(villageStatus(state).tenTeams, undefined);
    assert.equal(tenTeamVillageEntries(layout).length, teamCount);
    assert.equal(preview(state).blocked, "limit");
  }
});

test("an ordinary 10 × 14 move leaves the preset available for explicit expansion", () => {
  const original = source(campus);
  const move = planOfficeSwitch(original, "en", { action: "move", language: "en", versions: original.versions });
  const moved: VillageSnapshot = { ...source(move.layout), state: "village", tenTeams: false, shelf: move.shelf };
  assert.equal(Object.hasOwn(villageStatus(moved), "tenTeams"), false);
  const expansion = preview(moved);
  assert.equal(expansion.blocked, undefined);
  assert.equal(expansion.layout.props.filter(p => p.asset.startsWith("activity-")).length, 9);
  assert.throws(() => planOfficeSwitch(moved, "th", expansion, { activityGolf: true }), (error) =>
    error instanceof VillageProblem && error.code === "stale");
  assert.ok(isTenTeamVillage(planOfficeSwitch(moved, "th", expansion).layout));
});

test("all Campus desk IDs and twelve simultaneous bookings survive a 140-person preview and confirmation", () => {
  const layout = structuredClone(campus);
  const desks = layout.zones.filter((zone) => zone.kind === "private");
  desks[0]!.ownerUsername = "owner";
  const state = source(layout);
  const rooms = layout.zones.filter((zone) => zone.kind === "meeting");
  state.bookedRoomIds = rooms.map((room) => room.id).sort();
  state.requiredSeats = Object.fromEntries(rooms.map((room, i) => [room.id, i === 0 ? 32 : i < 5 ? 14 : 4]));
  state.bookedCount = rooms.length;
  state.versions.bookedRooms = state.bookedRoomIds;
  state.versions.reservations = state.bookedCount;
  const original = structuredClone(state);
  const view = preview(state);
  assert.equal(view.blocked, undefined);
  assert.equal(view.desks, 140);
  assert.equal(view.ownedDesks, 1);
  assert.equal(view.bookings, 12);
  assert.equal(view.issues?.length, 0);
  assert.ok(view.previewKey);
  const request: VillageSwitch = { action: "expand", versions: view.versions, language: "th", previewKey: view.previewKey };
  const plan = planOfficeSwitch(state, "th", request);
  assert.deepEqual(state, original);
  assert.deepEqual(view.layout, plan.layout);
  assert.ok(isTenTeamVillage(plan.layout));
  const carried = plan.layout.zones.filter((zone) => zone.kind === "private");
  assert.deepEqual(new Set(carried.map((zone) => zone.id)), new Set(desks.map((zone) => zone.id)));
  assert.equal(carried.find((desk) => desk.id === desks[0]!.id)?.ownerUsername, "owner");
  const seats = countMeetingRoomSeats(plan.layout.zones, plan.layout.props);
  for (const id of state.bookedRoomIds) assert.ok(seats[id]! >= state.requiredSeats[id]!, id);
  const teams = teamHouses(plan.layout);
  assert.equal(teams.length, 10);
  for (const team of teams) {
    assert.equal(team.desks.length, 14);
    assert.equal(seats[team.tableId], 14);
  }
  for (const name of names)
    assert.ok(
      carried.some((zone) => zone.name.startsWith(name)),
      name,
    );
  const entries = tenTeamVillageEntries(plan.layout);
  assert.equal(entries.length, 10);
  for (const team of teams.filter((team) => team.tableId !== `${team.id}-table`)) {
    assert.equal(team.name, names[Number(team.id.slice(5)) - 1]);
    assert.equal(entries.find((entry) => entry.teamId === team.id)?.teamName, team.name);
  }
  assert.ok(entries.every((entry) => entry.meetingEntry && seats[entry.meetingId] === 14));
  assert.equal(villageStatus({ ...state, layout: plan.layout }).tenTeams, true);
  assert.throws(() => preview({ ...state, layout: plan.layout }), failure("native"));
  assert.throws(() => planOfficeSwitch(state, "en", request), failure("stale"));
  assert.throws(() => planOfficeSwitch({ ...state, officeId: "other" }, "th", request), failure("stale"));
});

test("an earlier village keeps every object and the existing shelf, including old IDs reused by generated furniture", () => {
  const old = generateVillage({ ...base, peoplePerTeam: 5 }).layout;
  const state = source(old, 50);
  state.state = "village";
  const shelfItem: RoomLayoutProp = { ...old.props[0]!, id: "from-shelf", asset: "retired-model" };
  state.shelf = [shelfItem];
  state.rawProps = [...old.props, { ...shelfItem, asset: "other-retired" }];
  const view = preview(state);
  const plan = planOfficeSwitch(state, "th", view);
  assert.equal(view.blocked, undefined);
  assert.equal(view.shelfItems?.length, plan.shelf.length);
  assert.deepEqual(
    view.shelfItems,
    plan.shelf.map(({ id, asset }) => ({ id, asset })),
  );
  assert.equal(view.shelfCount + view.placed, old.props.length + 2);
  assert.ok(plan.shelf.some((item) => item.id === "from-shelf" && item.asset === "retired-model"));
  assert.ok(plan.shelf.some((item) => item.id !== "from-shelf" && item.asset === "other-retired"));
  const all = [...plan.layout.props, ...plan.shelf];
  const byID = new Map(all.map((item) => [item.id, item.asset]));
  assert.equal(byID.size, all.length);
  for (const item of old.props) assert.equal(byID.get(item.id), item.asset);
  assert.equal(plan.layout.zones.find((zone) => zone.id === "team-1-table")?.name, names[0]);
  for (const zone of old.zones.filter((zone) => zone.kind === "private"))
    assert.ok(plan.layout.zones.some((desk) => desk.id === zone.id && desk.name === zone.name));
});

test("a custom layout with gaps in the team numbers keeps the desks with their own booked room", () => {
  const old = structuredClone(campus);
  const room = old.zones.find((zone) => zone.kind === "meeting")!;
  room.id = "team-8-table";
  room.name = "Engineering review";
  old.zones = old.zones.filter((zone) => zone.kind !== "private" || zone.id.startsWith("team-8-office-"));
  const originalDesks = old.zones.filter((zone) => zone.kind === "private");
  assert.equal(originalDesks.length, 14);
  const state = source(old, 14);
  state.bookedRoomIds = [room.id];
  state.requiredSeats = { [room.id]: 14 };
  const view = preview(state);
  assert.equal(view.blocked, undefined);
  const team = teamHouses(view.layout).find((home) => home.tableId === room.id)!;
  assert.equal(team.id, "team-8");
  assert.deepEqual(new Set(team.desks.map((desk) => desk.zoneId)), new Set(originalDesks.map((desk) => desk.id)));
});

test("an oversized team keeps its desk IDs and claims without renaming the next house", () => {
  const old = generateVillage({ ...base, teamCount: 6, peoplePerTeam: 16 }).layout;
  const desk = old.zones.find((zone) => zone.id === "team-1-office-15")!;
  desk.ownerUsername = "owner";
  const view = preview(source(old, 96));
  assert.equal(view.blocked, undefined);
  assert.equal(view.issues?.filter((issue) => issue.kind === "team").length, 6);
  const next = view.layout.zones.find((zone) => zone.id === desk.id)!;
  assert.equal(next.ownerUsername, "owner");
  const home = teamHouses(view.layout).find((team) => team.desks.some((place) => place.zoneId === next.id))!;
  assert.equal(home.id, "team-7");
  assert.equal(teamNameFromDeskName(next.name), home.name);
});

test("a booking whose source room is missing cannot attach to a new room with the same generated ID", () => {
  const state = source(campus);
  state.bookedRoomIds = ["team-1-table"];
  state.requiredSeats = { "team-1-table": 1 };
  const view = preview(state);
  assert.equal(view.blocked, "bookings");
  assert.ok(view.issues?.some((issue) => issue.kind === "booking" && issue.id === "team-1-table"));
});

test("the owner can identify a claimed desk among many unmatched empty desks before restoring", () => {
  const old = generateVillage({ ...base, peoplePerTeam: 5 }).layout;
  const expanded = preview(source(old, 50)).layout;
  const newDesk = expanded.zones.find((zone) => zone.id === "team-9-office-13")!;
  newDesk.ownerUsername = "member";
  const current = source(expanded, 50);
  const review = reviewDestination(current, old);
  assert.equal(review.blocked, "desks");
  const missing = review.issues.filter((issue) => issue.kind === "desk");
  assert.equal(missing.length, 90);
  assert.deepEqual(
    missing.filter((issue) => issue.ownerUsername),
    [{ kind: "desk", id: newDesk.id, name: newDesk.name, ownerUsername: "member" }],
  );
  delete newDesk.ownerUsername;
  assert.equal(reviewDestination(current, old).blocked, undefined);
});

test("blocking problems identify the affected people, team, desk and booking, and cannot be confirmed", () => {
  const layout = structuredClone(campus);
  const desk = layout.zones.find((zone) => zone.kind === "private")!;
  layout.zones.push({ ...desk, id: "team-11-office-1", ownerUsername: "extra", name: "Overflow Office 1" });
  const state = source(layout, 141);
  const full = preview(state);
  assert.equal(full.blocked, "limit");
  assert.equal(full.previewKey, undefined);
  for (const kind of ["people", "team", "desk"])
    assert.ok(
      full.issues?.some((issue) => issue.kind === kind),
      kind,
    );
  assert.ok(full.issues?.some((issue) => issue.kind === "desk" && issue.required === 141 && issue.available === 140));
  assert.ok(full.issues?.some((issue) => issue.kind === "desk" && issue.id === "team-11-office-1"));
  assert.throws(() => planOfficeSwitch(state, "th", full), failure("limit"));
  const booked = source(campus);
  const room = campus.zones.find((zone) => zone.kind === "meeting")!;
  booked.bookedCount = 1;
  booked.bookedRoomIds = [room.id];
  booked.requiredSeats = { [room.id]: 90 };
  const view = preview(booked);
  assert.equal(view.blocked, "bookings");
  assert.ok(view.issues?.some((row) => row.kind === "booking" && row.id === room.id && row.required === 90));
  assert.throws(() => planOfficeSwitch(booked, "th", view), failure("bookings"));
});
