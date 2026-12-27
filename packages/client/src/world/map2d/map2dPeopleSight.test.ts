import assert from "node:assert/strict";
import test from "node:test";
import { ART_VOXELS_PER_M, characterLook, personMoment, personSprite, personSpriteParts, poseOf } from "@gammyverse/shared";
import { frameMap2dPeople } from "./map2dPeopleSight";
import { map2dFigureRoom } from "./map2dFigureRoom";
import { measureMap2dNames } from "./map2dFollowNames";
import { placeMap2dNameTags } from "./map2dNameTags";
import { worldToScreen, type Map2dProjection } from "./map2dProjection";
import type { Map2dPlayer } from "./map2dAvatarVisual";
import { Map2dFollowFraming } from "./map2dFollowFraming";

const canvas = { save() {}, restore() {}, font: "", measureText(this: { font: string }, text: string) { return { width: text.length * parseFloat(this.font.match(/([\d.]+)px/)?.[1] ?? "16") * 0.55 }; } } as unknown as CanvasRenderingContext2D;
const local: Map2dPlayer = { x: 0, z: 0, rotation: 0, username: "me", displayName: "Me" };

test("camera room encloses the real painted figures and their unscaled name labels", () => {
  for (const characterId of ["character-male-a", "character-female-a", "accountant"]) {
    const parts = personSpriteParts(characterLook(characterId));
    for (const facing of [0, 1, 2, 3] as const) {
      const sprite = personSprite(parts, poseOf(personMoment({ motion: "stand" }, 0)), facing);
      for (const pxPerM of [24, 64, 96, 160]) {
        const room = map2dFigureRoom(pxPerM, 1, { characterId, rotation: facing * Math.PI / 2 });
        const k = pxPerM / ART_VOXELS_PER_M;
        assert.ok(room.side >= Math.max(sprite.footX, sprite.width - sprite.footX) * k);
        assert.ok(room.above >= sprite.footY * k);
        assert.ok(room.below >= (sprite.height - sprite.footY) * k);
      }
    }
  }
  assert.ok(map2dFigureRoom(96, 1).above >= 160, "the live name reaches about 160 px above the feet");
});

test("a phone fits the actual talk and names at 100 and 150 percent without reducing letter size", () => {
  const free = { left: 0, top: 240, right: 390, bottom: 670 };
  for (const lettersScale of [1, 1.5]) for (const partner of [{ ...local, x: 290 / 96, username: "partner", displayName: "Partner" }, { ...local, z: 290 / 96, username: "partner", displayName: "Partner" }]) {
    const p: Map2dProjection = { widthPx: 390, heightPx: 844, center: { x: 0, z: 0 }, pxPerM: 96, dpr: 1 };
    const measured = measureMap2dNames(canvas, local, [partner], lettersScale, p.widthPx);
    frameMap2dPeople(p, free, measured.local, measured.others, lettersScale);
    const tags = placeMap2dNameTags(canvas, p, new Map([["local", local], ["partner", partner]]), "local", new Set(), new Set(), [], lettersScale);
    assert.equal(tags.length, 2);
    for (const tag of tags) {
      assert.equal(tag.heightPx, 16 * lettersScale + 10);
      assert.ok(tag.leftPx >= free.left && tag.leftPx + tag.widthPx <= free.right);
      assert.ok(tag.topPx >= free.top && tag.topPx + tag.heightPx <= free.bottom);
    }
    for (const person of [measured.local, ...measured.others]) {
      const feet = worldToScreen(p, person), room = map2dFigureRoom(p.pxPerM, lettersScale, person, person.nameWidthPx);
      assert.ok(feet.x - room.side >= free.left - 0.01 && feet.x + room.side <= free.right + 0.01);
      assert.ok(feet.y - room.above >= free.top - 0.01 && feet.y + room.below <= free.bottom + 0.01);
    }
  }
});

test("framing on raised ground uses the same lifted feet as the real renderer", () => {
  const free = { left: 40, top: 260, right: 370, bottom: 640 };
  const p: Map2dProjection = { widthPx: 390, heightPx: 844, center: { x: 0, z: 0 }, pxPerM: 96, dpr: 1, heightAt: () => 2 };
  const measured = measureMap2dNames(canvas, local, [], 1.5, p.widthPx).local;
  frameMap2dPeople(p, free, measured, [], 1.5);
  const feet = worldToScreen(p, local), room = map2dFigureRoom(p.pxPerM, 1.5, local, measured.nameWidthPx);
  assert.ok(feet.y - room.above >= free.top && feet.y + room.below <= free.bottom);
  assert.equal(p.pxPerM, 96);
});

test("an already clear own figure keeps the current glide without measuring or fitting", () => {
  const p: Map2dProjection = { widthPx: 1200, heightPx: 900, center: { x: -1, z: 0.5 }, pxPerM: 96, dpr: 1 };
  const original = structuredClone(p), framing = new Map2dFollowFraming(), players = new Map([["local", local]]);
  const context = () => { throw new Error("clear idle frames must not measure names"); };
  for (let index = 0; index < 60; index += 1) framing.frame(p, { left: 0, top: 0, right: 1200, bottom: 900 }, local, players, "local", undefined, 1, context);
  assert.deepEqual(p, original);
});
