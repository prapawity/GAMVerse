import type { OfficeConnection } from "../../connection/officeConnection";
import { availabilityPolicy, type UserStatus } from "@gammyverse/shared";
import { deriveConversationVoiceTarget } from "../media/conversationState";
import { useConversation } from "../media/useConversation";
import { useConversationListening } from "./useConversationListening";
import { usePublicConversations } from "./usePublicConversations";
import { useMeetOffers } from "./useMeetOffers";
import { useConversationAccess } from "./useConversationAccess";
import type { ConversationAccessZone } from "./conversationAccessState";

const AVAILABILITY_UNAVAILABLE_LABEL = "Go back to Available to use your microphone, camera or screen share.";
const JOIN_TO_PUBLISH_LABEL = "Join the conversation before turning on your microphone, camera or screen share.";
export interface OfficeConversationsProps {
  room: OfficeConnection | null;
  beforeMeetTravel?(): void;
  officeId: string | null;
  sessionKey: string | null;
  status: UserStatus;
  accessZoneId?: string | null;
  accessZones?: readonly ConversationAccessZone[];
}
const EMPTY_ACCESS_ZONES: readonly ConversationAccessZone[] = [];
export function useOfficeConversations({ beforeMeetTravel, room, officeId, sessionKey, status, accessZoneId = null, accessZones = EMPTY_ACCESS_ZONES }: OfficeConversationsProps) {
  const conversation = useConversation(room, officeId, sessionKey);
  const conversationKind = conversation?.conversation?.kind ?? null;
  const statusVoice = availabilityPolicy(status, conversationKind).voice;
  const listening = useConversationListening({ officeId, conversationId: conversation?.conversation?.id ?? null, conversationKind, status });
  const publicConversations = usePublicConversations(room, officeId, sessionKey, conversation?.roomIncarnationId);
  const meetOffers = useMeetOffers(room, officeId, sessionKey, status, conversation?.roomIncarnationId, beforeMeetTravel);
  const privateAccess = useConversationAccess({ room, officeId, sessionKey, zoneId: accessZoneId, zones: accessZones, roomIncarnationId: conversation?.roomIncarnationId });
  const conversationTarget = deriveConversationVoiceTarget(conversation, sessionKey, room === null, listening.effectiveMode);
  const canPublishConversation = listening.effectiveMode === "join";
  const publishingDisabledReason = canPublishConversation ? null : statusVoice === "join" ? JOIN_TO_PUBLISH_LABEL : AVAILABILITY_UNAVAILABLE_LABEL;
  return { conversation, listening, publicConversations, meetOffers, privateAccess, conversationTarget, canPublishConversation, publishingDisabledReason, statusVoice };
}
export type OfficeConversationsModel = ReturnType<typeof useOfficeConversations>;
