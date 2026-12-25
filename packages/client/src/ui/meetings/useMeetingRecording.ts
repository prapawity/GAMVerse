import { useCallback, useEffect, useRef, useState } from "react";
import type { Room } from "@colyseus/sdk";
import type { MeetingRecordingMessage, OfficeState } from "@gammyverse/shared";
import { canStartRecording, MAX_LOCAL_RECORDING_BYTES, RecordingCaptureEpoch } from "./boundedRecordingBuffer";
import { recordingWords } from "./recordingWords";
import { RecordedSound, recordedVoices, type VoiceCircle } from "./recordedSound";
import { shareForRecording, playsOwnTab } from "./sharedSurface";
import { LocalCapture, MAX_LOCAL_RECORDING_DURATION_MS, recordingFileName, recordingFormat, type LocalCaptureResult } from "./localCapture";

type OfficeRoom = Pick<Room<OfficeState>, "sessionId" | "send" | "onMessage"> | null;
type RecordingState = "idle" | "awaiting-consent" | "consent-progress" | "recording" | "finalizing";
type ConsentRequest = { requestId: string; zoneId: string; requesterName: string };
type ServerMessage = { zoneId?: unknown; requestId?: unknown; status?: unknown; requesterSessionId?: unknown; requesterName?: unknown; participantCount?: unknown; acceptedCount?: unknown; declinedBy?: unknown; message?: unknown };
/** My own request, from asking for consent until the file is saved. */
type OwnRequest = { requestId: string; room: NonNullable<OfficeRoom>; zoneId: string; stream: MediaStream; capture: LocalCapture | null; sound: RecordedSound | null; ended: boolean; officeName: string };
const MAX_LOCAL_RECORDING_MB = MAX_LOCAL_RECORDING_BYTES / (1024 * 1024);
const MAX_LOCAL_RECORDING_DURATION_MINUTES = MAX_LOCAL_RECORDING_DURATION_MS / 60_000;
const MESSAGE_DURATION_MS = 8_000;
const DOWNLOAD_URL_LIFETIME_MS = 60_000;
const CONTROL_EVENT = "meeting-recording-control";

function stopTracks(stream: MediaStream | null) {
  stream?.getTracks().forEach(track => track.stop());
}
function download({ blob, mimeType }: LocalCaptureResult, officeName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = recordingFileName(officeName, mimeType);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), DOWNLOAD_URL_LIFETIME_MS);
}

