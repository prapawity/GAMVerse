import { availabilityPolicy, type ConversationKind, type CustomStatus, type UserStatus } from "@gammyverse/shared";

/** What the status does right now, in a few words. */
export function availabilityEffectLabel(status: UserStatus, conversation: ConversationKind | null): string {
  if (status === "in-meeting") return conversation === "meeting" || conversation === "private" ? "your meeting stays connected" : "people nearby do not hear you";
  return availabilityPolicy(status, conversation).voice === "off" ? "voice is off" : "your microphone is off, you still hear others";
}

export type CustomStatusFields = {
  customStatusText?: string;
  customStatusEmoji?: string;
  customStatusExpiresAtMs?: number;
};

export function customStatusFromFields(person: CustomStatusFields): CustomStatus | null {
  const text = person.customStatusText ?? "";
  const emoji = person.customStatusEmoji ?? "";
  if (!text && !emoji) return null;
  return { text, emoji, expiresAtMs: person.customStatusExpiresAtMs || null };
}

export function customStatusLabel(person: CustomStatusFields, nowMs = Date.now()): string | null {
  const status = customStatusFromFields(person);
  if (!status || (status.expiresAtMs !== null && status.expiresAtMs <= nowMs)) return null;
  return [status.emoji, status.text].filter(Boolean).join(" ");
}
