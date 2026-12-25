export type MicrophoneButton = { label: string; title: string; active: boolean; disabled: boolean };
const VOICE_AWAY_TITLE = "Voice connects automatically when you enter a voice zone";
const RECONNECTING_TITLE = "Voice is reconnecting. You can turn the microphone on when it is back.";
const COMES_BACK_ON_TITLE = "Turn microphone off. Nobody hears you now. It is on again as soon as voice is back with the same people.";

/** `active` (green) means heard. A microphone that is on can always be switched off, also while voice is away, because it comes back as it is shown here. */
export function microphoneButton({ muted, connected, reconnecting, canPublish, disabledReason }: {
  muted: boolean; connected: boolean; reconnecting: boolean; canPublish: boolean; disabledReason: string | null;
}): MicrophoneButton {
  const label = muted ? "Turn microphone on" : "Turn microphone off";
  if (!muted) return { label, title: connected ? label : COMES_BACK_ON_TITLE, active: connected, disabled: false };
  return { label, title: disabledReason || (connected ? label : reconnecting ? RECONNECTING_TITLE : VOICE_AWAY_TITLE), active: false, disabled: !connected || !canPublish };
}
