import { isConnectionCheckGrant } from "@gammyverse/shared";
import { PlainError, requestJson } from "../entry/plainRequest";
import { runConnectionCheck, type CheckStep, type ConnectionCheckOutcome } from "./connectionCheck";
import { connectionSentence, type ConnectionSentence } from "./connectionSentence";
import { voiceProblems } from "./voiceProblemReport";

const OFFICE_ANSWER_LIMIT_MS = 5_000;
/** Where the test is made: the server and the office the person belongs to. */
export interface CheckPlace { readonly endpoint: string; readonly officeId: string }
export type CheckRefusal = { readonly kind: "wait"; readonly seconds: number } | { readonly kind: "notAllowed" | "failed" };
export class CheckRefused extends Error { constructor(readonly refusal: CheckRefusal) { super(refusal.kind); } }

export function refusalOf(cause: unknown): CheckRefusal {
  if (!(cause instanceof PlainError)) return { kind: "failed" };
  const { status, answer } = cause.failure, seconds = (answer as { retryAfterSeconds?: unknown } | undefined)?.retryAfterSeconds;
  if (status === 429) return { kind: "wait", seconds: typeof seconds === "number" ? seconds : 60 };
  return { kind: status === 401 || status === 403 ? "notAllowed" : "failed" };
}

/**
 * "Test my connection", for every place that offers it: the sound settings, and the message that the network blocks voice.
 * It fails only with CheckRefused, or with the abort of the given signal.
 */
export async function testConnection({ endpoint, officeId }: CheckPlace, say: (step: CheckStep) => void, signal: AbortSignal): Promise<{ outcome: ConnectionCheckOutcome; sentence: ConnectionSentence }> {
  let outcome: ConnectionCheckOutcome;
  try {
    outcome = await runConnectionCheck({
      askOffice: async () => { await requestJson(`${endpoint}/health/live`, { failure: "", limitMs: OFFICE_ANSWER_LIMIT_MS, signal }); },
      tickets: async () => {
        const grant = await requestJson<unknown>(`${endpoint}/media/check`, { method: "POST", body: { officeId }, failure: "", signal });
        if (!isConnectionCheckGrant(grant)) throw new CheckRefused({ kind: "failed" });
        return grant;
      },
      makeEnd: async () => (await import("./connectionCheckRoom")).makeCheckEnd(),
      say, signal, now: () => performance.now(), wait: ms => new Promise(resolve => setTimeout(resolve, ms)),
    });
  } catch (cause) {
    if (signal.aborted || cause instanceof CheckRefused) throw cause;
    throw new CheckRefused(refusalOf(cause));
  }
  const sentence = connectionSentence(outcome);
  if (sentence.problem) void voiceProblems(endpoint).report(sentence.problem, outcome.way);
  return { outcome, sentence };
}
