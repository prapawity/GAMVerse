import type { AudioProcessorOptions, LocalAudioTrack, Track, TrackProcessor } from "livekit-client";
import { AudioClock } from "./audioClock";

/** RNNoise only works on 48 kHz frames. */
export const NOISE_FILTER_SAMPLE_RATE_HZ = 48_000;
/** A new graph that is slow as well means that this computer cannot keep up. Then the microphone goes on without the filter. */
export const MAX_REBUILDS_IN_A_ROW = 3;
/** After this time at full speed an earlier slow graph no longer counts. */
export const REBUILDS_FORGOTTEN_MS = 60_000;
const TOO_SLOW_LABEL = "This computer cannot run the noise filter at full speed.";
const BROWSER_FILTER_LABEL = "Browser noise suppression remains active.";

export type NoiseReductionResult = {
  supported: boolean | null;
  enabled: boolean;
  reason?: string;
};
export type NoiseFilterNode = AudioNode & { destroy(): void };
export interface NoiseFilterDependencies {
  createContext(sampleRateHz: number): AudioContext;
  createFilter(context: AudioContext): Promise<NoiseFilterNode>;
  /** The filter was taken out of a running microphone, because it cut holes into the voice. */
  gaveUp?(result: NoiseReductionResult): void;
}

/**
 * The filter graph runs on a context the app owns. LiveKit offers the context of the current Room, but closes it on
 * disconnect, and a microphone that is kept for the next Room would then send silence.
 */
export class NoiseFilterProcessor implements TrackProcessor<Track.Kind.Audio, AudioProcessorOptions> {
  readonly name = "gammyverse-rnnoise";
  processedTrack?: MediaStreamTrack;
  private context?: AudioContext;
  private input?: MediaStreamAudioSourceNode;
  private filter?: NoiseFilterNode;
  private output?: MediaStreamAudioDestinationNode;

  constructor(private readonly acquireContext: () => AudioContext, private readonly createFilter: NoiseFilterDependencies["createFilter"]) {}

  /** False once the graph was torn down, its context was closed (it then sends only silence) or its context is worn out (it then cuts holes). */
  usable(worn: WeakSet<AudioContext>): boolean {
    return this.live() && !worn.has(this.context!);
  }
  live(): boolean {
    return this.context !== undefined && this.context.state !== "closed" && this.processedTrack?.readyState === "live";
  }

  async init({ track }: Pick<AudioProcessorOptions, "track">) {
    const context = this.acquireContext();
    if (context.sampleRate !== NOISE_FILTER_SAMPLE_RATE_HZ) {
      throw new Error(`RNNoise requires a 48 kHz audio context (current: ${context.sampleRate} Hz).`);
    }
    const filter = await this.createFilter(context);
    this.context = context;
    this.input = context.createMediaStreamSource(new MediaStream([track]));
    this.filter = filter;
    this.output = context.createMediaStreamDestination();
    this.input.connect(this.filter);
    this.filter.connect(this.output);
    this.processedTrack = this.output.stream.getAudioTracks()[0];
    if (!this.processedTrack) throw new Error("RNNoise did not create an output track.");
  }

  async restart(options: AudioProcessorOptions) {
    await this.destroy();
    await this.init(options);
  }

  async destroy() {
    this.input?.disconnect();
    this.filter?.disconnect();
    this.filter?.destroy();
    this.output?.stream.getTracks().forEach((track) => track.stop());
    this.context = undefined;
    this.input = undefined;
    this.filter = undefined;
    this.output = undefined;
    this.processedTrack = undefined;
  }
}

/** Applies the local noise filter to microphone tracks and keeps it alive while tracks move between voice rooms. */
export class NoiseFilter {
  private context: AudioContext | null = null;
  private clock = new AudioClock();
  /** Contexts that deliver only a part of the sound. Suspending and resuming does not repair them, only a new one does. */
  private readonly worn = new WeakSet<AudioContext>();
  private rebuilds = 0;
  private rebuiltAtMs = 0;
  private readonly processors = new Map<LocalAudioTrack, NoiseFilterProcessor>();
  private readonly desiredState = new WeakMap<LocalAudioTrack, boolean>();
  private readonly trackQueues = new WeakMap<LocalAudioTrack, Promise<NoiseReductionResult>>();

