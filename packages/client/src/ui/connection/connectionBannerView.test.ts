import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { connectionBannerView } from "./connectionBannerView.ts";
import { plainWords, sayer } from "../words/words.ts";
import { VOICE_UNSURE_MS, voiceWhileLost } from "./voiceWhileLost.ts";
import type { ConnectionEnd } from "./officeRejoin.ts";

Object.assign(globalThis, { React });
const problem = (reason: ConnectionEnd, tries = 1, wasInside = true, message?: string) => ({ reason, tries, wasInside, message });

test("there is a message in every state except a working connection", () => {
  assert.equal(connectionBannerView("connected", null), null);
  for (const status of ["connecting", "reconnecting", "disconnected"] as const) {
    for (const reason of [null, "lost", "full", "elsewhere", "left"] as const) {
      assert.ok(connectionBannerView(status, reason && problem(reason))!.text.length > 10, `${status} ${reason}`);
    }
  }
});

test("a lost line says from the first second that voice is off and that the app is working on it", () => {
  for (const view of [connectionBannerView("reconnecting", null), connectionBannerView("reconnecting", problem("lost"))]) {
    assert.equal(view!.text, "Connection lost. Voice is off. Reconnecting…");
    assert.deepEqual([view!.waiting, view!.actions], [true, []]);
  }
  assert.deepEqual(connectionBannerView("reconnecting", problem("lost", 5))!.actions, ["tryNow", "lobby"]);
});

test("while the conversation goes on without the office line, the page does not say that voice is off", () => {
  for (const lost of [null, problem("lost"), problem("lost", 6)]) {
    assert.equal(connectionBannerView("reconnecting", lost, "on")!.text, "The office is reconnecting. You can go on talking");
    assert.doesNotMatch(connectionBannerView("reconnecting", lost, "unsure")!.text, /[Vv]oice|talk/, "in the first moment nobody knows");
    assert.match(connectionBannerView("reconnecting", lost, "off")!.text, /Voice is off/);
  }
  assert.match(plainWords(connectionBannerView("reconnecting", null, "on", sayer("th"))!.text), /ยังคุยกันต่อได้/);
  assert.deepEqual([voiceWhileLost(true, 0), voiceWhileLost(true, VOICE_UNSURE_MS), voiceWhileLost(false, 0)], ["unsure", "on", "off"]);
});

test("raw network errors are never shown, but the limit of the office is", () => {
  assert.doesNotMatch(connectionBannerView("reconnecting", problem("lost", 9, true, "Bad Gateway"))!.text, /Gateway/);
  assert.equal(connectionBannerView("reconnecting", problem("full", 1, false, "This office is full (150 people)."))!.text, "This office is full (150 people). Trying again…");
});

test("an office that was opened elsewhere waits for the person", () => {
  const view = connectionBannerView("disconnected", problem("elsewhere"))!;
  assert.deepEqual([view.waiting, view.actions], [false, ["enterHere", "lobby"]]);
});

test("the banner is announced politely and offers its buttons", async () => {
  const { ConnectionBanner } = await import("./ConnectionBanner.tsx");
  const html = renderToStaticMarkup(React.createElement(ConnectionBanner, { status: "disconnected", heard: false, problem: problem("elsewhere"), onAction() {} }));
  assert.match(html, /role="status" aria-live="polite"/);
  assert.match(html, /<button type="button">Use it here<\/button><button type="button">Go to my offices<\/button>/);
  assert.doesNotMatch(renderToStaticMarkup(React.createElement(ConnectionBanner, { status: "connected", heard: false, problem: null, onAction() {} })), /connection-banner"/);
});
