import type { VOICE_LINE } from "../words/table/voiceLine";
import type { MicrophoneAfterLoss, OfficeVoiceIntent } from "./officeVoiceIntent";
import type { VoiceProblem } from "./voiceProblem";
import type { VoiceRoomSession } from "./voiceRoomSession";

type VoiceLineWord = keyof typeof VOICE_LINE;
export type VoiceNoticeAction = "tryNow" | "turnOn" | "leaveOff" | "close";
export type VoiceNoticeView = { text: VoiceLineWord; actions: readonly VoiceNoticeAction[] };
export const VOICE_NOTICE_ACTION_WORD: Record<VoiceNoticeAction, VoiceLineWord> = { tryNow: "voiceLine.tryNow", turnOn: "voiceLine.turnOn", leaveOff: "voiceLine.leaveOff", close: "voiceLine.close" };

/** What the buttons do. */
export function doVoiceNoticeAction(action: VoiceNoticeAction, session: Pick<VoiceRoomSession, "reconnect" | "setMuted"> | null, intent: Pick<OfficeVoiceIntent, "dismiss">): void {
  if (action === "tryNow") session?.reconnect();
  else if (action === "turnOn") void session?.setMuted(false);
  else intent.dismiss();
}

/** The one sentence about voice. `connecting`: not connected yet; `reconnecting`: it does not work, or a try has failed. */
export function voiceNoticeView({ connecting, reconnecting, problem, microphone, canTurnOn }: { connecting: boolean; reconnecting: boolean; problem: VoiceProblem | null; microphone: MicrophoneAfterLoss | null; /** There is a conversation to speak in. */ canTurnOn: boolean }): VoiceNoticeView | null {
  if (connecting || reconnecting) {
    if (problem === "blocked") return { text: "voiceLine.blocked", actions: ["tryNow"] };
    if (problem === "noAnswer") return { text: "voiceLine.noAnswer", actions: ["tryNow"] };
    return reconnecting ? { text: "voiceLine.reconnecting", actions: ["tryNow"] } : { text: "voiceLine.connecting", actions: [] };
  }
  if (microphone === "waiting") return { text: "voiceLine.micWaiting", actions: canTurnOn ? ["turnOn", "leaveOff"] : ["leaveOff"] };
  return microphone === "off" ? { text: "voiceLine.micOff", actions: canTurnOn ? ["turnOn", "close"] : ["close"] } : null;
}
