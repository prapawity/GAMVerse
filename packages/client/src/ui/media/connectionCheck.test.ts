import assert from "node:assert/strict";
import test from "node:test";
import { runConnectionCheck, soundBetween, type CheckEnd, type CheckStep, type SoundNumbers } from "./connectionCheck";
import { readSoundNumbers } from "./connectionCheckRoom";

const GRANT = { url: "wss://voice.example.com", speak: "speak-ticket", listen: "listen-ticket", voiceAnswers: null as boolean | null };
const RELAY = { urls: ["turns:turn.example.com:443?transport=tcp"], username: "u", credential: "c" };
type Way = SoundNumbers["way"];

function network({ office = true, answers = "open" as "open" | "shut" | "silent", speaks = "open" as "open" | "shut" | "silent", way = "udp" as Way, silent = false, relays = [RELAY] as RTCIceServer[], relayWorks = true, voiceAnswers = null as boolean | null } = {}) {
  const calls: string[] = [], steps: CheckStep[] = [], abort = new AbortController(); let reads = 0, nowMs = 0, made = 0, left = 0;
  const run = () => runConnectionCheck({
    askOffice: async () => { nowMs += 10; if (!office) throw new TypeError("offline"); }, tickets: async () => { calls.push("tickets"); return { ...GRANT, voiceAnswers }; },
    makeEnd: async (): Promise<CheckEnd> => { made++; let gone = false; return {
      open: async (url, ticket, { relays: only }) => { calls.push(`${ticket}${only ? " relay" : ""}`); assert.equal(url, GRANT.url); return only ? relayWorks ? "open" : "shut" : ticket === GRANT.listen ? answers : speaks; },
      strictRelays: () => relays, sendTone: async () => { calls.push("tone"); }, hears: async () => !silent,
      read: async () => ({ got: 100 * ++reads, lost: 0, choppy: 0, samples: 1_000 * reads, delayMs: 30, way }), leave: async () => { if (!gone) left++; gone = true; },
    }; },
    say: step => { steps.push(step); }, now: () => nowMs, wait: async () => {}, signal: abort.signal,
  });
  return { run, calls, steps, abort, ends: () => ({ made, left }) };
}

test("an open network: the listener joins first, the tone is sent, and the strict way is tried with the relay alone", async () => {
  const n = network(), result = await n.run();
  assert.deepEqual(n.steps, ["office", "voice", "sound", "strict"]); assert.deepEqual(n.calls, ["tickets", "listen-ticket", "speak-ticket", "tone", "speak-ticket relay"]);
  assert.deepEqual(result, { officeMs: 10, answers: true, opens: true, way: "udp", sound: { lostPercent: 0, choppyPercent: 0, delayMs: 30 }, strict: true, voiceHost: "voice.example.com", relayHost: "turn.example.com" });
  assert.deepEqual(n.ends(), { made: 3, left: 3 }, "nobody stays in the room");
});

test("the test ends at the first thing that does not work", async () => {
  const offline = network({ office: false }); assert.equal((await offline.run()).officeMs, null); assert.deepEqual(offline.calls, []);
  const silent = await network({ answers: "silent" }).run(); assert.deepEqual([silent.officeMs, silent.answers, silent.opens], [10, false, false]);
  const cut = await network({ answers: "silent", voiceAnswers: true }).run(); assert.deepEqual([cut.answers, cut.opens], [true, false], "the network cuts the voice server off, and the page does not blame the server");
  assert.equal((await network({ answers: "silent", voiceAnswers: false }).run()).answers, false);
  const blocked = network({ answers: "shut" }), result = await blocked.run(); assert.deepEqual([result.answers, result.opens, result.sound], [true, false, null]); assert.deepEqual(blocked.ends(), { made: 1, left: 1 });
  assert.equal((await network({ speaks: "shut" }).run()).opens, false);
  const mute = network({ silent: true }); assert.deepEqual([(await mute.run()).opens, (await mute.run()).sound], [true, null]);
});

test("a way that is port 443 already needs no second try; without such a relay the answer is no", async () => {
  const strict = network({ way: "443" }); assert.equal((await strict.run()).strict, true); assert.ok(!strict.steps.includes("strict"));
  const none = network({ relays: [] }); assert.equal((await none.run()).strict, false); assert.ok(!none.steps.includes("strict"));
  assert.equal((await network({ relayWorks: false }).run()).strict, false);
});

test("a person who goes away leaves nothing running", async () => {
  const n = network(); const running = n.run(); n.abort.abort();
  await assert.rejects(running); const { made, left } = n.ends(); assert.equal(made, left);
});

test("lost and choppy sound are shares of what was sent; nothing received is no sound", () => {
  const from: SoundNumbers = { got: 100, lost: 5, choppy: 0, samples: 1_000, delayMs: 10, way: "udp" };
  assert.deepEqual(soundBetween(from, { ...from, got: 190, lost: 15, choppy: 100, samples: 2_000, delayMs: 40 }), { lostPercent: 10, choppyPercent: 10, delayMs: 40 });
  assert.equal(soundBetween(from, from), null);
});

test("the way is read from the protocol to the relay, not from the type of the candidate", () => {
  const stats = (local: object, pair: object = {}) => new Map<string, object>([
    ["in", { type: "inbound-rtp", id: "in", packetsReceived: 50, packetsLost: 1, totalSamplesReceived: 900, concealedSamples: 30, silentConcealedSamples: 10 }],
    ["pair", { type: "candidate-pair", id: "pair", nominated: true, state: "succeeded", localCandidateId: "local", currentRoundTripTime: 0.0421, ...pair }], ["local", { type: "local-candidate", id: "local", ...local }],
  ]) as unknown as RTCStatsReport;
  assert.deepEqual(readSoundNumbers(stats({ candidateType: "prflx", protocol: "udp", relayProtocol: "tls" })), { got: 50, lost: 1, samples: 900, choppy: 20, delayMs: 42, way: "443" });
  assert.equal(readSoundNumbers(stats({ protocol: "tcp" }))!.way, "tcp"); assert.equal(readSoundNumbers(stats({ protocol: "udp", relayProtocol: "udp" }))!.way, "turn-udp");
  assert.equal(readSoundNumbers(stats({ protocol: "udp" }, { nominated: false }))!.way, null); assert.equal(readSoundNumbers(new Map() as never), null);
});
