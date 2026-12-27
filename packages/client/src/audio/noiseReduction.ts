import type { LocalAudioTrack } from "livekit-client";
import { loadRnnoise, RnnoiseWorkletNode } from "@sapphi-red/web-noise-suppressor";
import rnnoiseWorkletUrl from "@sapphi-red/web-noise-suppressor/rnnoiseWorklet.js?url";
import rnnoiseWasmUrl from "@sapphi-red/web-noise-suppressor/rnnoise.wasm?url";
import rnnoiseSimdWasmUrl from "@sapphi-red/web-noise-suppressor/rnnoise_simd.wasm?url";
import { CLOCK_WINDOW_MS } from "./audioClock";
import { NoiseFilter, type NoiseReductionResult } from "./noiseFilter";
export type { NoiseReductionResult } from "./noiseFilter";

type Lost = (result: NoiseReductionResult) => void;
const lostListeners = new Set<Lost>();
/** Tells when the filter had to be taken out of a running microphone. */
export function onNoiseFilterLost(listener: Lost): () => void {
  lostListeners.add(listener);
  return () => { lostListeners.delete(listener); };
}

export async function createNoiseNode(context: AudioContext) {
  const [wasmBinary] = await Promise.all([
    loadRnnoise({ url: rnnoiseWasmUrl, simdUrl: rnnoiseSimdWasmUrl }),
    context.audioWorklet.addModule(rnnoiseWorkletUrl),
  ]);
  return new RnnoiseWorkletNode(context, { wasmBinary, maxChannels: 1 });
}

const noiseFilter = new NoiseFilter({
  createContext: sampleRate => new AudioContext({ sampleRate }),
  createFilter: createNoiseNode,
  gaveUp: result => lostListeners.forEach(listener => listener(result)),
});

let watching = false;
function watchFilter(): void {
  if (watching) return;
  watching = true;
  window.setInterval(() => void noiseFilter.check(performance.now()), CLOCK_WINDOW_MS);
  // Chrome runs the old graph at half speed after it has frozen the page.
  document.addEventListener("resume", () => void noiseFilter.renew());
}

/** Apply local RNNoise to a microphone track without depending on LiveKit Cloud. */
export function setNoiseReduction(track: LocalAudioTrack, enabled: boolean): Promise<NoiseReductionResult> {
  watchFilter();
  return noiseFilter.set(track, enabled);
}
