import assert from "node:assert/strict";
import { test } from "node:test";
import { CAST, ORIGINAL_HEROES, ORIGINAL_HERO_GUILDS, characterLook } from "@gammyverse/shared";
import { HEROES } from "./heroAvatars";
import { SIGNATURE_MOVE_NAMES } from "./signatureMoveNames";

/** Words from the moves of other people's series, which the first characters were made after. */
const BORROWED = /rasengan|kamehameha|chidori|amaterasu|masenko|getsuga|titan|breathing|gum-gum|galick|senbonzakura|jambe|destructo|solar|hollow|thunder spear/i;

test("everybody of the cast has a signature move with a name of their own", () => {
  const ids = Object.keys({ ...CAST, ...ORIGINAL_HEROES }).sort();
  assert.deepEqual(Object.keys(HEROES).sort(), ids);
  assert.deepEqual(Object.keys(SIGNATURE_MOVE_NAMES).sort(), ids);
  for (const id of ids) {
    assert.equal(HEROES[id]!.move, SIGNATURE_MOVE_NAMES[id], id);
    assert.doesNotMatch(HEROES[id]!.move, BORROWED);
  }
  assert.equal(new Set(Object.values(SIGNATURE_MOVE_NAMES)).size, ids.length, "no name twice");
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
