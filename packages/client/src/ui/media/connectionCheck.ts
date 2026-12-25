import type { ConnectionCheckGrant, VoiceWay } from "@gammyverse/shared";
import type { ConnectionCheckResult, SoundQuality } from "./connectionSentence";

const OFFICE_REQUESTS = 5;
/** Longest wait for a connection to voice, and then for the first sound. */
export const OPEN_LIMIT_MS = 10_000;
const FIRST_SOUND_LIMIT_MS = 8_000;
/** Sound needs a moment until its first numbers mean something. */
const SETTLE_MS = 1_000;
const LISTEN_MS = 5_000;
const STRICT_LIMIT_MS = 6_000;

/** Counters of the received sound since its beginning. */
export interface SoundNumbers { readonly got: number; readonly lost: number; readonly choppy: number; readonly samples: number; readonly delayMs: number | null; readonly way: VoiceWay | null }
/** One end of the private test room. */
export interface CheckEnd {
  /** silent: the voice server did not answer. shut: it answered, but no way for sound opened. */
  open(url: string, ticket: string, options: { limitMs: number; relays?: readonly RTCIceServer[] }): Promise<"open" | "shut" | "silent">;
  /** Relays that look like a website from outside; the voice server names them when it answers. */
  strictRelays(): readonly RTCIceServer[];
  sendTone(): Promise<void>;
  hears(limitMs: number): Promise<boolean>;
  read(): Promise<SoundNumbers | null>;
  leave(): Promise<void>;
}
export type CheckStep = "office" | "voice" | "sound" | "strict";
export interface ConnectionCheckParts {
  /** One small request to the office. It fails when there is no answer. */
  askOffice(): Promise<void>;
  tickets(): Promise<ConnectionCheckGrant>;
  makeEnd(): Promise<CheckEnd>;
  say(step: CheckStep): void;
  now(): number;
  wait(ms: number): Promise<void>;
  signal: AbortSignal;
}
const NOTHING: ConnectionCheckResult = { officeMs: null, answers: false, opens: false, way: null, sound: null, strict: null };
export type ConnectionCheckOutcome = ConnectionCheckResult & { readonly voiceHost: string | null; readonly relayHost: string | null };

const percent = (part: number, whole: number): number => Math.round(1_000 * Math.max(0, part) / whole) / 10;
/** null: nothing came through in this time. */
export function soundBetween(before: SoundNumbers, after: SoundNumbers): SoundQuality | null {
  const got = after.got - before.got, lost = after.lost - before.lost, samples = after.samples - before.samples;
  if (got <= 0 || samples <= 0) return null;
  return { lostPercent: percent(lost, got + Math.max(0, lost)), choppyPercent: percent(after.choppy - before.choppy, samples), delayMs: after.delayMs };
}
const hostOf = (url: string | undefined): string | null => /^[a-z]+:(?:\/\/)?([^/:?]+)/i.exec(url ?? "")?.[1] ?? null;
const firstUrl = ({ urls }: RTCIceServer): string | undefined => typeof urls === "string" ? urls : urls[0];

/**
 * Finds out whether voice works in this network. A quiet tone goes to the voice server and comes back to this page, in a room made for this
 * one test. The microphone is never touched, nothing is played, and nobody else can be in the room.
 */
export async function runConnectionCheck({ askOffice, tickets, makeEnd, say, now, wait, signal }: ConnectionCheckParts): Promise<ConnectionCheckOutcome> {
  const ends: CheckEnd[] = [], makes = async () => { signal.throwIfAborted(); const end = await makeEnd(); ends.push(end); return end; };
  let result = NOTHING, voiceHost: string | null = null, relayHost: string | null = null;
  const done = (update: Partial<ConnectionCheckResult> = {}): ConnectionCheckOutcome => ({ ...result, ...update, voiceHost, relayHost });
  const leaveAll = () => Promise.allSettled(ends.map(end => end.leave()));
  signal.addEventListener("abort", leaveAll, { once: true });
  try {
    say("office");
    const officeMs = await medianAnswer(askOffice, now);
    signal.throwIfAborted();
    if (officeMs === null) return done();
    result = { ...result, officeMs };

    say("voice");
    const grant = await tickets();
    voiceHost = hostOf(grant.url);
    const listener = await makes(), opened = await listener.open(grant.url, grant.listen, { limitMs: OPEN_LIMIT_MS });
    signal.throwIfAborted();
    const relays = listener.strictRelays();
    relayHost = relays[0] ? hostOf(firstUrl(relays[0])) : null;
    // The office hears the voice server and this browser does not: then it is the network in between, not the server.
    result = { ...result, answers: opened !== "silent" || grant.voiceAnswers === true };
    if (opened !== "open") return done();
    const speaker = await makes(), speaks = await speaker.open(grant.url, grant.speak, { limitMs: OPEN_LIMIT_MS });
    signal.throwIfAborted();
    if (speaks !== "open") return done();
    result = { ...result, opens: true };

    say("sound");
    await speaker.sendTone();
    if (await listener.hears(FIRST_SOUND_LIMIT_MS)) {
      await wait(SETTLE_MS);
      const before = await listener.read();
      await wait(LISTEN_MS);
      const after = await listener.read();
      if (before && after) result = { ...result, sound: soundBetween(before, after), way: after.way };
    }
    signal.throwIfAborted();
    await speaker.leave();
    if (result.way === "443") return done({ strict: true });
    if (!result.sound) return done();
    if (!relays.length) return done({ strict: false });
    say("strict");
    return done({ strict: await (await makes()).open(grant.url, grant.speak, { limitMs: STRICT_LIMIT_MS, relays }) === "open" });
  } finally {
    signal.removeEventListener("abort", leaveAll);
    await leaveAll();
  }
}

async function medianAnswer(ask: () => Promise<void>, now: () => number): Promise<number | null> {
  const times: number[] = [];
  try { for (let request = 0; request < OFFICE_REQUESTS; request++) { const from = now(); await ask(); times.push(now() - from); } }
  catch { return null; }
  return Math.round(times.sort((a, b) => a - b)[OFFICE_REQUESTS >> 1]!);
}
