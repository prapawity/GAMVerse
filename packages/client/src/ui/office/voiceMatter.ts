import type { Matter } from "../frame";
import type { Act } from "../frame/nextStep";
import type { VoiceNoticeView } from "../media/voiceNoticeView";

const TURN_ON: Act = { icon: "mic", word: ["mic.turnOn"], wish: ["setMic", true] }, TRY_NOW: Act = { icon: "turn", word: ["tryAgain"], wish: ["tryVoiceAgain"] };
/** Its close button is an answer about the microphone, not only "I have read it": officeFrameWishes.ts hands it to the voice. */
export const MIC_AFTER_LOSS_ID = "micAfterLoss";

/** The one sentence about the voice line, or about a microphone that a loss has switched off, as the frame shows it. */
export function voiceMatter({ text, actions }: VoiceNoticeView): Matter {
  if (text === "voiceLine.micWaiting" || text === "voiceLine.micOff") return {
    kind: "trouble", id: MIC_AFTER_LOSS_ID, text: [text], ...(actions.includes("leaveOff") ? { leave: ["voiceLine.leaveOff"] as const } : {}),
    ...(actions.includes("turnOn") ? { act: TURN_ON } : {}),
  };
  // Nothing is wrong, the others have only gone for a moment.
  if (text === "voiceLine.micAlone") return { kind: "news", id: "micAlone", icon: "mic", text: [text], act: { icon: "close", word: ["voiceLine.leaveOff"], wish: ["putAway", `trouble ${MIC_AFTER_LOSS_ID}`] } };
  const act = actions.includes("tryNow") ? { act: TRY_NOW } : {};
  // A line failure can wait for an appointment. Never defer a decision about publishing the mic.
  return text === "voiceLine.blocked" ? { kind: "trouble", id: "voiceBlocked", voiceLine: true, text: [text], ...act } : { kind: "news", id: "voiceLost", voiceLine: true, icon: "line", text: [text], ...act };
}
