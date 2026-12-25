import { logServerError, logServerEvent } from "../infra/logger.js";
import { voicePeople, voiceRoomNames, liveKitConfigured, readLiveKitIdentity, removeZoneParticipants } from "../media/service.js";
import { VoiceRemoval, type VoicePresence } from "../media/voiceRemoval.js";
import { readSignInsWithAccess } from "../offices/accessQueries.js";

/** Somebody whose name is not one of ours, and offices of another database on the same LiveKit, are left alone. */
export async function voiceWithoutAccess<T extends VoicePresence>(people: readonly T[], read = readSignInsWithAccess): Promise<T[]> {
  const ours = people.flatMap(person => { const signIn = readLiveKitIdentity(person.identity); return signIn ? [{ person, ...signIn, officeId: person.officeId }] : []; });
  const { offices, mayStay } = await read(ours);
  return ours.filter(entry => offices.has(entry.officeId) && !mayStay(entry)).map(entry => entry.person);
}

/** Without the LiveKit keys in its environment a process leaves this to the realtime service, which looks when it has started. */
export function createVoiceRemoval(service: "api" | "realtime"): Pick<VoiceRemoval, "begin"> {
  if (!liveKitConfigured()) {
    logServerEvent(service, "voice.removal.unconfigured");
    return { begin() {} };
  }
  return new VoiceRemoval({
    rooms: voiceRoomNames, identities: voicePeople, withoutAccess: voiceWithoutAccess,
    remove: removeZoneParticipants,
    removed: removedCount => logServerEvent(service, "voice.access.ended", { removedCount }),
    failed: error => logServerError(service, "voice.removal.failed", error),
  });
}
