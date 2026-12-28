import type { OfficeConnection } from "../../connection/officeConnection";
import type { MeetingRecordingMessage } from "@gammyverse/shared";
import { canStartRecording, MAX_LOCAL_RECORDING_BYTES, RecordingCaptureEpoch } from "./boundedRecordingBuffer";
import { recordingWords } from "./recordingWords";
import { LocalCapture, MAX_LOCAL_RECORDING_DURATION_MS, recordingFormat, type LocalCaptureEvents, type LocalCaptureResult } from "./localCapture";

export type RecordingRoom = Pick<OfficeConnection, "sessionId" | "send" | "onMessage">;
/** Where the person is. `room` stays set through a short loss of the office connection, `online` does not. */
export type RecordingContext = { room: RecordingRoom | null; online: boolean; zoneId: string | null; active: boolean; connected: boolean; officeName: string };
type RecordingState = "idle" | "awaiting-consent" | "consent-progress" | "recording" | "finalizing";
type ConsentRequest = { requestId: string; zoneId: string; requesterName: string };
export type RecordingSnapshot = {
  state: RecordingState; isRequester: boolean; pendingConsent: ConsentRequest | null; requesterName: string;
  consentCounts: { accepted: number; total: number } | null; error: string | null; notice: string | null;
};
type ServerMessage = { zoneId?: unknown; requestId?: unknown; status?: unknown; requesterSessionId?: unknown; requesterName?: unknown; participantCount?: unknown; acceptedCount?: unknown; declinedBy?: unknown; message?: unknown };
/** My own request, from asking for consent until the file is saved. */
type OwnRequest = { requestId: string; room: RecordingRoom; zoneId: string; stream: MediaStream; capture: LocalCapture | null; ended: boolean; officeName: string };
export type RecordingEnvironment = {
  canCapture(): boolean;
  chooseScreen(): Promise<MediaStream>;
  isTypeSupported(mimeType: string): boolean;
  capture(stream: MediaStream, mimeType: string, events: LocalCaptureEvents): LocalCapture;
  save(result: LocalCaptureResult, officeName: string): void;
};

const MAX_LOCAL_RECORDING_MB = MAX_LOCAL_RECORDING_BYTES / (1024 * 1024);
const MAX_LOCAL_RECORDING_DURATION_MINUTES = MAX_LOCAL_RECORDING_DURATION_MS / 60_000;
const CONTROL_EVENT = "meeting-recording-control";
const NOWHERE: RecordingContext = { room: null, online: false, zoneId: null, active: false, connected: false, officeName: "" };

function stopTracks(stream: MediaStream | null) {
  stream?.getTracks().forEach(track => track.stop());
}

/** A recording from the request for consent to the saved file, together with the office and the meeting it takes place in. */
export class MeetingRecordingSession {
  private context = NOWHERE;
  private own: OwnRequest | null = null;
  private endedRequestId: string | null = null;
  private readonly captureEpoch = new RecordingCaptureEpoch();
  /** The browser is asking which screen to record. */
  private permissionEpoch: number | null = null;
  private stopListening = () => {};
  private readonly listeners = new Set<() => void>();
  private current: RecordingSnapshot = { state: "idle", isRequester: false, pendingConsent: null, requesterName: "", consentCounts: null, error: null, notice: null };

  constructor(private readonly environment: RecordingEnvironment) {}

  get snapshot(): RecordingSnapshot { return this.current; }
  subscribe = (listener: () => void): (() => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };

  /** The person moved, or a connection was lost or came back. */
  update(context: RecordingContext): void {
    const previous = this.context;
    this.context = context;
    const { room, online, zoneId, active, connected } = context;
    if (previous.room !== room) {
      this.stopListening();
      this.stopListening = room ? this.listen(room) : () => {};
    }
    if (previous.room !== room || previous.zoneId !== zoneId) {
      // Error and notice stay: they say what became of the recording and disappear by themselves.
      this.set({ pendingConsent: null, consentCounts: null, requesterName: "" });
      this.endOwn(true);
    }
    if (previous.active && !active) {
      this.endOwn(true);
      this.set({ pendingConsent: null, consentCounts: null });
    }
    if (!online) this.own?.capture?.pause();
    // A reload, a lost connection or a return in the middle of a recording: ask, because messages may have been missed.
    const moved = previous.room !== room || previous.zoneId !== zoneId || previous.active !== active || previous.online !== online;
    if (moved && room && online && zoneId && active) room.send(CONTROL_EVENT, { action: "status", zoneId, requestId: this.own?.requestId ?? crypto.randomUUID() });
    if (!connected && (this.permissionEpoch !== null || this.own) && this.current.state !== "finalizing") {
      this.endOwn(true);
      this.set({ pendingConsent: null, error: "Recording ended because the meeting audio disconnected." });
    }
  }

