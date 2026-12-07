import assert from "node:assert/strict";
import { test } from "node:test";
import { outlineSourcePx } from "./avatarOutline";

test("the avatar outline is about two screen pixels whatever the sprite's source size", () => {
  assert.equal(outlineSourcePx(192, 96), 4, "a 2× downscaled frame needs a 4 px source outline");
  assert.equal(outlineSourcePx(44, 88), 1);
});
