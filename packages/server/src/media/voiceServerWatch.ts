import type { VoiceServerState } from "@gammyverse/shared";
import { logServerError, logServerEvent } from "../infra/logger.js";

export const VOICE_SERVER_LOOK_MS = 10_000;
const VOICE_SERVER_TIMEOUT_MS = 2_000;
export const JOIN_COUNTS_LOOK_MS = 60_000;
/** Joins are compared over this time. */
export const JOIN_GAP_WINDOW_MS = 10 * 60_000;
/** This many people more who tried than who got a way for sound are no accident. */
export const JOIN_GAP_PEOPLE = 5;

async function askVoiceServer(path = "/", base = process.env.LIVEKIT_INTERNAL_URL ?? "http://livekit:7880"): Promise<string> {
  const answer = await fetch(new URL(path, base), { signal: AbortSignal.timeout(VOICE_SERVER_TIMEOUT_MS) });
  if (!answer.ok) throw new Error(`The voice server answered with ${answer.status}.`);
  return answer.text();
}

/** Knows whether the voice server answers. Walking and chat work without it, so it never makes the office unready. */
export class VoiceServerWatch {
  private state: VoiceServerState = { answers: null, silentSinceMs: null };
  constructor(private readonly ask: () => Promise<unknown> = askVoiceServer, private readonly now = Date.now) {}
  current(): VoiceServerState { return this.state; }
  /** For /health/ready: "unknown" only in the first moments after the start. */
  word(): "ready" | "unavailable" | "unknown" { return this.state.answers === null ? "unknown" : this.state.answers ? "ready" : "unavailable"; }
  async look(): Promise<void> {
    try {
      await this.ask();
      if (this.state.answers === false) logServerEvent("realtime", "voice.server.answers", { silentForMs: this.now() - this.state.silentSinceMs! });
      this.state = { answers: true, silentSinceMs: null };
    } catch (error) {
      if (this.state.answers === false) return;
      logServerError("realtime", "voice.server.silent", error);
      this.state = { answers: false, silentSinceMs: this.now() };
    }
  }
}

export type JoinCounts = { tried: number; worked: number };
/** From LiveKit's own counters: how many began to open a way for sound, and how many got one. rtc_connected counts blocked people too. */
export function readJoinCounts(metrics: string): JoinCounts {
  const counts = { rtc_init: 0, rtc_active: 0 };
  for (const [, state, count] of metrics.matchAll(/^livekit_participant_join_total\{[^}]*\bstate="(rtc_init|rtc_active)"[^}]*\} (\d+)/gm)) counts[state as keyof typeof counts] += Number(count);
  return { tried: counts.rtc_init, worked: counts.rtc_active };
}

/** Finds out that several people do not get voice, without knowing who they are. */
export class JoinGapWatch {
  private looks: (JoinCounts & { atMs: number })[] = [];
  /** How many people more tried than succeeded, once per window; null: no gap. Whoever joined since the last look may still be on the way. */
  read(counts: JoinCounts, atMs: number): number | null {
    const last = this.looks.at(-1);
    if (last && (counts.tried < last.tried || counts.worked < last.worked)) this.looks = []; // The voice server has started anew.
    this.looks = [...this.looks.filter(look => atMs - look.atMs <= JOIN_GAP_WINDOW_MS), { ...counts, atMs }];
    const first = this.looks[0]!, before = this.looks.at(-2) ?? first, gap = (before.tried - first.tried) - (counts.worked - first.worked);
    if (gap < JOIN_GAP_PEOPLE) return null;
    this.looks = this.looks.slice(-1);
    return gap;
  }
}

/** LIVEKIT_METRICS_URL is optional: the address of LiveKit's own counters (prometheus_port) in the private network. */
export function startVoiceServerWatch(metricsUrl = process.env.LIVEKIT_METRICS_URL): VoiceServerWatch {
  const watch = new VoiceServerWatch();
  void watch.look();
  setInterval(() => void watch.look(), VOICE_SERVER_LOOK_MS).unref();
  if (metricsUrl) {
    const gaps = new JoinGapWatch();
    // A failed look says nothing new: whether the voice server answers is watched above.
    setInterval(() => void askVoiceServer("/metrics", metricsUrl).then(text => {
      const people = gaps.read(readJoinCounts(text), Date.now());
      if (people) logServerEvent("realtime", "voice.join.gap", { people });
    }, () => undefined), JOIN_COUNTS_LOOK_MS).unref();
  }
  return watch;
}
