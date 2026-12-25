import type { ConversationGrantBinding, ConversationTokenMode } from "@gammyverse/shared";

export type VoiceTarget = { kind: "meeting" | "private" | "proximity" | "spotlight"; id: string; officeId: string; sessionKey: string; mode?: ConversationTokenMode } & Partial<ConversationGrantBinding>;
export interface VoiceTargetInputs {
  officeId: string | null;
  sessionKey: string | null;
  paused: boolean;
  meetingZoneId: string | null;
  privateZoneId: string | null;
  proximityGroupId: string | null;
}

export function resolveVoiceTarget(inputs: VoiceTargetInputs): VoiceTarget | null {
  const { officeId, sessionKey, paused, meetingZoneId, privateZoneId, proximityGroupId } = inputs;
  if (paused || !officeId || !sessionKey) return null;
  const identity = { officeId, sessionKey };
  if (meetingZoneId) return { ...identity, kind: "meeting", id: meetingZoneId };
  if (privateZoneId) return { ...identity, kind: "private", id: privateZoneId };
  if (proximityGroupId) return { ...identity, kind: "proximity", id: proximityGroupId };
  return null;
}

export function voiceTargetKey(target: VoiceTarget | null): string {
  return JSON.stringify(target && [target.officeId, target.sessionKey, target.kind, target.id,
    target.conversationId, target.conversationGeneration, target.roomIncarnationId, target.mode ?? "join"]);
}

/**
 * Whether switching `previous` to `next` keeps the same place for local media.
 * A proximity group is one audience per session, and so is the spotlight; a meeting or private zone is one audience per zone,
 * even when a conversation generation or room incarnation churns because someone else left.
 */
export function keepsAudience(previous: VoiceTarget | null, next: VoiceTarget | null): boolean {
  if (!previous || !next) return false;
  if (voiceTargetKey(previous) === voiceTargetKey(next)) return true;
  if (previous.officeId !== next.officeId || previous.sessionKey !== next.sessionKey || previous.kind !== next.kind) return false;
  return previous.kind === "proximity" || previous.kind === "spotlight" || ((previous.kind === "meeting" || previous.kind === "private") && previous.id === next.id);
}
