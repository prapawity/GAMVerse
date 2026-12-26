import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { KENNEY_CHARACTER_IDS } from "@gammyverse/shared";
Object.assign(globalThis, { React });
const { CharacterPreview } = await import("./CharacterPreview");
const { FirstFigure } = await import("./FirstFigure");

test("a figure preview starts with its 2D picture and offers 3D as a deliberate choice", () => {
  const html = renderToStaticMarkup(
    React.createElement(CharacterPreview, {
      characterId: "character-female-a",
      endpoint: "",
      label: "Ava",
      fallbackImage: "data:image/png;base64,AAA",
    }),
  );
  assert.match(html, /role="tab" aria-selected="true"[^>]*>.*2D picture/s);
  assert.match(html, /3D view/);
  assert.match(html, /data:image\/png/);
  assert.doesNotMatch(
    html,
    /character-preview-canvas|Opening 3D|Drag it to turn/,
  );
});
test("an uploaded figure without a picture is explicitly a general preview", () => {
  const html = renderToStaticMarkup(
    React.createElement(CharacterPreview, {
      characterId: "custom-one",
      endpoint: "",
      label: "My model",
      fallbackImage: null,
    }),
  );
  assert.match(html, /My model/);
  assert.match(html, /General preview/);
  assert.match(html, /3D view/);
  assert.doesNotMatch(html, /<canvas/);
});
test("first-time figure selection also starts in 2D while preserving its real selection actions", () => {
  const id = KENNEY_CHARACTER_IDS[0]!;
  const html = renderToStaticMarkup(
    React.createElement(FirstFigure, {
      endpoint: "",
      shown: id,
      chosen: id,
      busy: false,
      error: null,
      maintainer: false,
      onChoose() {},
      onGoOn() {},
    }),
  );
  assert.match(html, /2D picture/);
  assert.match(html, /3D view/);
  assert.match(html, /Go on/);
  assert.match(html, /role="radio"/);
  assert.doesNotMatch(html, /character-preview-canvas|Drag it to turn/);
});