  /** The office is closed: what was captured is still saved. */
  close(): void {
    this.endOwn(true);
    this.stopListening();
    this.stopListening = () => {};
    this.context = NOWHERE;
  }

  async request(): Promise<void> {
    const { room, zoneId, active, connected, officeName } = this.context;
    if (!room || !zoneId || !active || !connected || !canStartRecording(this.current.state === "idle", this.own !== null, this.permissionEpoch !== null)) return;
    this.clearMessages();
    if (!this.environment.canCapture()) { this.set({ error: "Local screen recording isn’t supported by this browser." }); return; }
    const epoch = this.captureEpoch.begin();
    this.permissionEpoch = epoch;
    let stream: MediaStream | null = null;
    let failure: string | null = null;
    try { stream = await this.environment.chooseScreen(); }
    catch (cause) {
      failure = cause instanceof DOMException && cause.name === "NotAllowedError" ? "Screen capture was cancelled." : "Couldn’t capture this screen. Try a browser tab and enable tab audio.";
    }
    const now = this.context;
    const stillHere = this.captureEpoch.isCurrent(epoch) && now.room === room && now.zoneId === zoneId && now.active && now.connected;
    if (this.permissionEpoch === epoch) this.permissionEpoch = null;
    if (!stillHere) { stopTracks(stream); return; }
    if (stream && (!stream.getAudioTracks().length || !stream.getVideoTracks().length)) failure = "Choose a screen or browser tab and enable its audio to record the meeting.";
    if (!stream || failure) { stopTracks(stream); this.set({ error: failure }); return; }
    const own: OwnRequest = { requestId: crypto.randomUUID(), room, zoneId, stream, capture: null, ended: false, officeName };
    this.own = own;
    this.set({ requesterName: "You", state: "awaiting-consent", notice: recordingWords.mine });
    this.send(own, "request");
    // The person ended sharing in the browser's own bar.
    stream.getVideoTracks()[0]!.onended = () => { if (this.own === own) this.endOwn(true); };
  }

  respond(accepted: boolean): void {
    const { pendingConsent } = this.current;
    if (!this.context.room || !pendingConsent) return;
    this.context.room.send(CONTROL_EVENT, { action: "consent", zoneId: pendingConsent.zoneId, requestId: pendingConsent.requestId, accepted });
    this.set({ pendingConsent: null });
  }
  stop(): void { this.endOwn(true); }
  clearMessages(): void { this.set({ error: null, notice: null }); }

  private set(change: Partial<RecordingSnapshot>): void {
    this.current = { ...this.current, ...change, isRequester: this.own !== null };
    this.listeners.forEach(listener => listener());
  }
  private send(own: OwnRequest, action: MeetingRecordingMessage["action"]): void {
    own.room.send(CONTROL_EVENT, { action, zoneId: own.zoneId, requestId: own.requestId });
  }

  /** Ends my request. A running recording is always saved; only a request that never started is dropped. */
  private endOwn(tellServer: boolean): void {
    this.captureEpoch.invalidate();
    this.permissionEpoch = null;
    const { own } = this;
    if (!own) { this.set({ state: "idle" }); return; }
    if (tellServer && !own.ended) this.send(own, "stop");
    own.ended = true;
    this.endedRequestId = own.requestId;
    if (own.capture) { this.set({ consentCounts: null, state: "finalizing" }); own.capture.end(); return; }
    this.own = null;
    stopTracks(own.stream);
    this.set({ consentCounts: null, state: "idle" });
  }

  private startRecorder(own: OwnRequest): void {
    const mimeType = recordingFormat(type => this.environment.isTypeSupported(type));
    try {
      if (!mimeType) throw new Error("No recording format.");
      own.capture = this.environment.capture(own.stream, mimeType, { ending: () => this.endOwn(true), finished: result => this.save(own, result) });
      this.send(own, "started");
      this.set({ state: "recording" });
    } catch {
      this.set({ error: mimeType ? "Recording couldn’t start. Try selecting a browser tab and including its audio." : "This browser doesn’t support a downloadable meeting recording format." });
      this.endOwn(true);
    }
  }

