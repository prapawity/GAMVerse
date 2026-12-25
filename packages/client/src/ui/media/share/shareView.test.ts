import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { registerHooks } from "node:module";
import { shareLine, shareSurface, shareTitle, type ShareView } from "./shareView";

Object.assign(globalThis, { React });
const cssLoader = registerHooks({ load(url, context, nextLoad) { return url.endsWith(".css") ? { format: "module", source: "", shortCircuit: true } : nextLoad(url, context); } });
const { ShareBar, ShareButton } = await import("./ShareBar");
cssLoader.deregister();

const surface = { kind: "window", name: null } as const; const bob = { username: "bob", name: "Bob" };
const CAPTURED: ShareView[] = [{ state: "starting", surface }, { state: "on", surface, unseenBy: [] }, { state: "on", surface, unseenBy: [bob] }, { state: "paused", why: "line", surface }, { state: "paused", why: "alone", surface }, { state: "asking", surface, people: [bob] }];

test("as long as the browser captures the screen there is a line about it with Stop, also without a line to the server", () => {
  for (const view of CAPTURED) for (const canStart of [true, false]) assert.ok(shareLine(view, canStart)?.actions.includes("stop"), JSON.stringify(view));
  const html = renderToStaticMarkup(createElement(ShareBar, { view: { state: "paused", why: "line", surface }, canStart: false, onAction() {} }));
  assert.match(html, /<button[^>]*>(Stop sharing|หยุดแชร์)<\/button>/); assert.doesNotMatch(html, /disabled/);
});

test("the question names the people and has its button; after the end one can share again where one may", () => {
  assert.deepEqual(shareLine({ state: "asking", surface, people: [bob] }, true), { text: "shareLine.asking", look: "waiting", names: ["Bob"], actions: ["show", "stop"] });
  assert.deepEqual(shareLine({ state: "ended" }, true)?.actions, ["again", "close"]); assert.deepEqual(shareLine({ state: "ended" }, false)?.actions, ["close"]); assert.equal(shareLine({ state: "off" }, true), null);
  const html = renderToStaticMarkup(createElement(ShareBar, { view: { state: "asking", surface, people: ["Bob", "Cleo", "Dan"].map(name => ({ username: name, name })) }, canStart: true, onAction() {} }));
  assert.match(html, /Bob, Cleo/); assert.doesNotMatch(html, /Dan|\{/);
});

test("a window is called by its name only when that name is for people", () => {
  const track = (label: string, displaySurface?: string) => ({ label, getSettings: () => ({ displaySurface }) }) as never;
  assert.deepEqual(shareSurface(track("window:1234:0", "window")), { kind: "window", name: null }); assert.deepEqual(shareSurface(track("web-contents-media-stream://3:4", "browser")), { kind: "tab", name: null });
  assert.deepEqual(shareSurface(track("Budget.xlsx", "window")), { kind: "window", name: "Budget.xlsx" }); assert.deepEqual(shareSurface(track("")), { kind: "unknown", name: null });
});

test("the button in the row of controls stops the screen at every moment and says why one cannot start", () => {
  const button = (capturing: boolean, canStart: boolean, whyNot: string | null = null) => renderToStaticMarkup(createElement(ShareButton, { capturing, canStart, whyNot, onAction() {} }));
  assert.match(button(true, false, "Only listening"), /aria-label="Stop sharing screen"/); assert.doesNotMatch(button(true, false, "Only listening"), /disabled|Only listening/);
  assert.match(button(false, false, "Only listening"), /disabled=""[^>]*title="Only listening"/); assert.doesNotMatch(button(false, true), /disabled/);
});

test("the title of the tab says it as long as the screen is captured, and does not call a paused screen shared", () => {
  assert.deepEqual(CAPTURED.map(shareTitle), CAPTURED.map(view => view.state === "on" ? "shareLine.titleOn" : "shareLine.titlePaused"));
  assert.deepEqual([shareTitle({ state: "off" }), shareTitle({ state: "ended" })], [null, null]);
});
