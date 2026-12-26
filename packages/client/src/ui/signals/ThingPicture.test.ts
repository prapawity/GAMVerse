import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { HAND_THINGS, thingSprite } from "@gammyverse/shared";
import { ThingPicture } from "./ThingPicture";

test("each thing button picture uses its shared sprite and stays decorative beside its written name", () => {
  for (const { id } of HAND_THINGS) {
    const sprite = thingSprite(id), html = renderToStaticMarkup(React.createElement(ThingPicture, { id }));
    assert.ok(html.includes('aria-hidden="true"'));
    assert.ok(html.includes(`viewBox="0 0 ${sprite.width} ${sprite.height}"`));
    assert.equal((html.match(/<rect /g) ?? []).length, Array.from(sprite.pixels).filter(pixel => pixel >>> 24).length);
  }
});
