import { useEffect, useState } from "react";
import { useWords } from "../words/useWords";
import { VOICE_NOTICE_ACTION_WORD, voiceNoticeView, type VoiceNoticeAction } from "./voiceNoticeView";
import type { MicrophoneAfterLoss } from "./officeVoiceIntent";
import type { VoiceProblem } from "./voiceProblem";

/** A short hiccup is not worth a message. */
const RECONNECTING_NOTICE_DELAY_MS = 500;
/** Joining a conversation usually takes less than this. */
const CONNECTING_NOTICE_DELAY_MS = 3_000;
/** Sound that may play starts within this time. */
const SOUND_BLOCKED_NOTICE_DELAY_MS = 700;

function useLasting(active: boolean, delayMs: number): boolean {
  const [lasting, setLasting] = useState(false);
  useEffect(() => {
    setLasting(false);
    if (!active) return;
    const timer = window.setTimeout(() => setLasting(true), delayMs);
    return () => window.clearTimeout(timer);
  }, [active, delayMs]);
  return active && lasting;
}

/** What is wrong with voice right now. These stay until the problem is gone. */
export function VoiceNotices({ connecting, reconnecting, problem, microphone, canTurnOn, onAction, soundBlocked, onUnlockSound }: {
  connecting: boolean; reconnecting: boolean; problem: VoiceProblem | null; microphone: MicrophoneAfterLoss | null; canTurnOn: boolean;
  onAction(action: VoiceNoticeAction): void; soundBlocked: boolean; onUnlockSound(): void;
}) {
  const say = useWords();
  const showReconnecting = useLasting(reconnecting, RECONNECTING_NOTICE_DELAY_MS);
  const showConnecting = useLasting(connecting || reconnecting, CONNECTING_NOTICE_DELAY_MS);
  const view = voiceNoticeView({ connecting: showConnecting, reconnecting: showReconnecting, problem, microphone, canTurnOn });
  const showSoundBlocked = useLasting(soundBlocked, SOUND_BLOCKED_NOTICE_DELAY_MS);
  return <>
    {showSoundBlocked && <div className="office-context-notice" role="status">
      <span>Your browser is holding the sound back.</span><button type="button" onClick={onUnlockSound}>Click to hear the others</button>
    </div>}
    {view && <div className="office-context-notice" role="status">
      <span>{say(view.text)}</span>{view.actions.map(action => <button key={action} type="button" onClick={() => onAction(action)}>{say(VOICE_NOTICE_ACTION_WORD[action])}</button>)}
    </div>}
  </>;
}
