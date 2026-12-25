import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test, { after } from "node:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";

// The shared-package test runner uses classic JSX; supply the real React runtime.
Object.assign(globalThis, { React });
const cssLoader = registerHooks({ load(url, context, nextLoad) {
  return url.endsWith(".css") ? { format: "module", source: "", shortCircuit: true } : nextLoad(url, context);
} });
after(() => { cssLoader.deregister(); Reflect.deleteProperty(globalThis, "React"); });

test("outside the meeting the person still learns what became of the recording, in one message", async () => {
  const { MeetingRecordingOutcome } = await import("./MeetingRecordingControl");
  const show = (error: string | null, notice: string | null) => renderToStaticMarkup(React.createElement(MeetingRecordingOutcome, { recording: { error, notice } }));
  assert.equal(show(null, null), "");
  assert.match(show(null, "Recording downloaded to this device."), /role="status">Recording downloaded to this device\.</);
  const both = show("The recording ended while you were reconnecting.", "Recording downloaded to this device.");
  assert.equal(both.match(/role="status"/g)?.length, 1, "two messages would cover each other");
  assert.match(both, /reconnecting\. Recording downloaded/);
});
