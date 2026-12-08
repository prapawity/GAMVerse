import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";

Object.assign(globalThis, { React });
const { WalkToDeskButton } = await import("./WalkToDeskButton");
const render = (hasDesk: boolean, atDesk: boolean, disabled = false) => renderToStaticMarkup(React.createElement(WalkToDeskButton, { hasDesk, atDesk, disabled, onWalkToDesk() {} }));

test("the bottom-dock action is enabled only when a desk trip can start", () => {
  assert.match(render(true, false), /aria-label="Walk to desk"/);
  assert.doesNotMatch(render(true, false), /disabled=""/);
  assert.match(render(false, false), /disabled=""/);
  assert.match(render(true, true), /disabled=""/);
  assert.match(render(true, false, true), /disabled=""/);
});
