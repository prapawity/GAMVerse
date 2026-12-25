import type { VoiceProblemCounts } from "@gammyverse/shared";

/** Under the state of the voice server on the maintainer's page. */
export function voiceServerText(status: string | null | undefined, silentSinceMs: number | null | undefined): string | null {
  if (status !== "unavailable") return null;
  if (typeof silentSinceMs !== "number") return "Does not answer. Nobody can talk.";
  return `Does not answer since ${new Date(silentSinceMs).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}. Nobody can talk.`;
}
/** The number of the last 24 hours, and what stands above it. */
export function voiceProblemText(counts: VoiceProblemCounts | null | undefined): { label: string; value: string } {
  const label = "Could not connect to voice · 24h";
  if (!counts) return { label, value: "Not known" };
  return { label: counts.blocked ? `${label}, ${counts.blocked.toLocaleString()} blocked by their network` : label, value: counts.people.toLocaleString() };
}
