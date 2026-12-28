import { shouldClearHandRaise } from "@gammyverse/shared";

interface DepartingPerson { presence: string; handRaised: boolean }
interface DeparturePorts {
  removeConversation(sessionId: string): void;
  removePrivateSession(sessionId: string, departed: boolean): void;
  mediaZoneId(sessionId: string): string | undefined;
  stopFollowing(sessionId: string): void;
}

/** Presence changes before membership is projected, so the others receive the ordinary room exit cue. */
export function prepareOfficeDeparture(sessionId: string, player: DepartingPerson | undefined, ports: DeparturePorts) {
  ports.removeConversation(sessionId);
  ports.removePrivateSession(sessionId, true);
  if (player) {
    player.presence = "away";
    if (shouldClearHandRaise(ports.mediaZoneId(sessionId) ?? "", "", false)) player.handRaised = false;
  }
  ports.stopFollowing(sessionId);
}
