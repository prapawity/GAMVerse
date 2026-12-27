import type { Line } from "./frameState";

/** Conversation actions use the same connected states as the media bar. */
export function shortPhoneTalkActionsAvailable(inTalk: boolean, line: Line["state"]): boolean {
  return inTalk && line !== "lost" && line !== "elsewhere";
}
