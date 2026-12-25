/** Chrome can tell a page that the shared tab is this very page (Capture Handle). Other browsers cannot, and answer nothing. */
type CaptureHandleDevices = MediaDevices & { setCaptureHandleConfig?(config: { handle: string; permittedOrigins: string[] }): void };
type HandleTrack = Pick<MediaStreamTrack, "getSettings"> & { getCaptureHandle?(): { handle?: string } | null };
/** Without these, Chrome leaves the tab of the office out of the list, and with it the voices of the others. */
const SHARE_OPTIONS = { video: true, audio: true, selfBrowserSurface: "include", systemAudio: "include" };

const pageHandle: string = globalThis.crypto?.randomUUID?.() ?? "office-page";

export function shareForRecording(devices: CaptureHandleDevices = navigator.mediaDevices): Promise<MediaStream> {
  try { devices.setCaptureHandleConfig?.({ handle: pageHandle, permittedOrigins: [window.location.origin] }); } catch { /* Inside a frame; then the handle stays unknown. */ }
  return devices.getDisplayMedia(SHARE_OPTIONS as DisplayMediaStreamOptions);
}

/**
 * Whether the shared sound already holds the voices of the others: this tab plays them, and so does a whole screen.
 * They must not be joined a second time, that sounds like an echo. Unknown counts as yes.
 */
export function playsOwnTab(stream: { getVideoTracks(): readonly HandleTrack[] }, handle = pageHandle): boolean {
  const picture = stream.getVideoTracks()[0];
  if (!picture?.getCaptureHandle || picture.getSettings().displaySurface !== "browser") return true;
  return picture.getCaptureHandle()?.handle === handle;
}
