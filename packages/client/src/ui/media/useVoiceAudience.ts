import { useEffect, useState, type RefObject } from "react";
import type { ConversationSnapshot } from "@gammyverse/shared";
import { VoiceAudience } from "./voiceAudience";

/** Keeps the list of people who receive what I share in step with who belongs to the conversation and who is near. */
export function useVoiceAudience(snapshot: ConversationSnapshot | null, nearbySessionIdsRef: RefObject<ReadonlySet<string>>, localSessionIdRef: RefObject<string | null>): VoiceAudience {
  const [audience] = useState(() => new VoiceAudience(() => nearbySessionIdsRef.current, () => localSessionIdRef.current));
  const conversation = snapshot?.conversation ?? null;
  useEffect(() => audience.know(conversation), [audience, conversation]);
  return audience;
}
