import type { LocalAudioTrack } from "livekit-client";

/** At 48 kHz this many samples are 340 ms, so no sound is missed between two looks (MICROPHONE_LOOK_MS). */
const LEVEL_SAMPLE_COUNT = 16_384;

export interface MicrophoneLevel {
  /** The loudest sample just now, 0 to 1. null: the browser is not measuring at the moment. */
  peak(): number | null;
  close(): void;
}

/** The microphone itself, in front of the noise filter: `mediaStreamTrack` would be what the filter made of it. */
export function capturedTrack(track: Pick<LocalAudioTrack, "mediaStream" | "mediaStreamTrack">): MediaStreamTrack {
  return track.mediaStream?.getAudioTracks()[0] ?? track.mediaStreamTrack;
}

export function openMicrophoneLevel(track: MediaStreamTrack): MicrophoneLevel | null {
  if (typeof AudioContext === "undefined") return null;
  let context: AudioContext | null = null;
  try {
    context = new AudioContext();
    const running = context, source = running.createMediaStreamSource(new MediaStream([track])), analyser = running.createAnalyser();
    analyser.fftSize = LEVEL_SAMPLE_COUNT;
    source.connect(analyser);
    const samples = new Float32Array(LEVEL_SAMPLE_COUNT), openedAtS = running.currentTime;
    void running.resume().catch(() => undefined);
    return {
      peak() {
        // Before the buffer is full it still holds the zeros it began with.
        if (running.state !== "running" || running.currentTime - openedAtS < LEVEL_SAMPLE_COUNT / running.sampleRate) return null;
        analyser.getFloatTimeDomainData(samples);
        return samples.reduce((loudest, sample) => Math.max(loudest, Math.abs(sample)), 0);
      },
      close() { source.disconnect(); void running.close().catch(() => undefined); },
    };
  } catch (cause) {
    console.warn("Could not measure the microphone.", cause);
    void context?.close().catch(() => undefined);
    return null;
  }
}
