import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test, { after } from "node:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { largestScale, restingScale } from "./map2dPixels";

// The shared-package test runner uses classic JSX; supply the real React runtime and a page.
const world = globalThis as { React?: unknown; window?: { devicePixelRatio: number } }, before = { React: world.React, window: world.window };
world.React = React;
after(() => { Object.assign(world, before); });
const cssLoader = registerHooks({ load: (url, context, nextLoad) => url.endsWith(".css") ? { format: "module", source: "", shortCircuit: true } : nextLoad(url, context) });
const { Map2dZoomButtons } = await import("./Map2dControls");
cssLoader.deregister();

type Button = React.ReactElement<{ "aria-label"?: string; disabled?: boolean; onClick(): void }>;
/** Where a click on + or − leads, or null when the button is switched off. */
function clicks(scalePxPerM: number, dpr: number, name: "Zoom in" | "Zoom out"): number | null {
  world.window = { devicePixelRatio: dpr };
  let zoomed: number | null = null;
  const group = Map2dZoomButtons({ scalePxPerM, onZoom: (pxPerM) => { zoomed = pxPerM; } }) as React.ReactElement<{ children: Button[] }>;
  const button = group.props.children.find((child) => child.props["aria-label"] === name)!;
  if (!button.props.disabled) button.props.onClick();
  return zoomed;
}

test("the + button leads from one sharp zoom to the next and is off at the largest one of the screen", () => {
  for (const [dpr, steps] of [[1, [128, 160]], [1.25, [128, 153.6]], [1.5, [128, 448 / 3]], [2, [128, 160]]] as const) {
    const seen: number[] = [];
    for (let at = clicks(restingScale({ pxPerM: 96, dpr }), dpr, "Zoom in"); at !== null && seen.length < 9; at = clicks(at, dpr, "Zoom in")) seen.push(at);
    assert.deepEqual(seen.map((pxPerM) => pxPerM.toFixed(3)), steps.map((pxPerM) => pxPerM.toFixed(3)), `ratio ${dpr}`);
    assert.equal(clicks(largestScale(dpr), dpr, "Zoom in"), null);
  }
});

test("the − button is off only when the whole campus is on the screen", () => {
  assert.equal(clicks(6, 1, "Zoom out"), null);
  assert.equal(clicks(7, 1, "Zoom out"), 6);
  assert.equal(clicks(32, 1, "Zoom out"), 25.6);
  assert.match(renderToStaticMarkup(React.createElement(Map2dZoomButtons, { scalePxPerM: 6, onZoom() {} })), /<button[^>]*disabled=""[^>]*>−<\/button>/);
});
