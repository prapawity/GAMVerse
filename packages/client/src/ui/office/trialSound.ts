/** Two short notes (Hz) and how long each lasts (s). */
const NOTES_HZ = [523, 784], NOTE_S = 0.22, LOUDNESS = 0.2;

/** Plays a short sound through the chosen speaker, so that somebody hears that it is the right one. */
export async function playTrialSound(speaker: string): Promise<void> {
  const context = new AudioContext(), out = context.createMediaStreamDestination(), player = new Audio();
  try {
    player.srcObject = out.stream;
    if (speaker && speaker !== "default" && "setSinkId" in player) await player.setSinkId(speaker);
    await context.resume();
    await player.play();
    NOTES_HZ.forEach((hz, at) => {
      const note = context.createOscillator(), volume = context.createGain(), from = context.currentTime + at * NOTE_S;
      note.frequency.value = hz;
      volume.gain.setValueAtTime(LOUDNESS, from);
      volume.gain.exponentialRampToValueAtTime(0.001, from + NOTE_S);
      note.connect(volume).connect(out);
      note.start(from);
      note.stop(from + NOTE_S);
    });
    await new Promise((done) => { setTimeout(done, (NOTES_HZ.length + 1) * NOTE_S * 1000); });
  } finally { player.srcObject = null; await context.close(); }
}
