import assert from "node:assert/strict";
import test from "node:test";
import { campusWorldFromConfig, countMeetingRoomSeats, isPositionWalkable, readRoomLayout } from "@gammyverse/shared";
import { tenTeamLabels, tenTeamPlaces, withTenTeamNames } from "./tenTeamLabels";
import { groupTeamZones } from "./teamZones";
import { walkablePlaces } from "./ui/places/walkablePlaces";
import { shownZones } from "./ui/places/shownZones";
import { roomsOf } from "./ui/office/bookings";
import type { BookableRoom } from "./ui/frame";
import { buildZoneMapRegions } from "./ui/zoneMap/zoneMapModel";
import { newOfficeMap } from "./ui/workspace/newOfficeMap";
import { officeLayoutPreview } from "./ui/workspace/officeLayoutPreview";
import { findHouses, houseDoors } from "./world/firstPerson/houses";
import { tenTeamSignPlaces } from "./world/tenTeamSigns";

for (const [teams, peoplePerTeam] of [[1, 14], [11, 24], [20, 30]] as const) {
  test(`${teams} teams of ${peoplePerTeam} retain names, directions, signs, booking seats and preview after saving`, () => {
    const names = Array.from({ length: teams }, (_, i) => `Division ${i + 1}`);
    const generated = newOfficeMap({ kind: "village", people: teams * peoplePerTeam, teamNames: names, seed: 7, language: "en" });
    const layout = readRoomLayout(JSON.parse(JSON.stringify({ layout: generated })));
    // Physical floors retain membership when a carried desk or reservation has an older ID.
    layout.zones.find(zone => zone.id === "team-1-office-1")!.id = "carried-desk";
    layout.zones.find(zone => zone.id === "team-1-table")!.id = "booked-room";
    const capacities = countMeetingRoomSeats(layout.zones, layout.props);
    const world = campusWorldFromConfig({ version: 1, layout });
    const groups = groupTeamZones(layout.zones, layout.floors);
    assert.equal(groups.teams.length, teams);
    assert.equal(groups.teams[0]!.members.some(zone => zone.id === "carried-desk"), true);
    assert.deepEqual(groups.teams.map(team => team.members.length), Array(teams).fill(peoplePerTeam));
    const preview = officeLayoutPreview(layout);
    assert.equal(preview.desks, teams * peoplePerTeam);
    assert.equal(preview.meetingRooms, teams);
    assert.deepEqual(preview.teams.map(team => team.number), names.map((_, i) => String(i + 1).padStart(2, "0")));
    assert.ok(preview.teams.every(team => team.seats >= peoplePerTeam));
    const doors = houseDoors(layout, findHouses(layout));
    for (const language of ["en", "th"] as const) {
      const labeled = withTenTeamNames(layout, language);
      const labels = tenTeamLabels(layout, language), places = walkablePlaces(labeled, language);
      const zones = shownZones(labeled.zones, places, name => `Table ${name}`);
      const bookable = roomsOf({ state: "ready", items: [] }, zones, capacities);
      assert.equal(bookable.state, "ready");
      const regions = buildZoneMapRegions(layout.zones, layout, language);
      const signs = tenTeamSignPlaces(layout, language);
      assert.equal(signs.length, teams * 2);
      assert.equal(labels.size, teams * 2);
      assert.equal(places.filter(place => place.kind === "team").length, teams);
      assert.equal(new Set(places.map(place => place.id)).size, places.length);
      for (const team of tenTeamPlaces(layout)) {
        const home = places.find(place => place.id === team.teamId)!;
        const meeting = places.find(place => place.id === team.meetingId)!;
        assert.equal(home.teamNumber, team.number);
        assert.equal(meeting.teamNumber, team.number);
        assert.equal(home.name, labels.get(team.teamId));
        assert.equal(meeting.name, labels.get(team.meetingId));
        assert.notDeepEqual(home.at, meeting.at);
        assert.ok(isPositionWalkable(home.at, world));
        assert.ok(isPositionWalkable(meeting.at, world));
        const region = regions.find(region => region.id === team.teamId)!;
        assert.equal(region.seats.length, peoplePerTeam);
        assert.equal(region.label, home.name);
        const sign = signs.find(sign => sign.id === team.teamId)!;
        assert.equal(sign.text, home.name);
        assert.equal(sign.area.x, groups.teams.find(group => group.id === team.teamId)!.x);
        assert.ok(signs.find(sign => sign.id === team.meetingId)!.text.includes(String(capacities[team.meetingId])));
        assert.ok(doors.some(door => door.labels?.[language] === home.name));
        assert.ok(doors.some(door => door.labels?.[language] === `${language === "en" ? "Meeting" : "ประชุม"} ${String(team.number).padStart(2, "0")}`));
        const booked: BookableRoom | undefined = bookable.state === "ready" ? bookable.items.find(item => item.id === team.meetingId) : undefined;
        assert.ok(booked);
        assert.equal(booked.name, meeting.name);
        assert.ok(booked.seats >= peoplePerTeam);
      }
    }
  });
}
