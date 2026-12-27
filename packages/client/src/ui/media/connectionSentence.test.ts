import assert from "node:assert/strict";
import test from "node:test";
import { sayer } from "../words/words";
import { connectionSentence, MAX_DELAY_MS, MAX_LOST_PERCENT, resultForIt, type ConnectionCheckResult } from "./connectionSentence";

const GOOD: ConnectionCheckResult = { officeMs: 20, answers: true, opens: true, way: "udp", sound: { lostPercent: 0, choppyPercent: 0, delayMs: 20 }, strict: true };
const TABLE: [string, Partial<ConnectionCheckResult>, "good" | "weak" | "bad", string, string | null, string | null][] = [
  ["everything works", {}, "good", "Voice works well.", null, null],
  ["no website", { officeMs: null, answers: false, opens: false, sound: null }, "bad", "Unable to connect to the office.", "Check your connection or retry.", null],
  ["voice server silent", { answers: false, opens: false, sound: null }, "bad", "Office connected. Voice service unavailable.", "Contact your office administrator.", "no-answer"],
  ["no way for sound", { opens: false, way: null, sound: null }, "bad", "Your network blocks voice. Movement and chat remain available.", "Switch networks or share the test results with IT.", "blocked"],
  ["no sound", { sound: null }, "bad", "Voice connects, but no sound comes through.", "Check your VPN settings or contact your office administrator.", "no-sound"],
  ["lost", { sound: { lostPercent: MAX_LOST_PERCENT + 0.1, choppyPercent: 0, delayMs: 20 } }, "weak", "Packet loss may cause audio interruptions.", "Use a cable or move closer to the Wi-Fi, and stop large downloads.", null],
  ["choppy", { sound: { lostPercent: 0, choppyPercent: 9, delayMs: 400 } }, "weak", "Packet loss may cause audio interruptions.", "Use a cable or move closer to the Wi-Fi, and stop large downloads.", null],
  ["late", { sound: { lostPercent: MAX_LOST_PERCENT, choppyPercent: 0, delayMs: MAX_DELAY_MS + 1 } }, "weak", "Audio is delayed.", "Check your network and VPN settings.", null],
  ["detour over 443", { way: "443" }, "good", "Your network blocks direct connections. Relayed audio may be delayed.", null, null],
  ["detour over tcp", { way: "tcp", sound: { lostPercent: 0, choppyPercent: 0, delayMs: MAX_DELAY_MS } }, "good", "Your network blocks direct connections. Relayed audio may be delayed.", null, null],
];

for (const [name, change, verdict, text, advice, problem] of TABLE) test(`one sentence and one thing to do: ${name}`, () => {
  const sentence = connectionSentence({ ...GOOD, ...change }), en = sayer("en");
  assert.deepEqual([sentence.verdict, en(sentence.text as "check.good"), sentence.advice && en(sentence.advice as "check.good"), sentence.problem], [verdict, text, advice, problem]);
});

test("the result for IT names what to open, and nothing about the person or their computer", () => {
  const about = { at: new Date("2026-01-01T03:42:00Z"), browser: "chrome", voiceHost: "voice.example.com", relayHost: null };
  const blocked = resultForIt({ ...GOOD, opens: false, way: null, sound: null, strict: null }, about, "Your network blocks voice.");
  assert.match(blocked, /Way for sound: blocked/); assert.match(blocked, /Lost: not measured/); assert.match(blocked, /only websites: not tested/);
  assert.match(blocked, /Please allow UDP 7882 to voice\.example\.com\. If that is not possible: TCP 7881 to voice\.example\.com\.$/);
  const relayed = resultForIt({ ...GOOD, way: "443" }, { ...about, relayHost: "turn.example.com" }, "Voice works.");
  assert.match(relayed, /relay, TLS on port 443/); assert.match(relayed, /or TCP 443 to turn\.example\.com\.$/); assert.match(relayed, /Lost: 0 %, choppy: 0 %, delay: 20 ms/);
});
