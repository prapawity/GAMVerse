import assert from "node:assert/strict";
import test, { after } from "node:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IconButton } from "./IconButton";

// The shared-package test runner uses classic JSX; supply the real React runtime.
Object.assign(globalThis, { React });
after(() => { Reflect.deleteProperty(globalThis, "React"); });
const { personSettings } = await import("../../settings/browserSettings");
const { RailItem, BarButton, BarLine, Button, CameraTile, Choice, PersonRow, Question, StateNote, Switch } = await import("./index");
const noop = () => {}, h = React.createElement, html = renderToStaticMarkup;
personSettings.change({ language: "en" });

test("compact office controls retain their actions, panel state and unread count", () => {
  const mic = html(h(BarButton, { compact: true, icon: "mic", state: "blocked", word: "Mic blocked", why: "Permission required", onPress: noop }));
  assert.match(mic, /aria-label="Mic blocked"/);
  assert.match(mic, /aria-describedby=/);
  assert.match(mic, /class="k-tool-hint" aria-hidden="true">Mic blocked/);
  assert.doesNotMatch(mic, /class="k-slot"/);
  const chat = html(h(BarButton, { compact: true, expanded: true, icon: "chat", word: "Chat", count: 3, countName: "3 new messages", onPress: noop }));
  assert.match(chat, /aria-expanded="true"/);
  assert.match(chat, /aria-label="Chat .*3 new messages"/);
  const rail = html(h(RailItem, { compact: true, icon: "people", chosen: true, word: "People", value: 12, onPress: noop }));
  assert.match(rail, /aria-current="true"/);
  assert.match(rail, /class="k-heard-only">People/);
  assert.match(rail, /<span>12<\/span>/);
});

test("a bar button keeps the room of all its words, and only the word that is true is heard", () => {
  const shown = html(h(BarButton, { icon: "mic", state: "on", word: "Turn off mic", words: ["Turn on mic", "Turn off mic", "Mic blocked"], onPress: noop }));
  assert.match(shown, /is-live/);
  assert.match(shown, /<span>Turn off mic<\/span><span aria-hidden="true">Turn on mic<\/span><span aria-hidden="true">Mic blocked<\/span>/);
});

test("the quiet and main mic each reserve both labels in the other weight without a second accessible name", () => {
  const words = ["Turn on mic", "Turn off mic"];
  for (const kind of ["quiet", "main"] as const) {
    const shown = html(h(BarButton, { icon: "mic", state: "off", kind, word: words[0]!, words, onPress: noop }));
    assert.match(shown, /class="k-bar-weight" aria-hidden="true"><span class="k-slot"><span>Turn on mic<\/span><span aria-hidden="true">Turn off mic<\/span>/);
  }
});

test("a blocked and a lost bar button do not look live and carry a mark", () => {
  for (const state of ["blocked", "lost"] as const) {
    const shown = html(h(BarButton, { icon: "mic", state, word: "x", why: "Why", onPress: noop }));
    assert.doesNotMatch(shown, /is-live/);
    assert.match(shown, /k-mark/);
    assert.match(shown, /aria-describedby/);
  }
});

test("a button that cannot be used says why and never sends the form", () => {
  const shown = html(h(Button, { word: "Save", why: "The room is locked", submit: true, onPress: noop }));
  assert.match(shown, /type="button"/);
  assert.match(shown, /aria-disabled="true"/);
  assert.match(shown, /The room is locked/);
  assert.doesNotMatch(shown, / disabled/, "it must stay reachable with the keyboard");
});

test("a destructive icon tool keeps its accessible name and cannot submit while stopped", () => {
  const shown = html(h(IconButton, { icon: "trash", kind: "danger", word: "Delete office", stopped: true, submit: true }));
  assert.match(shown, /class="k-tool-button is-danger"/);
  assert.match(shown, /aria-label="Delete office"/);
  assert.match(shown, /aria-disabled="true"/);
  assert.match(shown, /type="button"/);
  assert.doesNotMatch(shown, /aria-busy="true"/);
});

test("one answer stands in the order of the Tab key and carries the tick", () => {
  const shown = html(h(Choice<string>, { name: "Size", value: "b", answers: [{ value: "a", word: "A" }, { value: "b", word: "B" }], onChoose: noop }));
  assert.equal(shown.match(/tabindex="0"/g)?.length, 1);
  assert.match(shown, /aria-checked="true" tabindex="0"[^>]*><svg/);
});

test("a switch exposes its state without a duplicate caption", () => {
  for (const on of [true, false]) {
    const view = html(h(Switch, { word: "Calm", on, onChange: noop }));
    assert.match(view, new RegExp('role="switch" aria-checked="' + on + '"'));
    assert.match(view, />Calm</);
    assert.doesNotMatch(view, />(On|Off)</);
  }
});

test("the safe answer comes first and the dangerous one is red", () => {
  const shown = html(h(Question, { question: "Leave?", stay: "Stay", go: "Leave now", danger: true, onStay: noop, onGo: noop }));
  assert.ok(shown.indexOf("Stay") < shown.indexOf("Leave now"));
  assert.match(shown, /role="alertdialog"/);
  assert.match(shown, /is-danger/);
});

test("the five states of missing contents have five sentences, and only a failure offers to try again at once", () => {
  const states = ["loading", "empty", "failed", "offline", "noRight"] as const;
  const notes = states.map((state) => html(h(StateNote, { state, onTryAgain: noop })));
  assert.equal(new Set(notes.map((note) => /<strong>(.*?)<\/strong>/.exec(note)?.[1])).size, states.length);
  assert.deepEqual(notes.map((note) => note.includes("Retry")), [false, false, true, true, false]);
});

test("a person is told by words, not by the colour of a disc", () => {
  assert.match(html(h(PersonRow, { name: "Manee", state: "busy", picture: null, search: "man", onPress: noop })), /<mark>Man<\/mark>ee.*Busy/);
  assert.match(html(h(CameraTile, { name: "Manee", voice: "talking" })), /Manee is talking/);
  assert.doesNotMatch(html(h(CameraTile, { name: "Manee", voice: "talking", lineLost: true })), /is talking|is-live/);
});

test("the sentence who hears me keeps the room of its longest form", () => {
  assert.match(html(h(BarLine, { icon: "ear", look: "no", words: "Nobody hears you", all: ["Nobody hears you", "100 people hear you"] })), /<span>Nobody hears you<\/span><span aria-hidden="true">100 people hear you<\/span>/);
});

test("a row that opens stands in the same box open and closed, so its button is not thrown away with the focus", () => {
  const row = (chosen: boolean) => html(h(PersonRow, { name: "Manee", state: "free", picture: null, opens: true, chosen, onPress: noop }, "More"));
  for (const chosen of [true, false]) assert.match(row(chosen), new RegExp(`^<section class="[^"]+"><button[^>]*aria-expanded="${chosen}"`));
  assert.match(row(true), /More/);
  assert.doesNotMatch(row(false), /More/);
});

test("a submitted question cannot promise cancellation while the answer is being saved", () => {
  const shown = html(h(Question, { question: "Pause?", stay: "Cancel", go: "Pause", busy: true, onStay: noop, onGo: noop }));
  assert.equal(shown.match(/aria-disabled="true"/g)?.length, 2);
  assert.equal(shown.match(/aria-busy="true"/g)?.length, 1);
});
