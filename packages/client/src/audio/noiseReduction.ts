import type { LocalAudioTrack } from "livekit-client";
import { loadRnnoise, RnnoiseWorkletNode } from "@sapphi-red/web-noise-suppressor";
import rnnoiseWorkletUrl from "@sapphi-red/web-noise-suppressor/rnnoiseWorklet.js?url";
import rnnoiseWasmUrl from "@sapphi-red/web-noise-suppressor/rnnoise.wasm?url";
import rnnoiseSimdWasmUrl from "@sapphi-red/web-noise-suppressor/rnnoise_simd.wasm?url";
import { NoiseFilter, type NoiseReductionResult } from "./noiseFilter";
export type { NoiseReductionResult } from "./noiseFilter";

const noiseFilter = new NoiseFilter({
  createContext: sampleRate => new AudioContext({ sampleRate }),
  createFilter: async context => {
    const [wasmBinary] = await Promise.all([
      loadRnnoise({ url: rnnoiseWasmUrl, simdUrl: rnnoiseSimdWasmUrl }),
      context.audioWorklet.addModule(rnnoiseWorkletUrl),
    ]);
    return new RnnoiseWorkletNode(context, { wasmBinary, maxChannels: 1 });
  },
});

/** Apply local RNNoise to a microphone track without depending on LiveKit Cloud. */
export function setNoiseReduction(track: LocalAudioTrack, enabled: boolean): Promise<NoiseReductionResult> {
  return noiseFilter.set(track, enabled);
}
