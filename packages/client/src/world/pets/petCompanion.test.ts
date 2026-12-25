import assert from "node:assert/strict";
import { test } from "node:test";
import { characterLook, facingOf, KENNEY_CHARACTER_IDS, KENNEY_PET_IDS, personMoment, personSprite, personSpriteParts, petLook, petPoseOf, petSprite, petSpriteParts, poseOf, type Facing, type FigureSprite } from "@gammyverse/shared";
import { PET_KEEPS_M, petFollowTarget } from "../petFollowPosition";
import { PetCompanion, PetCompanions, type PetOwner } from "./petCompanion";

const OWNER: PetOwner = { x: 0, z: 0, rotation: 0, resting: false, dancing: false }, FRAME_S = 1 / 60;
const WALK_M_PER_S = 4.2, SPRINT_M_PER_S = 7, QUARTER = Math.PI / 2;
/** Ids whose pets begin in the east and in the west. */
const EAST = "a", WEST = "b", SIDES = [EAST, WEST];
const walking = (owner: PetOwner, rotation: number, speed: number): PetOwner => ({ ...owner, rotation, x: owner.x + Math.sin(rotation) * speed * FRAME_S, z: owner.z + Math.cos(rotation) * speed * FRAME_S });
/** Lets time pass, with the owner walking where they look at a speed. */
function live(pet: PetCompanion, owner: PetOwner, seconds: number, speed = 0, watch?: (owner: PetOwner, stepM: number) => void): PetOwner {
  let now = owner;
  for (let t = 0; t < seconds; t += FRAME_S) { const { x, z } = pet; now = walking(now, now.rotation, speed); pet.update(now, FRAME_S); watch?.(now, Math.hypot(pet.x - x, pet.z - z)); }
  return now;
}
const awayM = (pet: PetCompanion, owner: PetOwner) => Math.hypot(pet.x - owner.x, pet.z - owner.z);

test("a pet greets, stands, sits down after a while and falls asleep; a step wakes it", () => {
  const pet = new PetCompanion("animal-cat", EAST, OWNER), seen = () => pet.clip;
  assert.equal(seen(), "happy");
  live(pet, OWNER, 3); assert.equal(seen(), "stand");
  live(pet, OWNER, 6); assert.equal(seen(), "sit");
  live(pet, OWNER, 50); assert.equal(seen(), "sleep");
  live(pet, OWNER, 1, WALK_M_PER_S); assert.equal(seen(), "walk");
});

test("it walks beside a walking owner, runs beside a running one, and looks where it goes", () => {
  const pet = new PetCompanion("animal-dog", EAST, OWNER);
  let owner = live(pet, OWNER, 2, WALK_M_PER_S);
  assert.equal(pet.clip, "walk");
  const beside = petFollowTarget(owner, 1);
  assert.ok(Math.hypot(pet.x - beside.x, pet.z - beside.z) < 1, "it keeps up");
  assert.ok(Math.abs(pet.rotation) < 0.1, "it faces the way it walks");
  const stride = pet.stride;
  owner = live(pet, owner, 0.1, WALK_M_PER_S);
  assert.notEqual(pet.stride, stride);
  live(pet, owner, 1, SPRINT_M_PER_S);
  assert.equal(pet.clip, "run");
});

test("it walks behind an owner who goes east or west", () => {
  for (const id of SIDES) for (const way of [1, -1]) {
    const pet = new PetCompanion("animal-dog", id, OWNER), owner = live(pet, { ...OWNER, rotation: way * QUARTER }, 3, WALK_M_PER_S);
    assert.ok((owner.x - pet.x) * way > 1, "behind, not ahead");
  }
});

test("an owner who only turns around does not send the pet running", () => {
  for (const id of SIDES) for (const turn of [0.4, QUARTER, Math.PI, -QUARTER]) {
    const pet = new PetCompanion("animal-dog", id, OWNER), { x, z } = pet;
    live(pet, { ...OWNER, rotation: turn }, 1.5);
    assert.deepEqual([pet.x, pet.z], [x, z], `after a turn of ${turn.toFixed(1)}`);
    assert.ok(Math.abs(Math.sin((pet.rotation - turn) / 2)) < 0.02, "it turns its head to the same side");
  }
});

