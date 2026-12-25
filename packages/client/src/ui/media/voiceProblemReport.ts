import type { VoiceProblemReason, VoiceProblemReport, VoiceWay } from "@gammyverse/shared";
import { requestSignal } from "../entry/requestSignal";
import { browserFamily } from "./browserFamily";
import type { VoiceRoom, VoiceRoomAdapter } from "./voiceRoomTypes";

/** A short outage repairs itself and is no news. Only somebody who has had no voice this long is counted. */
export const PROBLEM_AFTER_MS = 20_000;
/** Attempts of one outage never lie further apart: the longest pause and the longest wait for an answer. Later ones are another outage. */
export const OUTAGE_GAP_MS = 60_000;
const REPORT_LIMIT_MS = 8_000;
const CANCELLED = "Cancelled";

/** Tells the owner that voice failed for somebody: once for each reason as long as the page is open. */
export class VoiceProblemReporter {
  private readonly reported = new Set<VoiceProblemReason>();
  private failingSinceMs: number | null = null;
  private lastFailureMs = 0;
  constructor(private readonly send: (reason: VoiceProblemReason, way: VoiceWay | null) => Promise<boolean>, private readonly now: () => number = () => performance.now()) {}

  async report(reason: VoiceProblemReason, way: VoiceWay | null = null): Promise<void> {
    if (this.reported.has(reason)) return;
    this.reported.add(reason);
    if (!await this.send(reason, way).catch(() => false)) this.reported.delete(reason);
  }
  worked(): void { this.failingSinceMs = null; }
  /** The person talks to nobody now, so nobody misses the voice. */
  noConversation(): void { this.failingSinceMs = null; }
  failed(reason: VoiceProblemReason): void {
    const nowMs = this.now();
    if (nowMs - this.lastFailureMs > OUTAGE_GAP_MS) this.failingSinceMs = null;
    this.lastFailureMs = nowMs;
    this.failingSinceMs ??= nowMs;
    if (nowMs - this.failingSinceMs >= PROBLEM_AFTER_MS) void this.report(reason);
  }
}

/**
 * Follows whether joining a voice room works, without changing what the session sees. It has worked once sound is proven to get through;
 * somebody who leaves before that counts neither way.
 */
export function watchJoin<R extends VoiceRoom>(adapter: VoiceRoomAdapter<R>, reporter: Pick<VoiceProblemReporter, "worked" | "failed">): VoiceRoomAdapter<R> {
  const { room, events } = adapter, connect = room.connect.bind(room);
  let answered = false;
  room.on(events.SignalConnected, () => { answered = true; });
  room.connect = async (...how: Parameters<VoiceRoom["connect"]>) => {
    try { await connect(...how); }
    catch (cause) {
      // The person walked on, or the ticket was refused: neither says anything about the network.
      const { reasonName, status } = cause as { reasonName?: string; status?: number };
      if (reasonName !== CANCELLED && !(status && status >= 400 && status < 500)) reporter.failed(answered ? "blocked" : "no-answer");
      throw cause;
    }
  };
  adapter.witness = { proven: () => reporter.worked(), lost: () => reporter.failed("no-sound") };
  return adapter;
}

const reporters = new Map<string, VoiceProblemReporter>();
/** The one reporter of this page for a server. */
export function voiceProblems(endpoint: string): VoiceProblemReporter {
  const known = reporters.get(endpoint);
  if (known) return known;
  const reporter = new VoiceProblemReporter(async (reason, way) => {
    const limited = requestSignal(REPORT_LIMIT_MS), report: VoiceProblemReport = { reason, way, browser: browserFamily(navigator.userAgent) };
    try { return (await fetch(`${endpoint}/media/problem`, { method: "POST", credentials: "include", signal: limited.signal, headers: { "Content-Type": "application/json" }, body: JSON.stringify(report) })).ok; }
    finally { limited.done(); }
  });
  reporters.set(endpoint, reporter);
  return reporter;
}