  constructor(private readonly dependencies: NoiseFilterDependencies) {}

  set(track: LocalAudioTrack, enabled: boolean): Promise<NoiseReductionResult> {
    this.desiredState.set(track, enabled);
    const previous = this.trackQueues.get(track) ?? Promise.resolve();
    const next = previous.catch(() => undefined).then(() => this.apply(track));
    this.trackQueues.set(track, next);
    return next;
  }

  /** Called about once a second. Builds a graph anew that has become slow, for example after the browser froze the page. */
  async check(nowMs: number): Promise<void> {
    this.dropEnded();
    if (!this.context || !this.processors.size || this.context.state !== "running") { this.clock.forget(); return; }
    this.clock.read(this.context.currentTime, nowMs);
    if (!this.clock.slow) {
      if (nowMs - this.rebuiltAtMs >= REBUILDS_FORGOTTEN_MS) this.rebuilds = 0;
      return;
    }
    if (this.rebuilds >= MAX_REBUILDS_IN_A_ROW) { await this.giveUp(); return; }
    this.rebuilds++;
    this.rebuiltAtMs = nowMs;
    await this.renew();
  }

  /** Every running microphone gets a new graph on a new context. */
  async renew(): Promise<void> {
    const { context } = this;
    if (!context) return;
    this.dropEnded();
    this.worn.add(context);
    this.context = null;
    this.clock = new AudioClock();
    const renewed = await Promise.all([...this.processors.keys()].filter(track => this.desiredState.get(track)).map(track => this.set(track, true)));
    const failed = renewed.find(({ supported }) => supported === false);
    if (failed) this.dependencies.gaveUp?.(failed);
    if (context.state !== "closed") await context.close().catch(() => undefined);
  }

  private async giveUp(): Promise<void> {
    this.clock.forget();
    this.rebuilds = 0;
    await Promise.all([...this.processors.keys()].map(track => this.set(track, false)));
    this.dependencies.gaveUp?.({ supported: false, enabled: false, reason: `${TOO_SLOW_LABEL} ${BROWSER_FILTER_LABEL}` });
  }

  private dropEnded(): void {
    for (const [track, processor] of this.processors) if (!processor.live()) this.processors.delete(track);
  }

  private async apply(track: LocalAudioTrack): Promise<NoiseReductionResult> {
    const existing = this.processors.get(track);
    if (!this.desiredState.get(track)) {
      if (existing) {
        await track.stopProcessor();
        this.processors.delete(track);
      }
      return { supported: existing ? true : null, enabled: false };
    }
    if (existing?.usable(this.worn)) return { supported: true, enabled: true };
    this.processors.delete(track);

    const processor = new NoiseFilterProcessor(() => this.acquireContext(), this.dependencies.createFilter);
    try {
      await track.setProcessor(processor);
      this.processors.set(track, processor);
      return { supported: true, enabled: true };
    } catch (cause) {
      await processor.destroy().catch(() => undefined);
      const reason = cause instanceof Error ? cause.message : String(cause);
      return { supported: false, enabled: false, reason: `${reason} ${BROWSER_FILTER_LABEL}` };
    }
  }

  private acquireContext(): AudioContext {
    if (!this.context || this.context.state === "closed") {
      const context = this.dependencies.createContext(NOISE_FILTER_SAMPLE_RATE_HZ);
      // Browsers suspend a context on their own, for example after sleep; a suspended filter sends silence.
      context.addEventListener("statechange", () => this.wake(context));
      this.context = context;
    }
    this.wake(this.context);
    return this.context;
  }

  private wake(context: AudioContext): void {
    if (context.state !== "running" && context.state !== "closed") void context.resume().catch(() => undefined);
  }
}