/** `room` stays set through a short loss of the office connection, `online` does not. */
export function useMeetingRecording({ room, online, zoneId, active, connected, officeName, voiceCircle }: { room: OfficeRoom; online: boolean; zoneId: string | null; active: boolean; connected: boolean; officeName: string; /** The voices of this meeting, as they are at the moment of asking. */ voiceCircle(): VoiceCircle }) {
  const [state, setState] = useState<RecordingState>("idle");
  const [pendingConsent, setPendingConsent] = useState<ConsentRequest | null>(null);
  const [requesterName, setRequesterName] = useState("");
  const [consentCounts, setConsentCounts] = useState<{ accepted: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const ownRef = useRef<OwnRequest | null>(null);
  const endedRequestIdRef = useRef<string | null>(null);
  const captureEpochRef = useRef(new RecordingCaptureEpoch());
  const permissionRequestEpochRef = useRef<number | null>(null);
  const recordingScopeRef = useRef({ room, zoneId });
  const latestRecordingContextRef = useRef({ room, zoneId, active, connected });
  latestRecordingContextRef.current = { room, zoneId, active, connected };
  const voiceCircleRef = useRef(voiceCircle);
  voiceCircleRef.current = voiceCircle;
  const officeNameRef = useRef(officeName);
  officeNameRef.current = officeName;

  const send = (own: OwnRequest, action: MeetingRecordingMessage["action"]) => own.room.send(CONTROL_EVENT, { action, zoneId: own.zoneId, requestId: own.requestId });
  /** Ends my request. A running recording is always saved; only a request that never started is dropped. */
  const endOwn = useCallback((tellServer: boolean) => {
    captureEpochRef.current.invalidate();
    permissionRequestEpochRef.current = null;
    const own = ownRef.current;
    if (!own) { setState("idle"); return; }
    if (tellServer && !own.ended) send(own, "stop");
    own.ended = true;
    endedRequestIdRef.current = own.requestId;
    setConsentCounts(null);
    if (own.capture) { setState("finalizing"); own.capture.end(); return; }
    ownRef.current = null;
    own.sound?.close();
    stopTracks(own.stream);
    setState("idle");
  }, []);

  useEffect(() => {
    const previous = recordingScopeRef.current;
    recordingScopeRef.current = { room, zoneId };
    if (previous.room !== room || previous.zoneId !== zoneId) {
      // Error and notice stay: they say what became of the recording and disappear by themselves.
      setPendingConsent(null); setConsentCounts(null); setRequesterName("");
      endOwn(true);
    }
    if (!online) ownRef.current?.capture?.pause();
    // A reload, a lost connection or a return in the middle of a recording: ask, because messages may have been missed.
    if (room && online && zoneId && active) room.send(CONTROL_EVENT, { action: "status", zoneId, requestId: ownRef.current?.requestId ?? crypto.randomUUID() });
  }, [active, endOwn, online, room, zoneId]);

  useEffect(() => () => endOwn(true), [endOwn]);

  const saveCapture = useCallback((own: OwnRequest, result: LocalCaptureResult) => {
    if (ownRef.current === own) { ownRef.current = null; setState("idle"); }
    const { completion } = result;
    if (completion.kind === "failed") setError(`Recording could not be finalized within the ${MAX_LOCAL_RECORDING_MB} MB size limit. No file was downloaded.`);
    if (completion.kind !== "download") return;
    download(result, own.officeName);
    setNotice(completion.reason === "duration" ? `Recording reached the ${MAX_LOCAL_RECORDING_DURATION_MINUTES}-minute limit and was downloaded.`
      : completion.reason === "bytes" ? `Recording reached the ${MAX_LOCAL_RECORDING_MB} MB limit and was downloaded.` : "Recording downloaded to this device.");
  }, []);

  const startRecorder = useCallback((own: OwnRequest) => {
    const mimeType = window.MediaRecorder ? recordingFormat(type => MediaRecorder.isTypeSupported(type)) : undefined;
    try {
      if (!mimeType) throw new Error("This browser doesn’t support a downloadable meeting recording format.");
      const withOthers = !playsOwnTab(own.stream);
      own.sound = new RecordedSound(own.stream, () => recordedVoices(voiceCircleRef.current(), withOthers));
      own.capture = new LocalCapture(own.sound.stream, mimeType, {
        ending: () => endOwn(true),
        finished: result => { own.sound?.close(); saveCapture(own, result); },
      });
      send(own, "started");
      setState("recording");
    } catch {
      setError(mimeType ? "Recording couldn’t start. Try selecting a browser tab and including its audio." : "This browser doesn’t support a downloadable meeting recording format.");
      endOwn(true);
    }
  }, [endOwn, saveCapture]);

  const requestRecording = useCallback(async () => {
    if (!room || !zoneId || !active || !connected ||
      !canStartRecording(state === "idle", ownRef.current !== null, permissionRequestEpochRef.current !== null)) return;
    setError(null); setNotice(null);
    if (!navigator.mediaDevices?.getDisplayMedia || !window.MediaRecorder) {
      setError("Local screen recording isn’t supported by this browser.");
      return;
    }
    const permissionEpoch = captureEpochRef.current.begin();
    permissionRequestEpochRef.current = permissionEpoch;
    const isCurrent = () => {
      const latest = latestRecordingContextRef.current;
      return captureEpochRef.current.isCurrent(permissionEpoch) && latest.room === room && latest.zoneId === zoneId && latest.active && latest.connected;
    };
    let stream: MediaStream | null = null;
    let failure: string | null = null;
    try { stream = await shareForRecording(); }
    catch (cause) {
      failure = cause instanceof DOMException && cause.name === "NotAllowedError" ? "Screen capture was cancelled." : "Couldn’t capture this screen. Try a browser tab and enable tab audio.";
    }
    const current = isCurrent();
    if (permissionRequestEpochRef.current === permissionEpoch) permissionRequestEpochRef.current = null;
    if (!current) { stopTracks(stream); return; }
    if (stream && (!stream.getAudioTracks().length || !stream.getVideoTracks().length)) failure = "Choose a screen or browser tab and enable its audio to record the meeting.";
    if (!stream || failure) { stopTracks(stream); setError(failure); return; }
    const own: OwnRequest = { requestId: crypto.randomUUID(), room, zoneId, stream, capture: null, sound: null, ended: false, officeName: officeNameRef.current };
    ownRef.current = own;
    setRequesterName("You");
    setState("awaiting-consent");
    setNotice(recordingWords.mine);
    send(own, "request");
    // The person ended sharing in the browser's own bar.
    stream.getVideoTracks()[0]!.onended = () => { if (ownRef.current === own) endOwn(true); };
  }, [active, connected, endOwn, room, state, zoneId]);

  const respondToConsent = useCallback((accepted: boolean) => {
    if (!room || !pendingConsent) return;
    room.send(CONTROL_EVENT, { action: "consent", zoneId: pendingConsent.zoneId, requestId: pendingConsent.requestId, accepted });
    setPendingConsent(null);
  }, [pendingConsent, room]);

  useEffect(() => {
    if (!room || !zoneId) return;
    const removeConsent = room.onMessage("meeting-recording-consent-request", (raw: unknown) => {
      if (!active || !raw || typeof raw !== "object") return;
      const data = raw as Partial<ConsentRequest>;
      if (data.zoneId === zoneId && typeof data.requestId === "string" && typeof data.requesterName === "string") {
        setPendingConsent({ requestId: data.requestId, zoneId, requesterName: data.requesterName });
        setError(null);
      }
    });
    const removeState = room.onMessage("meeting-recording-state", (raw: unknown) => {
      if (!raw || typeof raw !== "object") return;
      const data = raw as ServerMessage;
      if (data.zoneId !== zoneId || typeof data.requestId !== "string") return;
      const own = ownRef.current?.requestId === data.requestId ? ownRef.current : null;
      if (data.status === "error") {
        // A "stop" that arrives after a long loss of connection: the server has ended it already, and so have I.
        if (!own && data.requestId === endedRequestIdRef.current) return;
        // Also the answer to a second "stop" for a recording that is being saved already.
        if (own && !own.capture) endOwn(false);
        if (!own?.capture) setError(typeof data.message === "string" ? data.message : "Recording request failed.");
      } else if (data.status === "none") {
        if (own) { endOwn(false); setError("The recording ended while you were reconnecting."); }
        else if (!ownRef.current && permissionRequestEpochRef.current === null) { setState("idle"); setRequesterName(""); setPendingConsent(null); }
      } else if (data.status === "awaiting-consent" && own) {
        if (typeof data.participantCount === "number") setConsentCounts({ accepted: 1, total: data.participantCount });
      } else if (data.status === "consent-progress" && own) {
        if (typeof data.acceptedCount === "number" && typeof data.participantCount === "number") setConsentCounts({ accepted: data.acceptedCount, total: data.participantCount });
        setState("consent-progress");
      } else if (data.status === "approved") {
        setPendingConsent(null);
        if (own && !own.capture) startRecorder(own);
      } else if (data.status === "recording") {
        own?.capture?.resume();
        setPendingConsent(null);
        setRequesterName(typeof data.requesterName === "string" ? data.requesterName : "A participant");
        setState("recording");
      } else if (["declined", "expired", "cancelled", "stopped"].includes(String(data.status))) {
        const message = data.status === "declined"
          ? `${typeof data.declinedBy === "string" ? data.declinedBy : "A participant"} declined the recording request.`
          : data.status === "expired" ? "The recording request expired."
            : data.status === "cancelled" ? (typeof data.message === "string" ? data.message : "Recording was cancelled.") : null;
        if (own) endOwn(false);
        else { setState("idle"); setConsentCounts(null); }
        if (message) setError(message);
        setPendingConsent(null);
        if (data.status === "cancelled") setRequesterName("");
        if (data.status === "stopped" && !own && data.requesterSessionId !== room.sessionId) setNotice("The local recording ended.");
      }
    });
    return () => { removeConsent(); removeState(); };
  }, [active, endOwn, room, startRecorder, zoneId]);

  useEffect(() => {
    if (active) return;
    endOwn(true);
    setPendingConsent(null); setConsentCounts(null);
  }, [active, endOwn]);

  useEffect(() => {
    if (connected || (permissionRequestEpochRef.current === null && !ownRef.current) || state === "finalizing") return;
    endOwn(true);
    setPendingConsent(null);
    setError("Recording ended because the meeting audio disconnected.");
  }, [connected, endOwn, state]);

  useEffect(() => {
    if (!error && !notice) return;
    const timer = window.setTimeout(() => { setError(null); setNotice(null); }, MESSAGE_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [error, notice]);

  const stopRecording = useCallback(() => endOwn(true), [endOwn]);
  return { state, isRequester: ownRef.current !== null, connected, pendingConsent, requesterName, consentCounts, error, notice, requestRecording, respondToConsent, stopRecording, cancelRequest: stopRecording };
}
