import assert from "node:assert/strict";
import test from "node:test";
import { speak } from "../../frame/said";
import { sayer } from "../../words/words";
import { shareLine, shareSentence, shareSurface, shareTitle, type ShareView } from "./shareView";

const surface = { kind: "window", name: null } as const; const bob = { username: "bob", name: "Bob" };
const CAPTURED: ShareView[] = [{ state: "starting", surface }, { state: "on", surface, unseenBy: [] }, { state: "on", surface, unseenBy: [bob] }, { state: "paused", why: "line", surface }, { state: "paused", why: "alone", surface }, { state: "paused", why: "outside", surface }, { state: "asking", surface, people: [bob] }];
const said = (view: ShareView, language: "th" | "en" = "en") => { const say = sayer(language), speaking = (text: Parameters<typeof speak>[1]) => speak(say, text); return speaking(shareSentence(shareLine(view)!, speaking)); };

test("as long as the browser captures the screen there is a line about it with Stop", () => {
  for (const view of CAPTURED) assert.ok(shareLine(view)?.actions.includes("stop"), JSON.stringify(view));
  assert.deepEqual(shareLine({ state: "ended" })?.actions, ["again", "close"]); assert.equal(shareLine({ state: "off" }), null);
});

test("every line is a whole sentence in both languages, with what is shared and with the people by name", () => {
  for (const view of [...CAPTURED, { state: "ended" } as const]) for (const language of ["th", "en"] as const) assert.doesNotMatch(said(view, language), /[{}]|undefined|shareLine/);
  assert.equal(said(CAPTURED[1]!), "You are sharing one window"); assert.equal(said({ state: "on", surface: { kind: "window", name: "Budget.xlsx" }, unseenBy: [] }), "You are sharing Budget.xlsx");
  assert.equal(said({ state: "asking", surface, people: ["Bob", "Cleo", "Dan"].map(name => ({ username: name, name })) }), "Sharing paused. Allow Bob, Cleo and 1 more to view your screen?");
  assert.equal(new Set(CAPTURED.map(view => said(view))).size, CAPTURED.length, "each pause says its own reason");
});

test("a window is called by its name only when that name is for people", () => {
  const track = (label: string, displaySurface?: string) => ({ label, getSettings: () => ({ displaySurface }) }) as never;
  assert.deepEqual(shareSurface(track("window:1234:0", "window")), { kind: "window", name: null }); assert.deepEqual(shareSurface(track("web-contents-media-stream://3:4", "browser")), { kind: "tab", name: null });
  assert.deepEqual(shareSurface(track("Budget.xlsx", "window")), { kind: "window", name: "Budget.xlsx" }); assert.deepEqual(shareSurface(track("")), { kind: "unknown", name: null });
});

test("the title of the tab says it as long as the screen is captured, and does not call a paused screen shared", () => {
  assert.deepEqual(CAPTURED.map(shareTitle), CAPTURED.map(view => view.state === "on" ? "shareLine.titleOn" : "shareLine.titlePaused"));
  assert.deepEqual([shareTitle({ state: "off" }), shareTitle({ state: "ended" })], [null, null]);
});
