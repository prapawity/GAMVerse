import { BoundedRecordingBuffer, recordingCompletion, type RecordingCompletion, type RecordingLimitReason } from "./boundedRecordingBuffer";

export const MAX_LOCAL_RECORDING_DURATION_MS = 60 * 60 * 1000;
const RECORDING_SLICE_MS = 1_000;
const RECORDING_FORMATS = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm", "video/mp4"];

type Stream = Pick<MediaStream, "getTracks">;
type Recorder = Pick<MediaRecorder, "state" | "start" | "stop" | "pause" | "resume"> & {
  ondataavailable: ((event: BlobEvent) => void) | null; onstop: ((event: Event) => void) | null; onerror: ((event: Event) => void) | null;
};
export type LocalCaptureResult = { completion: RecordingCompletion; blob: Blob; mimeType: string };
export type LocalCaptureEvents = {
  /** The capture reached its size or time limit, or the browser gave up; it is being saved. */
  ending(): void;
  finished(result: LocalCaptureResult): void;
};
type Dependencies = { createRecorder(stream: Stream, mimeType: string): Recorder; schedule(callback: () => void, delayMs: number): () => void };
const browserDependencies: Dependencies = {
  createRecorder: (stream, mimeType) => new MediaRecorder(stream as MediaStream, { mimeType }) as unknown as Recorder,
  schedule: (callback, delayMs) => { const timer = window.setTimeout(callback, delayMs); return () => window.clearTimeout(timer); },
};

export function recordingFormat(isSupported: (type: string) => boolean): string | undefined { return RECORDING_FORMATS.find(isSupported); }

/** One running recording. However it ends, what was captured with everybody's consent is handed over, never dropped. */
export class LocalCapture {
  private readonly buffer = new BoundedRecordingBuffer();
  private readonly recorder: Recorder;
  private readonly cancelLimit: () => void;
  private chunkRejected = false;
  private limit: RecordingLimitReason = null;
  private ended = false;

  constructor(private readonly stream: Stream, private readonly mimeType: string, private readonly events: LocalCaptureEvents, dependencies: Dependencies = browserDependencies) {
    this.recorder = dependencies.createRecorder(stream, mimeType);
    this.recorder.ondataavailable = event => {
      if (!event.data.size) return;
      const result = this.buffer.append(event.data);
      if (!result.accepted) this.chunkRejected = true;
      if (!result.accepted || result.shouldStop) this.reachLimit("bytes");
    };
    this.recorder.onstop = () => this.finish();
    this.recorder.onerror = () => { this.events.ending(); this.end(); };
    this.recorder.start(RECORDING_SLICE_MS);
    this.cancelLimit = dependencies.schedule(() => this.reachLimit("duration"), MAX_LOCAL_RECORDING_DURATION_MS);
  }

  /** Nothing is captured while the office cannot say who is in the room: a newcomer may not have agreed. */
  pause(): void {
    if (this.recorder.state === "recording") this.recorder.pause();
  }

  resume(): void {
    if (this.recorder.state === "paused") this.recorder.resume();
  }

  /** The browser still delivers the last slice after this; `finished` follows. */
  end(): void {
    if (this.recorder.state !== "inactive") this.recorder.stop();
  }

  private reachLimit(reason: Exclude<RecordingLimitReason, null>): void {
    if (this.limit || this.ended) return;
    this.limit = reason;
    this.events.ending();
    this.end();
  }

  private finish(): void {
    if (this.ended) return;
    this.ended = true;
    this.cancelLimit();
    const blob = this.buffer.toBlob(this.mimeType);
    this.buffer.clear();
    this.stream.getTracks().forEach(track => track.stop());
    this.events.finished({ completion: recordingCompletion(this.chunkRejected, blob.size, this.limit), blob, mimeType: this.mimeType });
  }
}

export function recordingFileName(officeName: string, mimeType: string, now = new Date()): string {
  const slug = officeName.trim().replace(/[^a-z0-9-_]+/gi, "-").replace(/^-|-$/g, "") || "meeting";
  return `gamverse-meeting-${slug}-${now.toISOString().replace(/[:.]/g, "-")}.${mimeType.includes("mp4") ? "mp4" : "webm"}`;
}
