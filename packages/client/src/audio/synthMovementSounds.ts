// Footstep and engine loops synthesised in the browser (no recorded files). Pure sample generators, so they are
// testable without Web Audio; movementSounds.ts copies them into AudioBuffers and loops them.

/** One walking cycle: two soft heel-toe steps, looped. */
export const FOOTSTEP_LOOP_S = 1.0;
const STEP_DECAY_S = 0.045;
const STEP_TOE_DELAY_S = 0.035;
/** Engine hum: base frequency is a whole number of cycles per loop, so the loop has no click. */
export const ENGINE_LOOP_S = 1.0;
const ENGINE_BASE_HZ = 48;

/** Small deterministic noise source (xorshift), so the loop sounds the same on every load. */
function noise(seed: number) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) / 0xffffffff) * 2 - 1; };
}

/** Footsteps: low-passed noise bursts (a heel, then a quieter toe) at the start of each half of the loop. */
export function footstepSamples(sampleRate: number): Float32Array {
  const out = new Float32Array(Math.round(FOOTSTEP_LOOP_S * sampleRate));
  const rand = noise(7);
  let low = 0;
  for (let i = 0; i < out.length; i += 1) {
    const t = i / sampleRate;
    const local = t % (FOOTSTEP_LOOP_S / 2);
    const heel = Math.exp(-local / STEP_DECAY_S);
    const toe = local > STEP_TOE_DELAY_S ? 0.55 * Math.exp(-(local - STEP_TOE_DELAY_S) / STEP_DECAY_S) : 0;
    low += 0.18 * (rand() - low); // one-pole low-pass: a soft scuff, not a hiss
    out[i] = low * (heel + toe) * 2.2;
  }
  return out;
}

/** Engine: a sawtooth-like hum with a few harmonics, a slow wobble and a little rumble. */
export function engineSamples(sampleRate: number): Float32Array {
  const out = new Float32Array(Math.round(ENGINE_LOOP_S * sampleRate));
  const rand = noise(11);
  let rumble = 0;
  for (let i = 0; i < out.length; i += 1) {
    const t = i / sampleRate;
    const phase = 2 * Math.PI * ENGINE_BASE_HZ * t;
    const wobble = 1 + 0.15 * Math.sin(2 * Math.PI * 4 * t);
    rumble += 0.05 * (rand() - rumble);
    out[i] = (Math.sin(phase) * 0.6 + Math.sin(2 * phase) * 0.3 + Math.sin(3 * phase) * 0.15 + Math.sin(5 * phase) * 0.05) * wobble * 0.6 + rumble * 0.8;
  }
  return out;
}

export function samplesToBuffer(context: BaseAudioContext, samples: Float32Array): AudioBuffer {
  const buffer = context.createBuffer(1, samples.length, context.sampleRate);
  buffer.getChannelData(0).set(samples);
  return buffer;
}
