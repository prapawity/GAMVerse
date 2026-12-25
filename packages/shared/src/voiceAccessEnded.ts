/** The topic under which the server tells a voice room who may not hear it any more. Participants cannot send data that others receive as the server's. */
export const VOICE_ACCESS_ENDED_TOPIC = "voice-access-ended";
const MAX_IDENTITIES = 1_000, MAX_IDENTITY_LENGTH = 200;

/** The names in the voice room (media identities) of the people concerned. */
export const writeVoiceAccessEnded = (identities: readonly string[]): Uint8Array => new TextEncoder().encode(JSON.stringify({ identities }));

/** Null for anything that is not such a message. */
export function readVoiceAccessEnded(payload: Uint8Array): string[] | null {
  let value: unknown;
  try { value = JSON.parse(new TextDecoder().decode(payload)); } catch { return null; }
  const identities = typeof value === "object" && value !== null ? (value as { identities?: unknown }).identities : null;
  return Array.isArray(identities) && identities.length > 0 && identities.length <= MAX_IDENTITIES
    && identities.every(identity => typeof identity === "string" && identity.length > 0 && identity.length <= MAX_IDENTITY_LENGTH) ? identities : null;
}
