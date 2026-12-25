import { useEffect, useState } from "react";
import type { MicrophoneAfterLoss } from "./officeVoiceIntent";
import { voiceNoticeView, type VoiceNoticeView } from "./voiceNoticeView";
import type { VoiceProblem } from "./voiceProblem";

/** A short hiccup is not worth a message. */
const RECONNECTING_NOTICE_DELAY_MS = 500;
/** Joining a conversation usually takes less than this. */
const CONNECTING_NOTICE_DELAY_MS = 3_000;

function useLasting(active: boolean, delayMs: number): boolean {
  const [lasting, setLasting] = useState(false);
  useEffect(() => {
    setLasting(false);
    if (!active) return;
    const timer = window.setTimeout(() => setLasting(true), delayMs);
    return () => window.clearTimeout(timer);
  }, [active, delayMs]);
  return active && lasting;
}

/** What is wrong with voice right now, or with the microphone after a loss. It stays until it is no longer true. */
export function useVoiceNotice({ busy, reconnecting, problem, microphone, canTurnOn, voiceOff }: {
  busy: boolean; reconnecting: boolean; problem: VoiceProblem | null; microphone: MicrophoneAfterLoss | null; canTurnOn: boolean;
  /** The person's status switches voice off, so nothing is missing. */ voiceOff: boolean;
}): VoiceNoticeView | null {
  const lost = reconnecting && !voiceOff;
  const showReconnecting = useLasting(lost, RECONNECTING_NOTICE_DELAY_MS);
  const showConnecting = useLasting((busy || reconnecting) && !voiceOff, CONNECTING_NOTICE_DELAY_MS);
  return voiceNoticeView({ connecting: showConnecting, reconnecting: showReconnecting, problem, microphone, canTurnOn });
}
