import assert from "node:assert/strict";
import { test } from "node:test";
import { CAST, ORIGINAL_HEROES, ORIGINAL_HERO_GUILDS, SUPPLIED_HEROES, SUPPLIED_ACTIONS, characterLook } from "@gammyverse/shared";
import { HEROES } from "./heroAvatars";
import { SIGNATURE_MOVE_NAMES } from "./signatureMoveNames";

/** Words from the moves of other people's series, which the first characters were made after. */
const BORROWED = /rasengan|kamehameha|chidori|amaterasu|masenko|getsuga|titan|breathing|gum-gum|galick|senbonzakura|jambe|destructo|solar|hollow|thunder spear/i;

test("everybody of the cast has a signature move with a name of their own", () => {
  const ids = Object.keys({ ...CAST, ...ORIGINAL_HEROES, ...SUPPLIED_HEROES }).sort();
  assert.deepEqual(Object.keys(HEROES).sort(), ids);
  assert.deepEqual(Object.keys(SIGNATURE_MOVE_NAMES).sort(), ids);
  for (const id of ids) {
    assert.equal(HEROES[id]!.move, SIGNATURE_MOVE_NAMES[id], id);
    if (!id.startsWith("character-supplied-")) assert.doesNotMatch(HEROES[id]!.move, BORROWED);
  }
  const originalNames = Object.entries(SIGNATURE_MOVE_NAMES).filter(([id]) => !id.startsWith("character-supplied-")).map(([, name]) => name);
  assert.equal(new Set(originalNames).size, originalNames.length, "original names stay distinct");
});

test("all supplied actions have labelled looping moves and matching active effects in both views", async () => {
  const { suppliedSignatureEffect } = await import("../world/map2d/suppliedSignatureEffect");
  const { sequenceFor, signatureFrame, posesOf, cuesOf } = await import("./signatures/timeline");
  const poses = new Set<string>(), paths = new Set<string>();
  assert.equal(Object.keys(SUPPLIED_ACTIONS).length, 100);
  for (const [id, action] of Object.entries(SUPPLIED_ACTIONS)) {
    assert.equal(SIGNATURE_MOVE_NAMES[id], action);
    const hero = HEROES[id]!;
    const sequence = sequenceFor(id)!;
    assert.equal(sequence.layers.length, 3, id);
    assert.ok(sequence.poses.length >= 4, id);
    for (const keys of [posesOf(sequence), ...sequence.layers.map(cuesOf)]) {
      assert.ok(keys.every(([t], i) => t >= 0 && t <= 3 && (!i || t > keys[i-1]![0])), id);
    }
    poses.add(JSON.stringify(sequence.poses.map(p => p.slice(1))));
    paths.add(JSON.stringify(sequence.layers.map(([, , , ...keys]) => keys)));
    assert.equal(Object.keys(hero.fx).length, 3);
    for (const fx of Object.values(hero.fx)) assert.ok(fx.boxes.length > 0, id);
    assert.deepEqual(signatureFrame(id, 0), signatureFrame(id, 3));
    assert.notDeepEqual(signatureFrame(id, 1.4)?.pose, signatureFrame(id, 0)?.pose, id);
    const front = suppliedSignatureEffect(id, 1.4, 0)!;
    assert.ok(front?.every(p => [p.x,p.y,p.w,p.h].every(Number.isFinite)), id);
    assert.notDeepEqual(front, suppliedSignatureEffect(id, 1.4, Math.PI/2), id);
    assert.ok(suppliedSignatureEffect(id, 1.4), id);
    assert.equal(suppliedSignatureEffect(id, 0), undefined);
    for (const track of hero.dance()) {
      assert.equal(track.times[0], 0);
      assert.equal(track.times.at(-1), 3);
      const size = track.getValueSize();
      assert.deepEqual(Array.from(track.values.slice(0, size)), Array.from(track.values.slice(-size)), id + " loops");
      assert.ok(Array.from(track.values).every(Number.isFinite), id);
    }
  }
  assert.equal(poses.size, 100);
  assert.equal(paths.size, 100);
});
test("nine original guilds offer ten distinct figures and looping signature animations each", () => {
  assert.equal(ORIGINAL_HERO_GUILDS.length, 9);
  const names = new Set<string>(), looks = new Set<string>(), animations = new Set<string>();
  for (const [, guild] of ORIGINAL_HERO_GUILDS) {
    assert.equal(Object.keys(guild).length, 10);
    for (const [id, member] of Object.entries(guild)) {
      assert.equal(characterLook(id), member.look, id);
      names.add(member.name);
      looks.add(JSON.stringify(member.look));
      const tracks = HEROES[id]!.dance();
      animations.add(JSON.stringify(tracks.map(track => Array.from(track.values))));
      assert.ok(tracks.length >= 8, id);
      for (const track of tracks) {
        assert.ok(Array.from(track.values).every(Number.isFinite), id + track.name);
        assert.equal(track.times[0], 0, id + track.name);
        assert.equal(track.times[track.times.length - 1], 3, id + track.name);
        const size = track.getValueSize();
        assert.deepEqual(Array.from(track.values.slice(0, size)), Array.from(track.values.slice(-size)), id + track.name + " resets for a seamless loop");
      }
    }
  }
  assert.equal(names.size, 90);
  assert.equal(looks.size, 90);
  assert.equal(animations.size, 90);
});

test("original guild effects have distinct 3D silhouettes", async () => {
  const { originalHeroEffectBoxes } = await import("./originalHeroGeometry");
  const shapes = new Set<string>();
  for (let guild = 0; guild < 9; guild++) {
    const boxes = originalHeroEffectBoxes(guild, 0, "#ffffff");
    assert.equal(boxes.length, 16);
    shapes.add(JSON.stringify(boxes));
    for (const box of boxes) assert.ok(box.slice(0, 6).every(value => typeof value === "number" && Number.isFinite(value)));
  }
  assert.equal(shapes.size, 9);
});

test("the east-facing sprite and its right-hand orb mirror together", async () => {
  const { suppliedSignatureEffect } = await import("../world/map2d/suppliedSignatureEffect");
  const id = "character-supplied-02-01";
  const orb = (rotation: number) => suppliedSignatureEffect(id, 0.75, rotation)!.filter(p => p.colour === "#61c8ff");
  const east = orb(Math.PI/2), west = orb(-Math.PI/2);
  assert.ok(east.length && west.length);
  // The casting arm is on the near side in both mirrored side views.
  for (const side of [east, west]) assert.ok(side.every(block => block.depth > 0));
  assert.ok(east.every(block => block.x > 0) && west.every(block => block.x < 0));
});

test("a full body spin settles without unwinding during recovery", async () => {
  const { posesOf, sequenceFor } = await import("./signatures/timeline");
  for (const key of ["06-01", "06-08", "09-04"]) {
    const poses = posesOf(sequenceFor("character-supplied-" + key)!);
    assert.ok(Math.abs(poses.at(-1)![4] - Math.PI*2) < 1e-6);
    assert.ok(poses.every((p,i) => !i || Math.abs(p[4]-poses[i-1]![4]) <= Math.PI));
  }
});
