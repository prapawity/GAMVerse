import type { VoiceProblemCounts } from "@gammyverse/shared";

/** Under the state of the voice server on the maintainer's page. */
export function voiceServerText(status: string | null | undefined, silentSinceMs: number | null | undefined): string | null {
  if (status !== "unavailable") return null;
  if (typeof silentSinceMs !== "number") return "Does not answer. Nobody can talk.";
  return `Does not answer since ${new Date(silentSinceMs).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}. Nobody can talk.`;
}
export function voiceProblemText(counts: VoiceProblemCounts | null | undefined): string {
  if (!counts) return "Not known";
  if (!counts.blocked) return counts.people.toLocaleString();
  return `${counts.people.toLocaleString()} (${counts.blocked.toLocaleString()} blocked by their network)`;
}
