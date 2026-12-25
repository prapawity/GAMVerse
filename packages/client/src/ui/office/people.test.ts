import assert from "node:assert/strict";
import test from "node:test";
import { USER_STATUSES } from "@gammyverse/shared";
import { peopleList, placeName, sessionOf, stateOf, statusOf, type PeopleSource } from "./people";
import { NOW, person, zone } from "./testOffice";

const list = (part: Partial<PeopleSource>) => peopleList({ here: [], me: "me", members: null, deskOwners: new Set(), following: null, speaking: new Set(), pictureOf: () => null, placeOf: () => "Hall", ...part }, NOW);

test("every status has a state in the frame and comes back unchanged", () => {
  for (const status of USER_STATUSES) assert.equal(statusOf(stateOf(status)), status);
});

test("who is here comes first, then the members who are not; I am in no list", () => {
  const people = list({ here: [["1", person("me")], ["2", person("zoe")], ["3", person("ann")]], members: ["me", "ann", "bob", "zoe"] });
  assert.deepEqual(people.map(({ id, state }) => [id, state]), [["ann", "free"], ["zoe", "free"], ["bob", "off"]]);
  assert.equal(people[2].place, undefined, "nobody knows where somebody is who is not here");
});

test("a person with a lost line is away and not near, whatever they had chosen", () => {
  const [ann] = list({ here: [["1", person("ann", { presence: "away", nearby: true, status: "available" })]] });
  assert.deepEqual([ann.state, ann.near], ["away", false]);
  assert.equal(sessionOf([["1", person("ann", { presence: "away" })]], "ann"), null);
  assert.equal(sessionOf([["1", person("ann")]], "ann"), "1");
});

test("what somebody wrote about themselves ends with its time", () => {
  const more = (customStatusExpiresAtMs: number) => list({ here: [["1", person("ann", { customStatusText: "Dentist", customStatusExpiresAtMs })]] })[0].more;
  assert.equal(more(NOW + 1), "Dentist");
  assert.equal(more(NOW), undefined);
});

test("a desk is called after its owner", () => {
  const name = (ownerUsername: string | null) => placeName({ id: "d", name: "T1 Office 01", kind: "private", ownerUsername }, "me", (user) => user.toUpperCase());
  assert.deepEqual([name("me"), name("ann"), name(null)], [["place.myDesk"], ["place.deskOf", { name: "ANN" }], ["place.freeDesk"]]);
  assert.equal(placeName(zone("Room 1"), "me", String), "Room 1");
  assert.deepEqual(placeName(null, "me", String), ["place.open"]);
});
