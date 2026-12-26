const MAX_PARTICIPANT_AUDIO_LEVEL_RATIO = 1.5;
export const participantAudioLevel = (requested: number) => Math.max(0, Math.min(MAX_PARTICIPANT_AUDIO_LEVEL_RATIO, requested));
/** Mutate the live map before publishing its snapshot and refreshing the existing speaker output. */
export function createParticipantAudioLevelControl(levels: { current: Map<string, number> }, show: (levels: Map<string, number>) => void,
  save: (levels: Map<string, number>) => void, refresh: () => void) {
  return (username: string, requestedLevel: number) => {
    const key = username.toLocaleLowerCase(), next = participantAudioLevel(requestedLevel);
    levels.current.set(key, next);
    show(new Map(levels.current));
    save(levels.current);
    refresh();
  };
}