  private save(own: OwnRequest, result: LocalCaptureResult): void {
    if (this.own === own) { this.own = null; this.set({ state: "idle" }); }
    const { completion } = result;
    if (completion.kind === "failed") this.set({ error: `Recording could not be finalized within the ${MAX_LOCAL_RECORDING_MB} MB size limit. No file was downloaded.` });
    if (completion.kind !== "download") return;
    this.environment.save(result, own.officeName);
    this.set({ notice: completion.reason === "duration" ? `Recording reached the ${MAX_LOCAL_RECORDING_DURATION_MINUTES}-minute limit and was downloaded.`
      : completion.reason === "bytes" ? `Recording reached the ${MAX_LOCAL_RECORDING_MB} MB limit and was downloaded.` : "Recording downloaded to this device." });
  }

  private listen(room: RecordingRoom): () => void {
    const stops = [
      room.onMessage("meeting-recording-consent-request", (raw: unknown) => {
        const { zoneId, active } = this.context;
        if (!active || !zoneId || !raw || typeof raw !== "object") return;
        const data = raw as Partial<ConsentRequest>;
        if (data.zoneId === zoneId && typeof data.requestId === "string" && typeof data.requesterName === "string")
          this.set({ pendingConsent: { requestId: data.requestId, zoneId, requesterName: data.requesterName }, error: null });
      }),
      room.onMessage("meeting-recording-state", (raw: unknown) => {
        if (!raw || typeof raw !== "object") return;
        const data = raw as ServerMessage;
        if (this.context.zoneId && data.zoneId === this.context.zoneId && typeof data.requestId === "string") this.receive(data, room);
      }),
    ];
    return () => stops.forEach(stop => stop());
  }

  private receive(data: ServerMessage, room: RecordingRoom): void {
    const own = this.own?.requestId === data.requestId ? this.own : null;
    if (data.status === "error") {
      // A "stop" that arrives after a long loss of connection: the server has ended it already, and so have I.
      if (!own && data.requestId === this.endedRequestId) return;
      // Also the answer to a second "stop" for a recording that is being saved already.
      if (own && !own.capture) this.endOwn(false);
      if (!own?.capture) this.set({ error: typeof data.message === "string" ? data.message : "Recording request failed." });
    } else if (data.status === "none") {
      if (own) { this.endOwn(false); this.set({ error: "The recording ended while you were reconnecting." }); }
      else if (!this.own && this.permissionEpoch === null) this.set({ state: "idle", requesterName: "", pendingConsent: null });
    } else if (data.status === "awaiting-consent" && own) {
      if (typeof data.participantCount === "number") this.set({ consentCounts: { accepted: 1, total: data.participantCount } });
    } else if (data.status === "consent-progress" && own) {
      if (typeof data.acceptedCount === "number" && typeof data.participantCount === "number") this.set({ consentCounts: { accepted: data.acceptedCount, total: data.participantCount } });
      this.set({ state: "consent-progress" });
    } else if (data.status === "approved") {
      this.set({ pendingConsent: null });
      if (own && !own.capture) this.startRecorder(own);
    } else if (data.status === "recording") {
      own?.capture?.resume();
      this.set({ pendingConsent: null, requesterName: typeof data.requesterName === "string" ? data.requesterName : "A participant", state: "recording" });
    } else if (["declined", "expired", "cancelled", "stopped"].includes(String(data.status))) this.ended(data, own, room);
  }

  /** The server has ended the request, or a colleague has. */
  private ended(data: ServerMessage, own: OwnRequest | null, room: RecordingRoom): void {
    const message = data.status === "declined"
      ? `${typeof data.declinedBy === "string" ? data.declinedBy : "A participant"} declined the recording request.`
      : data.status === "expired" ? "The recording request expired."
        : data.status === "cancelled" ? (typeof data.message === "string" ? data.message : "Recording was cancelled.") : null;
    if (own) this.endOwn(false);
    else this.set({ state: "idle", consentCounts: null });
    this.set({ pendingConsent: null, ...(message ? { error: message } : {}), ...(data.status === "cancelled" ? { requesterName: "" } : {}) });
    if (data.status === "stopped" && !own && data.requesterSessionId !== room.sessionId) this.set({ notice: "The local recording ended." });
  }
}
