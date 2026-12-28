import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { DeviceCheckLayout } from "./DeviceCheckLayout";
Object.assign(globalThis, { React });
const parts = { preview: "Camera preview and Try", devices: "Device selectors and Play", note: "Status", background: "Background", noise: "Less noise", line: "Connection test" };
test("prejoin groups preview and device settings before the connection and entry preferences", () => {
  const page = renderToStaticMarkup(React.createElement(DeviceCheckLayout, { ...parts, entryAside: "Skip next time" }));
  assert.match(page, /way-in-preview.*e-check.*Camera preview and Try.*way-in-display.*way-in-options.*Device selectors and Play.*Status.*Background.*Less noise.*way-in-entry-options.*Connection test.*Skip next time/);
});
test("settings and other device checks preserve the existing preview-pair and device order", () => {
  const page = renderToStaticMarkup(React.createElement(DeviceCheckLayout, parts));
  assert.match(page, /e-check is-pair.*Camera preview and Try.*Device selectors and Play.*Status.*Background.*Less noise.*Connection test/);
  assert.doesNotMatch(page, /way-in-/);
});

test("prejoin keeps private capture actions together and separates connection from entry preferences", () => {
  const page = renderToStaticMarkup(React.createElement(DeviceCheckLayout, { ...parts, trial: "Test camera and microphone", previewStatus: "Microphone feedback", entryAside: "Skip next time" }));
  assert.match(page, /way-in-trials.*Test camera and microphone.*way-in-display.*Microphone feedback/s);
  assert.match(page, /way-in-options.*Device selectors and Play.*Background.*Less noise.*way-in-entry-options.*Connection test.*Skip next time/s);
});
