import { useEffect, useState, useSyncExternalStore } from "react";
import { LocalCapture, recordingFileName, type LocalCaptureResult } from "./localCapture";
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
const browser: RecordingEnvironment = {
  canCapture: () => typeof navigator.mediaDevices?.getDisplayMedia === "function" && typeof window.MediaRecorder === "function",
  chooseScreen: () => navigator.mediaDevices.getDisplayMedia({ video: true, audio: true }),
  isTypeSupported: type => MediaRecorder.isTypeSupported(type),
  capture: (stream, mimeType, events) => new LocalCapture(stream, mimeType, events),
  save: download,
};

/** Shows the recording of the meeting the person is in; everything that happens to it is in `MeetingRecordingSession`. */
export function useMeetingRecording({ room, online, zoneId, active, connected, officeName }: RecordingContext) {
  const [session] = useState(() => new MeetingRecordingSession(browser));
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
