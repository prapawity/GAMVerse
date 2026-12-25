import type { Matter } from "../frame";
import type { Said } from "../frame/said";
import type { MicrophoneFacts } from "../media/microphoneCare";
import { microphoneNotice, type MicrophoneAct, type MicrophoneNotice } from "../media/microphoneNotice";

const ICONS = { turnOn: "mic", turnOnWith: "mic", use: "tick", choose: "settings", leaveOff: "close", keepOther: "close" } as const satisfies Record<MicrophoneAct, string>;
/** These are no trouble; somebody who waits for an answer goes first. */
const NEWS: ReadonlySet<MicrophoneNotice["text"]> = new Set(["sound.found", "sound.offInNewGroup"]);

/** The notice about my own mic as a matter of the frame. `unnamed`: for a mic whose name the browser does not tell. */
export function ownMicMatter(notice: MicrophoneNotice | null, unnamed: string): Matter | null {
  if (!notice) return null;
  const { text, name, acts } = notice;
  return {
    kind: NEWS.has(text) ? "micNews" : "ownMic", id: text,
    text: (name === undefined ? [text] : [text, { name: name || unnamed }]) as Said,
    acts: acts.map(({ act, word }) => ({ icon: ICONS[act], word: [word] as unknown as Said, wish: ["helpMic", act] })),
  };
}

/** On, and yet nobody hears me: then neither the button nor the line "who hears me" may say otherwise. */
export const deliversNothing = ({ interrupted, silent }: Pick<MicrophoneFacts, "interrupted" | "silent">): boolean => interrupted || silent;

/** The notice about a mic that a loss has switched off knows why, so "a new conversation" is not said beside it. */
export const ownMicNotice = (facts: MicrophoneFacts, saidAfterLoss: boolean): MicrophoneNotice | null => microphoneNotice(saidAfterLoss ? { ...facts, offInNewGroup: false } : facts);
