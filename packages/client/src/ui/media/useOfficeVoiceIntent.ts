import { sessionMediaAccess } from "./sessionMediaAccess";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { OfficeVoiceIntent, type MicrophoneAfterLoss, type VoiceFacts, type VoiceIntentSession } from "./officeVoiceIntent";
import type { VoiceAudience } from "./voiceAudience";
import type { useVoiceHold } from "./voiceHold";
import { voiceTargetKey } from "./voiceTarget";

export type OfficeVoice = { intent: OfficeVoiceIntent; /** What the page has to say about the microphone after a loss. */ microphoneAfterLoss: MicrophoneAfterLoss | null };

/** Tells the voice session whenever something it depends on has changed. Call it below the effect that opens the session. */
export function useOfficeVoiceIntent(sessionRef: RefObject<VoiceIntentSession | null>, hold: ReturnType<typeof useVoiceHold>, audience: Pick<VoiceAudience, "release">,
  facts: Omit<VoiceFacts, "inOffice"> & { /** So that a press of the button is noticed. */ muted: boolean }, inOffice: () => ReadonlySet<string>): OfficeVoice {
  const [microphoneAfterLoss, show] = useState<MicrophoneAfterLoss | null>(null);
  const factsRef = useRef<VoiceFacts>({ ...facts, inOffice });
  factsRef.current = { ...facts, inOffice };
  const intent = useMemo(() => new OfficeVoiceIntent(() => sessionRef.current, hold, audience, () => factsRef.current, show), []);
  useEffect(() => () => intent.reset(), [intent]);
  useEffect(() => sessionMediaAccess.subscribe(allowed => { if (!allowed) { hold.end(); intent.reset(); } }), [intent, hold]);
  useEffect(() => intent.update(), [intent, facts.snapshot, voiceTargetKey(facts.target), facts.mode, facts.sessionKey, facts.voiceOff, facts.me, facts.muted, hold.active]);
  return { intent, microphoneAfterLoss };
}
