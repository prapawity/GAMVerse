import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import type { Room } from "livekit-client";
import type { ConversationSnapshot } from "@gammyverse/shared";
import { ProximityAudience } from "./proximityAudience";
import type { VoiceTarget } from "./voiceTarget";

/** Keeps the list of people who receive my sound in the open in step with who is near and who belongs to the group. */
export function useProximityAudience(snapshot: ConversationSnapshot | null, nearbySessionIdsRef: RefObject<ReadonlySet<string>>, localSessionIdRef: RefObject<string | null>) {
  const [audience] = useState(() => new ProximityAudience());
  const conversation = snapshot?.conversation;
  // Unknown for a moment while the office connection is lost: the last list stays in force.
  const membersRef = useRef(conversation?.members);
  if (conversation?.kind === "proximity") membersRef.current = conversation.members;
  const refresh = useCallback(() => {
    if (membersRef.current) audience.update(membersRef.current, nearbySessionIdsRef.current, localSessionIdRef.current);
  }, [audience, nearbySessionIdsRef, localSessionIdRef]);
  useEffect(refresh, [refresh, conversation]);
  const enter = useCallback((room: Room | null, target: VoiceTarget | null) => audience.enter(target?.kind === "proximity" ? room : null, refresh), [audience, refresh]);
  return { enter, refresh };
}
