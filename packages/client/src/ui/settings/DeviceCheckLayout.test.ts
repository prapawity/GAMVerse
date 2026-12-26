import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { DeviceCheckLayout } from "./DeviceCheckLayout";
Object.assign(globalThis, { React });
const parts = { preview: "Camera preview and Try", devices: "Device selectors and Play", note: "Status", background: "Background", noise: "Less noise", line: "Connection test" };
test("only WayIn places skip before preview and connection on the left with every device control on the right", () => {
  const page = renderToStaticMarkup(React.createElement(DeviceCheckLayout, { ...parts, entryAside: "Skip next time" }));
  assert.match(page, /way-in-preview.*Skip next time.*e-check.*Camera preview and Try.*Connection test.*way-in-options.*Device selectors and Play.*Status.*Background.*Less noise/);
});
test("settings and other device checks preserve the existing preview-pair and device order", () => {
  const page = renderToStaticMarkup(React.createElement(DeviceCheckLayout, parts));
  assert.match(page, /e-check is-pair.*Camera preview and Try.*Device selectors and Play.*Status.*Background.*Less noise.*Connection test/);
  assert.doesNotMatch(page, /way-in-/);
});
