import assert from "node:assert/strict";
import test from "node:test";
import { shownMatters } from "../office/matters";
import { voiceMatter } from "../office/voiceMatter";
import { sayer } from "../words/words";
import { cardChoices, cardWord, declines, remainingDismissals } from "./cardChoices";
import type { FrameState, Matter, Talk } from "./frameState";
import type { Wish } from "./frameWishes";
import { EMPTY_STATE, NINE } from "./look/emptyState";
import { placeSteps, steps } from "./nextStep";
import { speak } from "./said";

const talk: Talk = { kind: "talk", sinceMs: NINE, myHandUp: false, locked: null, recording: null, people: [] };
const appointments = { state: "ready", items: [{ id: "a", fromMs: NINE, toMs: NINE + 60_000, title: "Team", room: "r", place: "Room", mine: true }] } as const;
const withMatter = (matter: Matter): FrameState => ({ ...EMPTY_STATE, matters: [matter] });

test("desk offers remain scoped to one visit and never open a floating card", () => {
  const desk: Matter = { kind: "freeDesk", desk: "east" }, another: Matter = { kind: "freeDesk", desk: "west" };
  const state = withMatter(desk), card = steps(state)[0];
  assert.equal(placeSteps(steps(state), state, false).card, null);
  const { decline, acts } = cardChoices(card);
  assert.deepEqual(acts.map(act => act.wish), [["putAway", "freeDesk east"], ["takeDesk", "east"]]);
  assert.equal(speak(sayer("th"), decline!.word), "ภายหลัง");
  assert.equal(speak(sayer("en"), decline!.word), "Not now");
  const away = new Set([String(decline!.wish[1])]);
  assert.deepEqual(shownMatters([desk, another], away).shown, [another]);
  assert.deepEqual(shownMatters([desk], shownMatters([], away).away).shown, [desk]);
});

test("each request keeps both answers and Escape can only decline", () => {
  const cases: [Matter, Wish, Wish][] = [
    [{ kind: "knock", id: "k", name: "Ann" }, ["answerKnock", "k", false], ["answerKnock", "k", true]],
    [{ kind: "recordAsk", id: "r", name: "Ann" }, ["answerRecording", "r", false], ["answerRecording", "r", true]],
    [{ kind: "askSpeak", id: "a", name: "Ann" }, ["answerSpeaking", "a", false], ["answerSpeaking", "a", true]],
    [{ kind: "deviceProblem", device: "camera", why: "blocked" }, ["putAway", "deviceProblem camera blocked"], ["tryDeviceAgain", "camera"]],
    [{ kind: "deviceProblem", device: "mic", why: "missing" }, ["putAway", "deviceProblem mic missing"], ["tryDeviceAgain", "mic"]],
    [voiceMatter({ text: "voiceLine.micWaiting", actions: ["turnOn", "leaveOff"] }), ["putAway", "trouble micAfterLoss"], ["setMic", true]],
  ];
  for (const [matter, no, yes] of cases) {
    const state = { ...withMatter(matter), appointments, open: "chat" as const };
    for (const phone of [false, true]) {
      const card = placeSteps(steps(state), state, phone).card!;
      const { acts, dismiss, decline } = cardChoices(card);
      assert.deepEqual(acts.map(act => act.wish), [no, yes]);
      assert.equal(dismiss, false);
      assert.deepEqual(decline?.wish, no);
      assert.equal(declines(yes), false);
    }
  }
  for (const wish of [["ownScreen", "show"], ["ownScreen", "again"], ["helpMic", "turnOnWith"], ["helpMic", "turnOn"],
    ["helpMic", "use"], ["setCamera", true], ["answerCall", "c", "go"], ["stopSpeakingToAll"]] satisfies Wish[]) assert.equal(declines(wish), false);
});

test("a deferred suggestion returns on a later visit and cannot hide a changed mic choice", () => {
  const first: Matter = { kind: "ownMic", id: "a", text: ["sound.silent"], acts: [{ icon: "settings", word: ["sound.choose"], wish: ["helpMic", "choose"] }] };
  const before = steps(withMatter(first)), ids = [before[0].id];
  assert.equal(remainingDismissals(ids, before), ids);
  assert.deepEqual(remainingDismissals(ids, steps(EMPTY_STATE)), []);
  const now = steps(withMatter({ ...first, acts: [...first.acts, { icon: "close", word: ["sound.leaveOff"], wish: ["helpMic", "leaveOff"] }] }));
  assert.deepEqual(remainingDismissals(ids, now), []);
});

test("the appointment precedes voice trouble only outside a talk, and retry has a working close", () => {
  for (const matter of [voiceMatter({ text: "voiceLine.reconnecting", actions: ["tryNow"] }), voiceMatter({ text: "voiceLine.blocked", actions: ["tryNow"] }),
    voiceMatter({ text: "voiceLine.noAnswer", actions: ["tryNow"] }), { kind: "trouble", id: "voice", voiceLine: true, text: ["media.failed"] } as const]) {
    const state = withMatter(matter);
    assert.equal(steps({ ...state, appointments })[0].id, "appointment a");
    assert.equal(steps({ ...state, appointments, talk })[0].id, steps(state)[0].id);
    const { card } = placeSteps(steps(state), state, false);
    const { decline } = cardChoices(card!);
    assert.equal(decline?.wish[0], "putAway");
    assert.deepEqual(shownMatters([matter], new Set([String(decline!.wish[1])])).shown, []);
  }
  const other = withMatter({ kind: "trouble", id: "walk", text: ["step.noWay"] });
  assert.equal(steps({ ...other, appointments })[0].id, "trouble walk");
});

test("button text stays short regardless of the sender's name", () => {
  const [wave] = steps(withMatter({ kind: "wave", name: "W".repeat(40), id: "w" }));
  const { acts } = cardChoices(wave);
  assert.deepEqual(acts.map(act => speak(sayer("en"), cardWord(act))), ["Acknowledged", "Walk over", "Nudge back"]);
  assert.deepEqual(acts[1].wish, ["walkTo", "w"]);
  assert.equal(sayer("th")("step.waiting", { count: 2 }), "ยังมีอีก 2 เรื่อง");
  assert.equal(sayer("en")("step.waiting", { count: 1 }), "1 more waiting");
});
