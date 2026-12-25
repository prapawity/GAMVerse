import type { VoiceProblem } from "./voiceProblem";

export type Schedule = (callback: () => void, delayMs: number) => () => void;
export const browserTimer: Schedule = (callback, delayMs) => { const timer = setTimeout(callback, delayMs); return () => clearTimeout(timer); };

export const VOICE_RETRY_BASE_MS = 500;
/** Somebody who waits for sound is back soon after the network is. */
export const VOICE_RETRY_MAX_DELAY_MS = 2_000;
/** A voice server that has not answered for more than ten seconds is asked less often: every try needs a new ticket of the office server. */
export const VOICE_RETRY_NO_ANSWER_TRIES = 8;
export const VOICE_RETRY_NO_ANSWER_DELAY_MS = 3_500;
/** From this try on, after more than a minute, an outage is a long one and the tries become rare. */
export const VOICE_RETRY_LONG_OUTAGE_TRIES = 40;
export const VOICE_RETRY_LONG_OUTAGE_DELAY_MS = 8_000;
/** After this many failed attempts captured camera and screen are released. Retrying goes on for as long as the target is valid. */
export const VOICE_MEDIA_RELEASE_ATTEMPTS = 8;
/** A working room whose line has died is joined again within this time; not by everybody in the same moment. */
export const VOICE_REPAIR_SPREAD_MS = 200;
const VOICE_RETRY_MULTIPLIER = 2;
/** Share of the delay that is random, so that everybody does not return in the same moment after an outage. */
const VOICE_RETRY_JITTER_RATIO = 0.3;

/** `random` is between 0 and 1. */
export function voiceRetryDelayMs(tries: number, random: number, problem: VoiceProblem | null = null): number {
  const jitter = 1 + (random * 2 - 1) * VOICE_RETRY_JITTER_RATIO;
  const longestMs = tries >= VOICE_RETRY_LONG_OUTAGE_TRIES ? VOICE_RETRY_LONG_OUTAGE_DELAY_MS
    : problem === "noAnswer" && tries >= VOICE_RETRY_NO_ANSWER_TRIES ? VOICE_RETRY_NO_ANSWER_DELAY_MS : VOICE_RETRY_MAX_DELAY_MS;
  return Math.min(VOICE_RETRY_BASE_MS * VOICE_RETRY_MULTIPLIER ** tries, longestMs) * jitter;
}

/** A request on a dead line would hang for minutes. */
export const VOICE_TICKET_LIMIT_MS = 3_000;
/** Every third try waits longer, for a line that is only slow. */
export const VOICE_TICKET_SLOW_LIMIT_MS = 10_000;
const SLOW_LINE_TRY_EVERY = 3;
export const voiceTicketLimitMs = (tries: number): number => tries % SLOW_LINE_TRY_EVERY === SLOW_LINE_TRY_EVERY - 1 ? VOICE_TICKET_SLOW_LIMIT_MS : VOICE_TICKET_LIMIT_MS;

/** The same limits for the voice server: the library alone would wait 15 s for its answer and 15 s for the media path. */
export const VOICE_CONNECT_LIMITS = { websocketTimeout: 5_000, peerConnectionTimeout: 10_000 };

/** The library first says that the room is gone and then why. A room that is gone without a reason fails after this time. */
export const VOICE_FAILURE_REASON_LIMIT_MS = 500;

/** A room that has not finished leaving by then no longer holds up the next one. */
export const VOICE_TEARDOWN_LIMIT_MS = 1_000;
/** Settles like `leaving`, but at the latest after the limit. */
export function leftInTime(leaving: Promise<unknown>, schedule: Schedule = browserTimer): Promise<void> {
  return new Promise((resolve, reject) => {
    const cancel = schedule(resolve, VOICE_TEARDOWN_LIMIT_MS);
    leaving.then(() => { cancel(); resolve(); }, (error: unknown) => { cancel(); reject(error); });
  });
}
