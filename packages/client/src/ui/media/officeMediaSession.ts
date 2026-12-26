import { sessionMediaAccess } from "./sessionMediaAccess";
import { VoiceRoomSession } from "./voiceRoomSession";
import type { VoiceRoom, VoiceSessionDependencies, VoiceSessionListener } from "./voiceRoomTypes";

export function createOfficeMediaSession<R extends VoiceRoom>(
  dependencies: VoiceSessionDependencies<R>,
  listener: VoiceSessionListener<R>,
): VoiceRoomSession<R> {
  return new VoiceRoomSession({ ...dependencies, sessionAccess: dependencies.sessionAccess ?? sessionMediaAccess }, listener);
}
