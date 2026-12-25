import assert from "node:assert/strict";
import { test } from "node:test";
import { petFollowTarget } from "../petFollowPosition";
import { PetCompanion, PetCompanions, type PetOwner } from "./petCompanion";

const OWNER: PetOwner = { x: 0, z: 0, rotation: 0, resting: false, dancing: false }, FRAME_S = 1 / 60;
const WALK_M_PER_S = 4.2, SPRINT_M_PER_S = 7;
/** Lets time pass, with the owner walking to the front at a speed. */
function live(pet: PetCompanion, owner: PetOwner, seconds: number, speed = 0): PetOwner {
  let now = owner;
  for (let t = 0; t < seconds; t += FRAME_S) { now = { ...now, z: now.z + speed * FRAME_S }; pet.update(now, FRAME_S); }
  return now;
}

test("a pet greets, stands, sits down after a while and falls asleep; a step wakes it", () => {
  const pet = new PetCompanion("animal-cat", "a", OWNER), seen = () => pet.clip;
  assert.equal(seen(), "happy");
  live(pet, OWNER, 3); assert.equal(seen(), "stand");
  live(pet, OWNER, 6); assert.equal(seen(), "sit");
  live(pet, OWNER, 50); assert.equal(seen(), "sleep");
  live(pet, OWNER, 1, WALK_M_PER_S); assert.equal(seen(), "walk");
});

test("it walks beside a walking owner, runs beside a running one, and looks where it goes", () => {
  const pet = new PetCompanion("animal-dog", "a", OWNER);
  let owner = live(pet, OWNER, 2, WALK_M_PER_S);
  assert.equal(pet.clip, "walk");
  const beside = petFollowTarget(owner, owner.rotation, "a");
  assert.ok(Math.hypot(pet.x - beside.x, pet.z - beside.z) < 1, "it keeps up");
  assert.ok(Math.abs(pet.rotation) < 0.1, "it faces the way it walks");
  const stride = pet.stride;
  owner = live(pet, owner, 0.1, WALK_M_PER_S);
  assert.notEqual(pet.stride, stride);
  live(pet, owner, 1, SPRINT_M_PER_S);
  assert.equal(pet.clip, "run");
});

test("an owner who only turns around does not send the pet running", () => {
  const pet = new PetCompanion("animal-dog", "a", OWNER), { x, z } = pet;
  for (let i = 0; i < 60; i += 1) pet.update({ ...OWNER, rotation: 0.4 }, FRAME_S);
  assert.deepEqual([pet.x, pet.z], [x, z]);
  assert.ok(Math.abs(pet.rotation - 0.4) < 0.02, "it turns its head to the same side");
});

test("beside a seated owner it settles sooner, and it jumps while the owner dances", () => {
  const pet = new PetCompanion("animal-cat", "a", OWNER);
  live(pet, { ...OWNER, resting: true }, 3);
  assert.equal(pet.clip, "sit");
  live(pet, { ...OWNER, dancing: true }, 0.1);
  assert.equal(pet.clip, "happy");
});

test("after a jump of its owner across the map it is there at once, without steps in between", () => {
  const pet = new PetCompanion("animal-cat", "a", OWNER), far = { ...OWNER, x: 40 };
  live(pet, OWNER, 2);
  pet.update(far, FRAME_S);
  assert.deepEqual([pet.x, pet.z], Object.values(petFollowTarget(far, 0, "a")));
  assert.equal(pet.clip, "stand");
});

test("a still pet asks for no redraw until it does something else", () => {
  const pet = new PetCompanion("animal-cat", "a", OWNER);
  live(pet, OWNER, 3);
  assert.equal(pet.update(OWNER, FRAME_S), false);
  let changes = 0;
  for (let t = 0; t < 8; t += FRAME_S) if (pet.update(OWNER, FRAME_S)) changes += 1;
  assert.equal(changes, 1, "it sits down once");
});

test("pets climb with the ground, change with the choice and leave with their owner", () => {
  const pets = new PetCompanions(), hill = () => 0.5;
  for (const none of ["", undefined]) assert.equal(pets.update("a", none, OWNER, FRAME_S, hill), false, "most people have no pet");
  assert.equal(pets.update("a", "animal-cat", OWNER, FRAME_S, hill), true);
  assert.equal(pets.get("a")!.groundM, 0.5);
  pets.update("a", "animal-cat", OWNER, FRAME_S, () => 1);
  assert.ok(pets.get("a")!.groundM > 0.5 && pets.get("a")!.groundM < 1, "step by step");
  pets.update("a", "animal-dog", OWNER, FRAME_S, hill);
  assert.equal(pets.get("a")!.petId, "animal-dog");
  assert.equal(pets.keepOnly(new Map()), true);
  assert.equal(pets.get("a"), undefined);
});
