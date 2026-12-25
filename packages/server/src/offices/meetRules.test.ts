import assert from "node:assert/strict";
import test from "node:test";
import type { RoomLayoutZone } from "@gammyverse/shared";
import { freeMeetingRooms, isBehindLock, meetProblem, type MeetParticipant, type MeetPlace } from "./meetRules.js";

const zone = (id: string, kind: RoomLayoutZone["kind"], x: number, ownerUsername?: string): RoomLayoutZone => ({ id, kind, name: id, x, z: 0, width: 6, depth: 6, color: "#ffffff", ownerUsername });
const ZONES = [zone("desk-ann", "private", -20, "ann"), zone("desk-bob", "private", -10, "bob"), zone("meeting-near", "meeting", 0), zone("meeting-far", "meeting", 40), zone("restroom", "restroom", 20)];
const person = (username: string, x: number, more: Partial<MeetParticipant> = {}): MeetParticipant => ({ username, displayName: username, sessionId: username, x, z: 0, status: "available", presence: "online", active: true, ...more });
const place = (locked: string[] = [], admitted: string[] = []): MeetPlace => ({ zones: ZONES, lockedZoneIds: new Set(locked), mayEnter: (id, zoneId) => !locked.includes(zoneId) || admitted.includes(id) });
const SPOTS = { "own desk": -20, "desk of the other": -10, "meeting room": 0, outdoors: 10 };

test("somebody can be asked to come from every place to every place", () => {
  for (const [from, fromX] of Object.entries(SPOTS)) for (const [to, toX] of Object.entries(SPOTS)) for (const kind of ["join-me", "meet"] as const)
    assert.equal(meetProblem(kind, person("ann", fromX), person("bob", toX), place(), []), null, `${kind}: ${from} asks ${to}`);
});

test("a locked room of the caller lets nobody in who was not let in before", () => {
  const ann = person("ann", -20), bob = person("bob", 10);
  assert.equal(meetProblem("join-me", ann, bob, place(["desk-ann"]), []), "caller-locked");
  assert.equal(meetProblem("join-me", ann, bob, place(["desk-ann"], ["bob"]), []), null);
  assert.equal(meetProblem("meet", ann, bob, place(["desk-ann"]), []), null, "a free room still works");
});

test("nobody is called out of a locked meeting, but out of their own locked desk room they are", () => {
  assert.equal(isBehindLock(person("bob", 0), place(["meeting-near"])), true);
  assert.equal(isBehindLock(person("bob", -10), place(["desk-bob"])), false);
  assert.equal(isBehindLock(person("bob", -20), place(["desk-ann"])), true);
  assert.equal(isBehindLock(person("bob", 0), place()), false);
});

test("busy, away, absent and replaced people are left alone, and nobody meets in a restroom", () => {
  const ann = person("ann", 10);
  for (const more of [{ status: "do-not-disturb" }, { status: "away" }, { status: "in-meeting" }, { presence: "away" }, { active: false }]) for (const kind of ["join-me", "meet"] as const) {
    assert.equal(meetProblem(kind, ann, person("bob", 0, more), place(), []), "not-available", JSON.stringify(more));
    assert.equal(meetProblem(kind, person("bob", 0, more), ann, place(), []), "not-available", JSON.stringify(more));
  }
  assert.equal(meetProblem("join-me", ann, { ...ann, sessionId: "second-tab" }, place(), []), "not-available");
  assert.equal(meetProblem("join-me", person("ann", 20), person("bob", 0), place(), []), "not-here");
});

test("only an empty meeting room without a lock is free, the nearest first", () => {
  const ann = person("ann", -20), bob = person("bob", 10), cid = person("cid", 1);
  const rooms = (locked: string[], people: MeetParticipant[]) => freeMeetingRooms(ann, bob, place(locked), people).map(room => room.id);
  assert.deepEqual(rooms([], [ann, bob]), ["meeting-near", "meeting-far"]);
  assert.deepEqual(rooms([], [ann, bob, cid]), ["meeting-far"]);
  assert.deepEqual(rooms(["meeting-far"], [ann, bob]), ["meeting-near"]);
  assert.equal(meetProblem("meet", ann, bob, place(["meeting-far"]), [ann, bob, cid]), "no-free-room");
});