test("when its owner turns and walks off, it goes around them at a walk", () => {
  for (const id of SIDES) for (const from of [0, 1, 2, 3]) for (const turns of [1, 2, 3]) {
    const pet = new PetCompanion("animal-dog", id, OWNER), name = `${id}, from ${from} by ${turns} quarter turns`;
    const there = live(pet, { ...OWNER, rotation: from * QUARTER }, 2, WALK_M_PER_S);
    let nearest = Infinity, fastest = 0;
    live(pet, live(pet, { ...there, rotation: (from + turns) * QUARTER }, 2, WALK_M_PER_S, (owner, stepM) => { nearest = Math.min(nearest, awayM(pet, owner)); fastest = Math.max(fastest, stepM / FRAME_S); }), 2);
    assert.ok(nearest >= PET_KEEPS_M - 1e-6 && PET_KEEPS_M >= 0.5, `${name}: ${nearest.toFixed(2)} m away`);
    assert.ok(fastest < WALK_M_PER_S * 1.5, `${name}: ${fastest.toFixed(1)} m/s`);
  }
});

type Painted = { sprite: FigureSprite; x: number; y: number };
/** Share of the pet's picture that its owner, standing in front of it, leaves free. */
function freeShare(pet: Painted, person: Painted): number {
  if (pet.y >= person.y) return 1;
  let all = 0, free = 0;
  pet.sprite.pixels.forEach((pixel, i) => {
    if (!pixel) return;
    all += 1;
    const { width, height, pixels, footX, footY } = person.sprite, x = Math.round(pet.x - person.x) + (i % pet.sprite.width) - pet.sprite.footX + footX, y = Math.round(pet.y - person.y) + Math.floor(i / pet.sprite.width) - pet.sprite.footY + footY;
    if (x < 0 || y < 0 || x >= width || y >= height || !pixels[y * width + x]) free += 1;
  });
  return free / all;
}

test("on the map a pet is never hidden behind its owner, whichever way they look or walk", () => {
  const PX_PER_M = 32, VISIBLE = 0.7, people = [...KENNEY_CHARACTER_IDS].filter((_, i) => i % 40 === 0).map((id) => personSpriteParts(characterLook(id)));
  const bodies = people.map((parts) => ([0, 1, 2, 3] as const).map((facing) => personSprite(parts, poseOf(personMoment({ motion: "stand" }, 0)), facing)));
  const ways: { way: Facing; petX: number; petZ: number; petFacing: Facing }[] = [];
  for (const id of SIDES) for (const way of [0, 1, 2, 3] as const) for (const speed of [0, WALK_M_PER_S, SPRINT_M_PER_S]) {
    const pet = new PetCompanion("animal-cat", id, OWNER), owner = live(pet, { ...OWNER, rotation: way * QUARTER }, 2, speed);
    ways.push({ way, petX: pet.x - owner.x, petZ: pet.z - owner.z, petFacing: facingOf(pet.rotation) });
  }
  for (const petId of KENNEY_PET_IDS) {
    const parts = petSpriteParts(petLook(petId)), pictures = ([0, 1, 2, 3] as const).map((facing) => petSprite(parts, petPoseOf(parts.front, "stand", 0), facing));
    for (const { way, petX, petZ, petFacing } of ways) for (const body of bodies) {
      const share = freeShare({ sprite: pictures[petFacing]!, x: petX * PX_PER_M, y: petZ * PX_PER_M }, { sprite: body[way]!, x: 0, y: 0 });
      assert.ok(share >= VISIBLE, `${petId}: ${(share * 100).toFixed(0)} % seen beside an owner who looks to ${way}`);
    }
  }
});

test("beside a seated owner it settles sooner, and it jumps while the owner dances", () => {
  const pet = new PetCompanion("animal-cat", EAST, OWNER);
  live(pet, { ...OWNER, resting: true }, 3);
  assert.equal(pet.clip, "sit");
  live(pet, { ...OWNER, dancing: true }, 0.1);
  assert.equal(pet.clip, "happy");
});

test("after a jump of its owner across the map it is there at once, without steps in between", () => {
  const pet = new PetCompanion("animal-cat", EAST, OWNER), far = { ...OWNER, z: 40 };
  live(pet, OWNER, 2);
  pet.update(far, FRAME_S);
  assert.deepEqual([pet.x, pet.z], Object.values(petFollowTarget(far, 1)));
  assert.equal(pet.clip, "stand");
});

test("a still pet asks for no redraw until it does something else", () => {
  const pet = new PetCompanion("animal-cat", EAST, OWNER);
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
