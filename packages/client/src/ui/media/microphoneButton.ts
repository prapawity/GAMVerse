export type MicrophoneButton = { label: string; title: string; active: boolean; disabled: boolean };
const VOICE_AWAY_TITLE = "Voice connects automatically when you enter a voice zone";
const RECONNECTING_TITLE = "Voice is reconnecting. You can turn the microphone on when it is back.";
const INTERRUPTED_TITLE = "Your computer has taken the microphone away. Press to keep it off afterwards.";
const COMES_BACK_ON_TITLE = "Turn microphone off. It is on again as soon as voice is back.";

/** A microphone that is on can always be switched off, also while voice is away, because it comes back as it is shown here. */
export function microphoneButton({ muted, connected, reconnecting, canPublish, disabledReason, interrupted = false }: {
  muted: boolean; connected: boolean; reconnecting: boolean; canPublish: boolean; disabledReason: string | null; interrupted?: boolean;
}): MicrophoneButton {
  const label = muted ? "Turn microphone on" : "Turn microphone off";
  if (!muted && interrupted) return { label, title: INTERRUPTED_TITLE, active: false, disabled: false };
  if (!muted) return { label, title: connected ? label : COMES_BACK_ON_TITLE, active: true, disabled: false };
  return { label, title: disabledReason || (connected ? label : reconnecting ? RECONNECTING_TITLE : VOICE_AWAY_TITLE), active: false, disabled: !connected || !canPublish };
}
