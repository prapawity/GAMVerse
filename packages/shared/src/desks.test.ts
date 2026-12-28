import assert from "node:assert/strict";
import test from "node:test";
import { isValidReturnToDeskIntent, isOfficeDeskSnapshot, projectDeskOwners } from "./desks.js";
import { readRoomLayout } from "./roomLayout.js";
const DESK_ID = "00000000-0000-4000-8000-000000000001";
const OFFICE_ID = "00000000-0000-4000-8000-000000000002";
test("desk travel accepts only stable desk identity, never client coordinates or identity", () => {
  assert.equal(isValidReturnToDeskIntent({ deskId: DESK_ID }), true);
  assert.equal(isValidReturnToDeskIntent({ deskId: DESK_ID, requestId: "press-1" }), true);
  for (const requestId of ["", "x".repeat(65), 7, null]) assert.equal(isValidReturnToDeskIntent({ deskId: DESK_ID, requestId }), false);
  for (const value of [{ deskId: "zone" }, { deskId: DESK_ID, x: 10 }, { deskId: DESK_ID, username: "victim" }, null]) assert.equal(isValidReturnToDeskIntent(value), false);
});
test("canonical ownership replaces stale draft owners and clears ownership on missing desks", () => {
  const layout = readRoomLayout({ layout: { zones: [{ id: "desk", kind: "private", name: "Desk", x: 0, z: 0, width: 4, depth: 4, color: "#ffffff", ownerUsername: "forged" }] } });
  const desk = { id: DESK_ID, officeId: OFFICE_ID, zoneId: "desk", ownerUsername: "alice" };
  assert.equal(projectDeskOwners(layout, [desk]).zones[0]?.ownerUsername, "alice");
  assert.equal(projectDeskOwners(layout, []).zones[0]?.ownerUsername, undefined);
});
test("desk snapshot rejects invalid identities, versions, duplicate active zones", () => {
  const desk = { id: DESK_ID, officeId: OFFICE_ID, zoneId: "desk", ownerUsername: null };
  assert.equal(isOfficeDeskSnapshot({ configVersion: 1, desks: [desk] }), true);
  assert.equal(isOfficeDeskSnapshot({ configVersion: 0, desks: [desk] }), false);
  assert.equal(isOfficeDeskSnapshot({ configVersion: 1, desks: [desk, { ...desk, id: OFFICE_ID }] }), false);
});
test("desk eligibility is optional for old snapshots and boolean when supplied", () => {
  const snapshot = { configVersion: 1, desks: [] };
  assert.equal(isOfficeDeskSnapshot(snapshot), true);
  for (const canClaimDesk of [true, false]) assert.equal(isOfficeDeskSnapshot({ ...snapshot, canClaimDesk }), true);
  for (const canClaimDesk of [null, 1, "false"]) assert.equal(isOfficeDeskSnapshot({ ...snapshot, canClaimDesk }), false);
});

test("a personal assignment version belongs to an occupied desk and cannot be newer than the snapshot", () => {
  const valid = (givenVersion: unknown, ownerUsername: string | null = "alice") => isOfficeDeskSnapshot({
    configVersion: 5, desks: [{ id: DESK_ID, officeId: OFFICE_ID, zoneId: "desk", ownerUsername, givenVersion }],
  });
  assert.equal(valid(null), true);
  assert.equal(valid(3), true);
  assert.equal(valid(5), true);
  for (const value of [0, -1, 6, 2.5, "5", false]) assert.equal(valid(value), false);
  assert.equal(valid(3, null), false);
});

test("a company of a thousand people can list all its desks", () => {
  const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
  const desks = Array.from({ length: 1000 }, (_, i) => ({ id: id(i + 1), officeId: id(0), zoneId: `desk-${i}`, ownerUsername: null }));
  assert.equal(isOfficeDeskSnapshot({ desks, configVersion: 1 }), true);
});
