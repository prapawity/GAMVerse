/** How often the recording looks which voices are on: a microphone can be switched on, off or changed while recording. */
const VOICES_CHECK_MS = 250;
const MICROPHONE_SOURCE = "microphone";

type Track = Pick<MediaStreamTrack, "readyState" | "id">;
type Publication = { source: unknown; isMuted: boolean; track?: { mediaStreamTrack: Track } | null };
type Participant = { audioTrackPublications?: ReadonlyMap<string, Publication> };
export type VoiceCircle = { localParticipant: Participant; remoteParticipants?: ReadonlyMap<string, Participant> } | null;

const voicesOf = (participant: Participant) => [...participant.audioTrackPublications?.values() ?? []]
  .flatMap((item) => (String(item.source) === MICROPHONE_SOURCE && !item.isMuted && item.track?.mediaStreamTrack.readyState === "live" ? [item.track.mediaStreamTrack] : []));

/** The voices that belong into the recording right now: my own while my microphone is on, and those of the others unless the shared tab plays them already. */
export function recordedVoices(circle: VoiceCircle, withOthers: boolean): Track[] {
  if (!circle) return [];
  return [...voicesOf(circle.localParticipant), ...(withOthers ? [...circle.remoteParticipants?.values() ?? []].flatMap(voicesOf) : [])];
}

type SoundNode = { connect(target: unknown): unknown; disconnect(): void };
export interface SoundMixer {
  createMediaStreamDestination(): { stream: Pick<MediaStream, "getAudioTracks"> };
  createMediaStreamSource(stream: MediaStream): SoundNode;
  resume(): Promise<void>;
  close(): Promise<void>;
}
type Dependencies = { mixer(): SoundMixer; streamOf(tracks: readonly unknown[]): MediaStream; every(callback: () => void, ms: number): () => void };
const browser: Dependencies = {
  mixer: () => new AudioContext(),
  streamOf: (tracks) => new MediaStream(tracks as MediaStreamTrack[]),
  every: (callback, ms) => { const timer = window.setInterval(callback, ms); return () => window.clearInterval(timer); },
};

/** What a recording hears: the sound of the shared screen joined with the voices. Closing it never stops a microphone. */
export class RecordedSound {
  /** The shared picture with the joined sound; this is what gets recorded. */
  readonly stream: MediaStream;
  private readonly mixer: SoundMixer;
  private readonly target: ReturnType<SoundMixer["createMediaStreamDestination"]>;
  private readonly playing = new Map<Track, SoundNode>();
  private readonly stopChecking: () => void;

  constructor(private readonly shared: MediaStream, private readonly voices: () => readonly Track[], private readonly dependencies: Dependencies = browser) {
    this.mixer = dependencies.mixer();
    this.target = this.mixer.createMediaStreamDestination();
    this.mixer.createMediaStreamSource(dependencies.streamOf(shared.getAudioTracks())).connect(this.target);
    this.stream = dependencies.streamOf([...shared.getVideoTracks(), ...this.target.stream.getAudioTracks()]);
    void this.mixer.resume().catch(() => undefined);
    this.follow();
    this.stopChecking = dependencies.every(() => this.follow(), VOICES_CHECK_MS);
  }

  private follow() {
    const wanted = new Set(this.voices());
    for (const [track, node] of this.playing) if (!wanted.has(track)) { node.disconnect(); this.playing.delete(track); }
    for (const track of wanted) {
      if (this.playing.has(track)) continue;
      const node = this.mixer.createMediaStreamSource(this.dependencies.streamOf([track]));
      node.connect(this.target);
      this.playing.set(track, node);
    }
  }

  close() {
    this.stopChecking();
    for (const node of this.playing.values()) node.disconnect();
    this.playing.clear();
    for (const track of this.shared.getTracks()) track.stop();
    void this.mixer.close().catch(() => undefined);
  }
}
