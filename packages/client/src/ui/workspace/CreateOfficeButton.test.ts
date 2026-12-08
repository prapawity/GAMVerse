import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";

Object.assign(globalThis, { React });
const { CreateOfficeButton } = await import("./CreateOfficeButton");
const render = (enabled: boolean | null, busy = false) => renderToStaticMarkup(React.createElement(CreateOfficeButton, { enabled, busy, onClick() {} }));

test("create office button is disabled when off, unavailable, or busy", () => {
  assert.doesNotMatch(render(true), /disabled=""/);
  assert.match(render(false), /disabled=""/);
  assert.match(render(false), /turned off by a maintainer/);
  assert.match(render(null), /disabled=""/);
  assert.match(render(true, true), /disabled=""/);
});
