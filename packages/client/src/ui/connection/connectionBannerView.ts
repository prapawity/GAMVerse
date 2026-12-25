import type { ConnectionProblem } from "./officeRejoin";

export type ConnectionStatus = "connecting" | "connected" | "reconnecting" | "disconnected";
export type ConnectionAction = "tryNow" | "enterHere" | "lobby";
export type ConnectionBannerView = { text: string; waiting: boolean; actions: ConnectionAction[] };

export const CONNECTION_ACTION_LABEL: Record<ConnectionAction, string> = { tryNow: "Try now", enterHere: "Use it here", lobby: "Return to lobby" };
/** From this try on the wait is long enough to offer buttons. */
const LONG_WAIT_TRIES_COUNT = 3;

/** The one message about the line to the office. Null while everything works. It never shows a raw network error. */
export function connectionBannerView(status: ConnectionStatus, problem: ConnectionProblem | null): ConnectionBannerView | null {
  if (status === "connected") return null;
  if (!problem) return waiting(status === "reconnecting" ? "Connection lost. Voice is off. Reconnecting…" : "Connecting to the office…");
  switch (problem.reason) {
    case "elsewhere": return stopped("This office is open in another tab or on another device.");
    case "full": return waiting(`${problem.message ?? "This office is full."} Trying again…`, ["tryNow", "lobby"]);
    case "lost": {
      const actions: ConnectionAction[] = problem.tries >= LONG_WAIT_TRIES_COUNT ? ["tryNow", "lobby"] : [];
      if (!problem.wasInside) return waiting("Could not reach the office. Trying again…", actions);
      return waiting(actions.length ? "Still no connection. Voice is off. Trying again…" : "Connection lost. Voice is off. Reconnecting…", actions);
    }
    default: return stopped("You are not in the office.");
  }
}

const waiting = (text: string, actions: ConnectionAction[] = []): ConnectionBannerView => ({ text, waiting: true, actions });
const stopped = (text: string): ConnectionBannerView => ({ text, waiting: false, actions: ["enterHere", "lobby"] });

/** Shown in the lobby, because there is no office to go back to. */
export const OFFICE_GONE_TEXT = { access: "You no longer have access to this office.", deleted: "This office was deleted." };
