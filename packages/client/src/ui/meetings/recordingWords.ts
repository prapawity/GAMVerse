/** Whose voices are in a recording. Said before it starts, to the person who records and to everybody who is asked. */
export const recordingWords = {
  mine: "Your voice and everybody in the room will be recorded. Your own voice only while your microphone is on.",
  button: "Record your voice and everybody in the room, after all have agreed. 60 minutes or 256 MB at most.",
  asked: (name: string) => `The voices of ${name} and of everybody in this meeting, each while the microphone is on, and the screen or browser tab that ${name} chooses with its sound. Everyone in this meeting must agree before recording starts.`,
};
