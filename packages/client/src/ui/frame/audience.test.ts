import assert from "node:assert/strict";
import test from "node:test";
import { heardLine, lostWords, seenLine } from "./audience";
import type { FrameState } from "./frameState";
import { EMPTY_STATE } from "./look/emptyState";

const at = (part: Partial<FrameState>): FrameState => ({ ...EMPTY_STATE, ...part });
const on = { state: "on" } as const, off = { state: "off" } as const, lost = { state: "lost" } as const, blocked = { state: "blocked" } as const;
const heard = (part: Partial<FrameState>) => { const { key, look, count } = heardLine(at(part)); return [key, look, count]; };
const seen = (part: Partial<FrameState>) => { const { key, look, count } = seenLine(at(part)); return [key, look, count]; };
const five = { hear: 5, see: 5, toAll: false };

test("who hears me: every sentence, by what is really received", () => {
  assert.deepEqual(heard({ mic: off, audience: five }), ["heard.nobody", "no", 0]);
  assert.deepEqual(heard({ mic: blocked, audience: five }), ["heard.nobody", "no", 0]);
  assert.deepEqual(heard({ mic: on, audience: five }), ["heard.by", "yes", 5]);
  assert.deepEqual(heard({ mic: on, audience: { ...five, hear: 0 } }), ["heard.nobodyNear", "no", 0]);
  assert.deepEqual(heard({ mic: on, audience: { ...five, hear: null } }), ["heard.connecting", "problem", 0]);
  assert.deepEqual(heard({ mic: on, audience: { ...five, toAll: true } }), ["heard.everybody", "yes", 0]);
});

test("who hears me: the lost line goes before everything, then the mic, then the whole office", () => {
  const line = { state: "lost", tries: 2, nextTryAtMs: null } as const;
  assert.deepEqual(heard({ line, mic: on, audience: { ...five, toAll: true } }), ["heard.nobody", "problem", 0]);
  assert.deepEqual(heard({ line, mic: off }), ["heard.nobody", "no", 0]);
  assert.deepEqual(heard({ line: { state: "elsewhere" }, mic: on, audience: five }), ["heard.nobody", "problem", 0]);
  assert.deepEqual(heard({ mic: lost, audience: five }), ["heard.nobody", "problem", 0]);
  assert.deepEqual(heard({ mic: off, audience: { ...five, toAll: true } }), ["heard.everybody", "yes", 0], "who speaks to all has a mic of its own for it");
  assert.deepEqual(heard({ mic: on, audience: { hear: null, see: 0, toAll: true } }), ["heard.everybody", "yes", 0]);
  assert.deepEqual(heard({ line: { state: "weak" }, mic: on, audience: five }), ["heard.by", "yes", 5]);
});

test("who sees me: face, screen, both, nobody", () => {
  assert.deepEqual(seen({ audience: five }), ["seen.nobody", "no", 0]);
  assert.deepEqual(seen({ camera: on, audience: five }), ["seen.by", "yes", 5]);
  assert.deepEqual(seen({ share: on, audience: five }), ["seen.screen", "yes", 5]);
  assert.deepEqual(seen({ camera: on, share: on, audience: five }), ["seen.both", "yes", 5]);
  assert.deepEqual(seen({ camera: on, share: null, audience: five }), ["seen.by", "yes", 5]);
  assert.deepEqual(seen({ camera: on, audience: { ...five, see: 0 } }), ["seen.nobody", "no", 0]);
  assert.deepEqual(seen({ camera: on, audience: { ...five, see: null } }), ["seen.connecting", "problem", 0]);
});

test("who sees me: a lost line or a lost picture is nobody, and a problem only when something should go out", () => {
  const line = { state: "lost", tries: 1, nextTryAtMs: null } as const;
  assert.deepEqual(seen({ line, camera: on, audience: five }), ["seen.nobody", "problem", 0]);
  assert.deepEqual(seen({ line, share: on, audience: five }), ["seen.nobody", "problem", 0]);
  assert.deepEqual(seen({ line, audience: five }), ["seen.nobody", "no", 0]);
  assert.deepEqual(seen({ camera: off, audience: { ...five, allSee: true } }), ["seen.everybody", "yes", 0]);
  assert.deepEqual(seen({ line, audience: { ...five, allSee: true } }), ["seen.nobody", "no", 0]);
  assert.deepEqual(seen({ share: lost, audience: five }), ["seen.nobody", "problem", 0]);
});

test("the sound has a line of its own: while it runs, a lost line of the office silences nobody, and that is said", () => {
  const line = { state: "lost", tries: 1, nextTryAtMs: null, voiceGoesOn: true } as const;
  assert.deepEqual(heard({ line, mic: on, audience: five }), ["heard.by", "yes", 5]);
  assert.deepEqual(seen({ line, camera: on, audience: five }), ["seen.by", "yes", 5]);
});

const talker = (notListening?: true) => ({ id: "manee", name: "Manee", picture: null, mic: true, camera: false, talking: false, handUp: false, loudness: 1, ...(notListening ? { notListening } : {}) });
const talkWith = (notListening?: true): FrameState["talk"] => ({ kind: "talk", sinceMs: 0, myHandUp: false, locked: null, recording: null, people: [talker(notListening)] });
test("somebody stands beside me but has left the talk: nobody hears me, not \"nobody is near\"", () => {
  assert.deepEqual(heard({ mic: on, audience: { ...five, hear: 0 }, talk: talkWith(true) }), ["heard.nobody", "no", 0]);
  assert.deepEqual(heard({ mic: on, audience: { ...five, hear: 0 }, talk: talkWith() }), ["heard.nobodyNear", "no", 0]);
  const talk = { ...talkWith()!, people: [{ ...talker(), lineLost: true }] };
  assert.deepEqual(heard({ mic: on, audience: { ...five, hear: 0 }, talk }), ["heard.nobody", "no", 0]);
  assert.deepEqual(lostWords(at({ talk, line: { state: "lost", tries: 1, nextTryAtMs: null, voiceGoesOn: true } })), [["line.lostHelp"]]);
});

test("while the line is lost only what is true is said, and only what comes back is promised", () => {
  const line = { state: "lost", tries: 1, nextTryAtMs: null } as const, held = { ...line, voiceGoesOn: true }, words = (part: Partial<FrameState>) => lostWords(at({ line, ...part })).map(([key]) => key);
  assert.deepEqual(words({ mic: on, line: held, audience: five, talk: talkWith() }), ["line.stillHeard"]);
  assert.deepEqual(words({ mic: off, line: held, audience: five, talk: talkWith() }), ["line.talkGoesOn"], "with the mic off nobody hears me");
  assert.deepEqual(words({ mic: on, line: { ...line, voiceGoesOn: "unsure" }, audience: five, talk: talkWith() }), [], "too early to promise anything");
  assert.deepEqual(words({ mic: on, line: held, audience: { ...five, hear: 0 } }), ["line.lostHelp"], "alone there is nobody who hears");
  assert.deepEqual(words({ mic: on, line: held, audience: { ...five, hear: 0 }, talk: talkWith(true) }), ["line.lostHelp"]);
  assert.deepEqual(words({ mic: lost }), ["line.lostHelp", "line.micBack"]);
  assert.deepEqual(words({ mic: off, share: lost }), ["line.lostHelp", "shareLine.titlePaused"]);
  assert.deepEqual(words({ mic: off }), ["line.lostHelp"], "a mic that was off does not come back");
  assert.deepEqual(words({ mic: lost, matters: [{ kind: "trouble", id: "voice", text: ["media.lineLost"] }] }), ["line.lostHelp", "line.micBack", "line.cameraAgain"]);
});
