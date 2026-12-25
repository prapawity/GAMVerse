import { sayer, type Say } from "../words/words";
import type { ConnectionProblem } from "./officeRejoin";
import type { VoiceWhileLost } from "./voiceWhileLost";

export type ConnectionStatus = "connecting" | "connected" | "reconnecting" | "disconnected";
export type ConnectionAction = "tryNow" | "enterHere" | "lobby";
export type ConnectionBannerView = { text: string; waiting: boolean; actions: ConnectionAction[] };

export const CONNECTION_ACTION_LABEL: Record<ConnectionAction, string> = { tryNow: "Try now", enterHere: "Use it here", lobby: "Go to my offices" };
/** From this try on the wait is long enough to offer buttons. */
const LONG_WAIT_TRIES_COUNT = 3;
const LOST_WORD = { on: "voiceLine.officeLostVoiceOn", off: "voiceLine.officeLostVoiceOff", unsure: "voiceLine.officeLost" } as const;

/** The one message about the line to the office. Null while everything works. It never shows a raw network error, and says about voice only what is true. */
export function connectionBannerView(status: ConnectionStatus, problem: ConnectionProblem | null, voice: VoiceWhileLost = "off", say: Say = sayer("en")): ConnectionBannerView | null {
  if (status === "connected") return null;
  if (!problem) return waiting(status === "reconnecting" ? say(LOST_WORD[voice]) : "Connecting to the office…");
  switch (problem.reason) {
    case "elsewhere": return stopped("This office is open in another tab or on another device.");
    case "full": return waiting(`${problem.message ?? "This office is full."} Trying again…`, ["tryNow", "lobby"]);
    case "lost": {
      const actions: ConnectionAction[] = problem.tries >= LONG_WAIT_TRIES_COUNT ? ["tryNow", "lobby"] : [];
      if (!problem.wasInside) return waiting("Could not reach the office. Trying again…", actions);
      return waiting(say(actions.length && voice === "off" ? "voiceLine.officeStillLost" : LOST_WORD[voice]), actions);
    }
    default: return stopped("You are not in the office.");
  }
}

const waiting = (text: string, actions: ConnectionAction[] = []): ConnectionBannerView => ({ text, waiting: true, actions });
const stopped = (text: string): ConnectionBannerView => ({ text, waiting: false, actions: ["enterHere", "lobby"] });
