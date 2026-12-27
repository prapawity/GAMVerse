import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { characterGroups } from "./characterGroups";
Object.assign(globalThis, { React });
const { CharacterPreview } = await import("./CharacterPreview");
const { FirstFigure } = await import("./FirstFigure");

test("a figure preview starts with its 2D<\/span> and offers 3D as a deliberate choice", () => {
  const html = renderToStaticMarkup(
    React.createElement(CharacterPreview, {
      characterId: "character-female-a",
      endpoint: "",
      label: "Ava",
      fallbackImage: "data:image/png;base64,AAA",
    }),
  );
  assert.match(html, /role="tab" aria-selected="true"[^>]*>.*2D<\/span>/s);
  assert.match(html, /3D<\/span>/);
  assert.doesNotMatch(html, /<svg/);
  assert.match(html, /data:image\/png/);
  assert.doesNotMatch(
    html,
    /character-preview-canvas|Loading 3D|Drag it to turn/,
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
  assert.match(html, /3D<\/span>/);
  assert.doesNotMatch(html, /<canvas/);
});
test("first-time figure selection also starts in 2D while preserving its real selection actions", () => {
  const id = characterGroups(null)[0]!.ids[0]!;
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
  assert.match(html, /2D<\/span>/);
  assert.match(html, /3D<\/span>/);
  assert.match(html, /Go on/);
  assert.match(html, /type="radio"/);
  assert.match(html, /Character groups<\/label><select/);
  assert.match(html, /<input(?=[^>]*aria-label="[^"]+")(?=[^>]*checked="")(?=[^>]*type="radio")/);
  assert.doesNotMatch(html, /character-preview-canvas|Drag it to turn/);
});
