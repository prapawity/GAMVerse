import assert from "node:assert/strict";
import { test } from "node:test";
import { PetCompanions } from "../pets/petCompanion";
import { createMap2dAvatarVisual, type Map2dRenderedPlayer } from "./map2dAvatarVisual";
import { drawMap2dDynamic, type Map2dSceneActor } from "./map2dDynamicLayer";
import { map2dPetActor, updateMap2dPets } from "./map2dPetDrawing";
import type { Map2dProjection } from "./map2dProjection";
import { beginMap2dSpriteFrame, endMap2dSpriteFrame } from "./spriteCanvas";

const PROJECTION: Map2dProjection = { center: { x: 0, z: 0 }, pxPerM: 32, widthPx: 800, heightPx: 600, dpr: 1 }, FRAME_S = 1 / 60;
const person = (over: Partial<Map2dRenderedPlayer> = {}): Map2dRenderedPlayer => ({ x: 0, z: 0, rotation: 0, username: "alice", displayName: "Alice", petId: "gobkit-pet-animal-corgi", visual: createMap2dAvatarVisual(), ...over });
type Blit = { width: number; height: number; left: number; top: number; image: unknown };

/** A browser canvas without a browser: pictures keep their size, and every drawing is noted. */
function screen(): { ctx: CanvasRenderingContext2D; blits: Blit[] } {
  const blits: Blit[] = [];
  const ctx = new Proxy({} as CanvasRenderingContext2D, {
    get: (_target, key) => key === "drawImage" ? (image: unknown, left: number, top: number, width: number, height: number) => blits.push({ image, left, top, width, height })
      : key === "createImageData" ? (width: number, height: number) => ({ data: new Uint8ClampedArray(width * height * 4) }) : key === "measureText" ? () => ({ width: 0 }) : () => {},
    set: () => true,
  });
  return { ctx, blits };
}
Object.assign(globalThis, { document: { createElement: () => ({ width: 0, height: 0, getContext: () => screen().ctx }) } });

function actorsFor(players: Map<string, Map2dRenderedPlayer>, pets: PetCompanions, presentation: "immersive" | "simplified" = "immersive"): readonly Map2dSceneActor[] {
  let actors: readonly Map2dSceneActor[] = [];
  updateMap2dPets(pets, players, FRAME_S);
  drawMap2dDynamic(screen().ctx, PROJECTION, players, "local", new Set(), [], 0, undefined, presentation, [], undefined, [], (value) => { actors = value; }, undefined, pets);
  return actors;
}

test("the scene has one more actor for a pet, beside its owner on the ground, and none without a pet", () => {
  const pets = new PetCompanions(), players = new Map([["local", person()]]), [owner, pet] = actorsFor(players, pets) as [Map2dSceneActor, Map2dSceneActor];
  const awayM = Math.hypot(pet.x - owner.x, pet.z - owner.z);
  assert.ok(awayM > 0.5 && awayM < 2);
  assert.equal(pet.elevation, 0);
  players.set("local", person({ petId: "" }));
  assert.equal(actorsFor(players, pets).length, 1);
});

test("people who have no pet cost nothing", () => {
  const asked: string[] = [], pets = new PetCompanions(), update = pets.update.bind(pets);
  pets.update = (id, ...rest) => { asked.push(id); return update(id, ...rest); };
  const players = new Map([["a", person({ petId: "" })], ["b", person()]]);
  updateMap2dPets(pets, players, FRAME_S);
  assert.deepEqual(asked, ["b"]);
  players.set("b", person({ petId: "" }));
  assert.equal(updateMap2dPets(pets, players, FRAME_S), true, "a pet that was sent away still leaves");
  updateMap2dPets(pets, players, FRAME_S);
  assert.deepEqual(asked, ["b", "b"]);
});

test("pets of people far away, and all pets on the simplified map, are left out", () => {
  const pets = new PetCompanions();
  assert.equal(actorsFor(new Map([["remote", person({ x: 200 })]]), pets).length, 0);
  assert.equal(actorsFor(new Map([["local", person()]]), pets, "simplified").length, 1);
});

test("a pet is drawn with its shadow, stands on its point, and grows with the zoom", () => {
  const pets = new PetCompanions();
  updateMap2dPets(pets, new Map([["local", person()]]), FRAME_S);
  const pet = pets.get("local")!, at = (pxPerM: number) => { const { ctx, blits } = screen(); map2dPetActor("local", pet).draw(ctx, { ...PROJECTION, pxPerM }); return blits; };
  const small = at(32), large = at(64);
  assert.equal(small.length, 2);
  assert.equal(large[1]!.width, small[1]!.width * 2);
  const feetY = 300 + pet.z * 32, body = small[1]!;
  assert.ok(body.top < feetY && body.top + body.height > feetY - 6 && body.top + body.height < feetY + 16, "its feet are on the point");
});

test("on a hill the pet stands as high as the ground under it", () => {
  const top = (heightAt?: () => number) => { const pets = new PetCompanions(), { ctx, blits } = screen(); updateMap2dPets(pets, new Map([["local", person()]]), FRAME_S, heightAt); map2dPetActor("local", pets.get("local")!).draw(ctx, { ...PROJECTION, heightAt }); return blits[1]!.top; };
  assert.equal(top() - top(() => 1), 24, "one metre up is 0.75 m on the screen");
});

test("a walking pet changes its picture with the way, a resting one with the clock", () => {
  const pets = new PetCompanions(), pictures = new Set<unknown>();
  let alice = person();
  const draw = (nowMs?: number) => { const { ctx, blits } = screen(); beginMap2dSpriteFrame(); map2dPetActor("local", pets.get("local")!, nowMs).draw(ctx, PROJECTION); pictures.add(blits[1]?.image); return endMap2dSpriteFrame().moving; };
  for (let i = 0; i < 120; i += 1) { alice = { ...alice, z: alice.z + 0.07 }; updateMap2dPets(pets, new Map([["local", alice]]), FRAME_S); if (i > 40) draw(); }
  assert.ok(pictures.size > 4, `${pictures.size} pictures of a walk`);
  for (let i = 0; i < 300; i += 1) updateMap2dPets(pets, new Map([["local", alice]]), FRAME_S);
  assert.equal(pets.get("local")!.clip, "stand");
  assert.equal(draw(500), true, "a breathing pet asks for the next picture");
  assert.equal(draw(), false, "with idle movement off it does not");
});

test("the map is drawn again while a pet moves, not while it rests", () => {
  const pets = new PetCompanions(), players = new Map([["local", person()]]);
  assert.equal(updateMap2dPets(pets, players, FRAME_S), true);
  for (let i = 0; i < 200; i += 1) updateMap2dPets(pets, players, FRAME_S);
  assert.equal(updateMap2dPets(pets, players, FRAME_S), false);
  players.set("local", person({ z: 3 }));
  assert.equal(updateMap2dPets(pets, players, FRAME_S), true);
  players.clear();
  assert.equal(updateMap2dPets(pets, players, FRAME_S), true, "it leaves with its owner");
});
