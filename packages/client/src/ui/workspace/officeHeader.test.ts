import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";

Object.assign(globalThis, { React });
const cssLoader = registerHooks({ load(url, context, nextLoad) {
  if (url.endsWith(".css")) return { format: "module", source: "", shortCircuit: true };
  return nextLoad(url, context);
} });
const { OfficeHeader } = await import("./OfficeNavigation");
cssLoader.deregister();
const render = (onlineCount: number | null) => renderToStaticMarkup(React.createElement(OfficeHeader, { officeName: "HQ", username: "ann", onlineCount, accountOpen: false, onAccount() {} }));

test("without a connection the header does not claim that nobody is online", () => {
  assert.match(render(42), /42 online/);
  assert.match(render(null), /Not connected/);
  assert.doesNotMatch(render(null), /\d online/);
});
