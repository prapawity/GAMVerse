import type { WordKey } from "../words/words";
import type { MicrophoneFacts } from "./microphoneCare";

/** What a press does. Only `turnOn` and `turnOnWith` ever switch the microphone on, and their words say so. */
export type MicrophoneAct = "turnOn" | "turnOnWith" | "use" | "choose" | "leaveOff" | "keepOther";
type PlainKey = Extract<WordKey, `sound.${string}`>;
export interface MicrophoneNotice { readonly text: PlainKey; readonly name?: string; readonly acts: readonly { readonly act: MicrophoneAct; readonly word: PlainKey }[] }

const TURN_ON = { act: "turnOn", word: "sound.turnOn" } as const, CHOOSE = { act: "choose", word: "sound.choose" } as const;

/** One sentence at a time, the most important one first. */
export function microphoneNotice({ interrupted, silent, stopped, found, offInNewGroup }: MicrophoneFacts): MicrophoneNotice | null {
  if (interrupted) return { text: "sound.interrupted", acts: [] };
  if (stopped === "blocked") return { text: "sound.blocked", acts: [TURN_ON] };
  if (found && stopped) return { text: "sound.foundOff", name: found.name, acts: [{ act: "turnOnWith", word: "sound.turnOnWithThis" }, { act: "keepOther", word: "sound.leaveOff" }] };
  if (found) return { text: "sound.found", name: found.name, acts: [{ act: "use", word: "sound.useThis" }, { act: "keepOther", word: "sound.keepOther" }] };
  if (stopped) return { text: "sound.gone", acts: [TURN_ON, CHOOSE] };
  if (silent) return { text: "sound.silent", acts: [CHOOSE] };
  if (offInNewGroup) return { text: "sound.offInNewGroup", acts: [TURN_ON, { act: "leaveOff", word: "sound.leaveOff" }] };
  return null;
}
