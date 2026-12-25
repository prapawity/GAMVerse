import { useEffect, useState } from "react";

/** A dead network stops voice too, but this is noticed a moment later. Until then the page does not claim either. */
export const VOICE_UNSURE_MS = 1_750;
/** on: the conversation goes on without the office line. unsure: too early to say. */
export type VoiceWhileLost = "on" | "off" | "unsure";

export function voiceWhileLost(heard: boolean, lostForMs: number): VoiceWhileLost {
  if (!heard) return "off";
  return lostForMs < VOICE_UNSURE_MS ? "unsure" : "on";
}
export function useVoiceWhileLost(lost: boolean, heard: boolean): VoiceWhileLost {
  const [sure, setSure] = useState(false);
  useEffect(() => {
    setSure(false);
    if (!lost) return;
    const timer = window.setTimeout(() => setSure(true), VOICE_UNSURE_MS);
    return () => window.clearTimeout(timer);
  }, [lost]);
  return voiceWhileLost(heard, sure ? VOICE_UNSURE_MS : 0);
}
