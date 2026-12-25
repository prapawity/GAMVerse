import type { WordKey } from "../words/words";
import type { MicrophoneFacts } from "./microphoneCare";

/** What a press does. Only `turnOn` and `turnOnWith` ever switch the microphone on, and their words say so. */
export type MicrophoneAct = "turnOn" | "turnOnWith" | "use" | "choose" | "leaveOff" | "keepOther";
type PlainKey = Extract<WordKey, `sound.${string}`>;
export interface MicrophoneNotice { readonly text: PlainKey; readonly name?: string; readonly acts: readonly { readonly act: MicrophoneAct; readonly word: PlainKey }[] }

const TURN_ON = { act: "turnOn", word: "sound.turnOn" } as const, CHOOSE = { act: "choose", word: "sound.choose" } as const, LEAVE_OFF = { act: "leaveOff", word: "sound.leaveOff" } as const;
const KEEP_OFF = { act: "keepOther", word: "sound.leaveOff" } as const;

/** One sentence at a time, the most important one first. "Turn on" stands there only while that press works. */
export function microphoneNotice({ interrupted, silent, stopped, found, offInNewGroup, canTurnOn }: MicrophoneFacts): MicrophoneNotice | null {
  const turnOn = canTurnOn ? [TURN_ON] : [];
  if (interrupted) return { text: "sound.interrupted", acts: [LEAVE_OFF] };
  if (stopped === "blocked") return { text: "sound.blocked", acts: [...turnOn, LEAVE_OFF] };
  if (found && stopped) return { text: "sound.foundOff", name: found.name, acts: [canTurnOn ? { act: "turnOnWith", word: "sound.turnOnWithThis" } : { act: "use", word: "sound.useThis" }, KEEP_OFF] };
  if (found) return { text: "sound.found", name: found.name, acts: [{ act: "use", word: "sound.useThis" }, { act: "keepOther", word: "sound.keepOther" }] };
  if (stopped) return { text: "sound.gone", acts: [...turnOn, CHOOSE, LEAVE_OFF] };
  if (silent) return { text: "sound.silent", acts: [CHOOSE] };
  if (offInNewGroup && canTurnOn) return { text: "sound.offInNewGroup", acts: [TURN_ON, LEAVE_OFF] };
  return null;
}
