import type { VoiceProblemReason, VoiceWay } from "@gammyverse/shared";
import type { WordKey } from "../words/words";

/** More than this share lost or made up is heard as choppy sound. */
export const MAX_LOST_PERCENT = 5;
/** From here people begin to talk over each other. */
export const MAX_DELAY_MS = 250;

export interface SoundQuality { readonly lostPercent: number; readonly choppyPercent: number; readonly delayMs: number | null }
/** What the test found out, in the order in which it asks. Whatever comes after a failed step is not known. */
export interface ConnectionCheckResult {
  /** The median of several small requests; null: the office does not answer. */
  readonly officeMs: number | null;
  /** The voice server answers. */
  readonly answers: boolean;
  /** A way for sound opens. */
  readonly opens: boolean;
  readonly way: VoiceWay | null;
  readonly sound: SoundQuality | null;
  /** Would it work where only websites are allowed? null: not tested. */
  readonly strict: boolean | null;
}
type CheckKey = Extract<WordKey, `check.${string}`>;
export interface ConnectionSentence {
  readonly verdict: "good" | "weak" | "bad";
  readonly text: CheckKey;
  readonly advice: CheckKey | null;
  /** For the owner's count of people without voice. */
  readonly problem: VoiceProblemReason | null;
}

/** One plain sentence and one thing to do. */
export function connectionSentence({ officeMs, answers, opens, way, sound }: ConnectionCheckResult): ConnectionSentence {
  const say = (verdict: ConnectionSentence["verdict"], text: CheckKey, advice: CheckKey | null = null, problem: VoiceProblemReason | null = null) => ({ verdict, text, advice, problem });
  if (officeMs === null) return say("bad", "check.noOffice", "check.noOfficeHelp");
  if (!answers) return say("bad", "check.noAnswer", "check.noAnswerHelp", "no-answer");
  if (!opens) return say("bad", "check.blocked", "check.blockedHelp", "blocked");
  if (!sound) return say("bad", "check.noSound", "check.noSoundHelp", "no-sound");
  if (sound.lostPercent > MAX_LOST_PERCENT || sound.choppyPercent > MAX_LOST_PERCENT) return say("weak", "check.lossy", "check.lossyHelp");
  if (sound.delayMs !== null && sound.delayMs > MAX_DELAY_MS) return say("weak", "check.slow", "check.slowHelp");
  return way === "udp" ? say("good", "check.good") : say("good", "check.detour");
}

/** The ports of LiveKit in compose.production.yaml. */
const VOICE_UDP_PORT = 7882, VOICE_TCP_PORT = 7881;
const WAY_NAMES: Record<VoiceWay, string> = { udp: "direct, UDP", tcp: "direct, TCP", "turn-udp": "relay, UDP", "turn-tcp": "relay, TCP", "443": "relay, TLS on port 443" };
const yesNo = (value: boolean | null): string => value === null ? "not tested" : value ? "yes" : "no";

/** For the IT department, always in English. It names the voice server and nothing about the person. */
export function resultForIt(result: ConnectionCheckResult, { at, browser, voiceHost, relayHost }: { at: Date; browser: string; voiceHost: string; relayHost: string | null }, sentence: string): string {
  const { officeMs, answers, opens, way, sound, strict } = result;
  return [
    `GAMVerse connection test, ${at.toISOString()}`, sentence, "",
    `Browser: ${browser}`,
    `Office answers: ${officeMs === null ? "no" : `yes, ${officeMs} ms`}`,
    `Voice server answers: ${yesNo(officeMs === null ? null : answers)}`,
    `Way for sound: ${way ? WAY_NAMES[way] : opens ? "open, kind not known" : answers ? "blocked" : "not tested"}`,
    `Lost: ${sound ? `${sound.lostPercent} %, choppy: ${sound.choppyPercent} %, delay: ${sound.delayMs === null ? "not known" : `${sound.delayMs} ms`}` : "not measured"}`,
    `Works in networks that allow only websites: ${yesNo(strict)}`, "",
    `Please allow UDP ${VOICE_UDP_PORT} to ${voiceHost}. If that is not possible: TCP ${VOICE_TCP_PORT} to ${voiceHost}${relayHost ? `, or TCP 443 to ${relayHost}` : ""}.`,
  ].join("\n");
}
