const MIN_PAUSE_MS = 180, LENGTH_S = 0.12;
const TONES: Readonly<Record<string, readonly [number, number]>> = { bow: [430, 180], blade: [650, 300], staff: [300, 110] };

/** The short sound of a toy. It never plays more often than one can tell apart. */
export class BlasterSound {
  private audio: AudioContext | null = null;
  private lastAtMs = 0;
  constructor(private readonly muted: () => boolean) {}

  /** Browsers allow sound only after a click or key. */
  readonly prime = (): void => {
    try {
      this.audio ??= new AudioContext();
      if (this.audio.state === "suspended") void this.audio.resume();
    } catch { /* Sound can be unavailable in a muted or restricted browser. */ }
  };

  play(kind = "blaster"): void {
    const now = performance.now();
    if (this.muted() || now - this.lastAtMs < MIN_PAUSE_MS) return;
    this.lastAtMs = now;
    this.prime();
    const audio = this.audio;
    if (!audio) return;
    try {
      const oscillator = audio.createOscillator(), gain = audio.createGain(), [from, to] = TONES[kind] ?? [760, 240], at = audio.currentTime;
      oscillator.type = "triangle";
      oscillator.frequency.setValueAtTime(from, at);
      oscillator.frequency.exponentialRampToValueAtTime(to, at + LENGTH_S - 0.01);
      gain.gain.setValueAtTime(kind === "blaster" ? 0.12 : 0.05, at);
      gain.gain.exponentialRampToValueAtTime(0.001, at + LENGTH_S);
      oscillator.connect(gain);
      gain.connect(audio.destination);
      oscillator.start();
      oscillator.stop(at + LENGTH_S + 0.01);
    } catch { /* As above. */ }
  }

  dispose(): void { if (this.audio) void this.audio.close(); this.audio = null; }
}
