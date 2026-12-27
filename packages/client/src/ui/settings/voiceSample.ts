import { NOISE_FILTER_SAMPLE_RATE_HZ, NoiseFilterProcessor } from "../../audio/noiseFilter";
import { VOICE_AUDIO_CAPTURE_OPTIONS } from "../media/voiceRoomSession";
import { sessionMediaAccess } from "../media/sessionMediaAccess";

const OPEN_TIMEOUT_MS = 10000;
const MONITOR_INITIAL_VOLUME = 0.5;
export type SampleState = "idle" | "opening" | "live" | "unsupported" | "failed" | "denied";
type Options = { mic: string; speaker: string; reduce: boolean };

/** Route local microphone audio only to the selected output while explicitly enabled. */
export function startVoiceSample({ mic, speaker, reduce }: Options, show: (state: SampleState) => void) {
  let closed = false, source: MediaStream | undefined;
  let context: AudioContext | undefined, processor: NoiseFilterProcessor | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined, player: HTMLAudioElement | undefined;
  let unsubscribe: () => void = () => {};
  const releaseInput = () => {
    clearTimeout(timer);
    source?.getTracks().forEach(track => track.stop());
    source = undefined;
    void processor?.destroy();
    processor = undefined;
    void context?.close().catch(() => {});
    context = undefined;
  };
  const finish = (state: SampleState = "idle") => {
    if (closed) return;
    closed = true;
    unsubscribe();
    releaseInput();
    player?.pause();
    if (player) player.srcObject = null;
    show(state);
  };
  const fail = (error?: unknown) => finish(error instanceof DOMException && error.name === "NotAllowedError" && !player ? "denied" : "failed");
  const capture = async () => {
    if (!sessionMediaAccess.available || !navigator.mediaDevices?.getUserMedia) return finish("unsupported");
    unsubscribe = sessionMediaAccess.subscribe(allowed => { if (!allowed) finish(); });
    show("opening");
    const input = await navigator.mediaDevices.getUserMedia({ audio: { ...VOICE_AUDIO_CAPTURE_OPTIONS, deviceId: mic && mic !== "default" ? { exact: mic } : undefined } });
    if (closed) { input.getTracks().forEach(track => track.stop()); return; }
    source = input;
    timer = setTimeout(fail, OPEN_TIMEOUT_MS);
    const [track] = input.getAudioTracks();
    track.onended = () => fail();
    let stream = input;
    if (reduce) {
      const { createNoiseNode } = await import("../../audio/noiseReduction");
      if (closed) return;
      const graph = context = new AudioContext({ sampleRate: NOISE_FILTER_SAMPLE_RATE_HZ });
      const filter = processor = new NoiseFilterProcessor(() => graph, createNoiseNode);
      await graph.resume();
      if (closed) return;
      try { await filter.init({ track }); }
      finally { if (closed) await filter.destroy(); }
      if (closed || !filter.processedTrack) return fail();
      stream = new MediaStream([filter.processedTrack]);
    }
    player = new Audio();
    player.volume = MONITOR_INITIAL_VOLUME;
    player.onerror = () => fail();
    player.onended = () => finish();
    if (speaker && speaker !== "default") {
      if (!("setSinkId" in player)) return fail();
      await player.setSinkId(speaker);
    }
    if (closed) return;
    player.srcObject = stream;
    await player.play();
    if (closed) return;
    clearTimeout(timer);
    show("live");
  };
  void capture().catch(fail);
  return () => finish();
}
