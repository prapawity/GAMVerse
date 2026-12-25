import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { LocalCapture, recordingFileName, type LocalCaptureResult } from "./localCapture";
import { RecordedSound, recordedVoices, type VoiceCircle } from "./recordedSound";
import { shareForRecording, playsOwnTab } from "./sharedSurface";
import { MeetingRecordingSession, type RecordingContext, type RecordingEnvironment } from "./meetingRecordingSession";

const MESSAGE_DURATION_MS = 8_000;
const DOWNLOAD_URL_LIFETIME_MS = 60_000;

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
/** `voices`: the voices of this meeting, as they are at the moment of asking. */
const browserRecording = (voices: () => VoiceCircle): RecordingEnvironment => ({
  canCapture: () => typeof navigator.mediaDevices?.getDisplayMedia === "function" && typeof window.MediaRecorder === "function",
  chooseScreen: () => shareForRecording(),
  isTypeSupported: type => MediaRecorder.isTypeSupported(type),
  capture: (stream, mimeType, events) => {
    const withOthers = !playsOwnTab(stream), sound = new RecordedSound(stream, () => recordedVoices(voices(), withOthers));
    try { return new LocalCapture(sound.stream, mimeType, { ...events, finished: result => { sound.close(); events.finished(result); } }); }
    catch (cause) { sound.close(); throw cause; }
  },
  save: download,
});

/** Shows the recording of the meeting the person is in; everything that happens to it is in `MeetingRecordingSession`. */
export function useMeetingRecording({ room, online, zoneId, active, connected, officeName, voiceCircle }: RecordingContext & { voiceCircle(): VoiceCircle }) {
  const voiceCircleRef = useRef(voiceCircle);
  voiceCircleRef.current = voiceCircle;
  const [session] = useState(() => new MeetingRecordingSession(browserRecording(() => voiceCircleRef.current())));
  const snapshot = useSyncExternalStore(session.subscribe, () => session.snapshot);
  useEffect(() => session.update({ room, online, zoneId, active, connected, officeName }), [session, room, online, zoneId, active, connected, officeName]);
  useEffect(() => () => session.close(), [session]);
  const { error, notice } = snapshot;
  useEffect(() => {
    if (!error && !notice) return;
    const timer = window.setTimeout(() => session.clearMessages(), MESSAGE_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [error, notice, session]);
  const stopRecording = () => session.stop();
  return { ...snapshot, connected, requestRecording: () => session.request(), respondToConsent: (accepted: boolean) => session.respond(accepted), stopRecording, cancelRequest: stopRecording };
}
