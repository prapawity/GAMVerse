import type { IconName } from "../kit/icons";
import type { Say, WordKey } from "../words/words";
import type { FrameState, TalkPerson } from "./frameState";

const MOST_NAMES = 4;

/** Talk.people already excludes me. Even a speaker below the fold keeps their place. */
export function talkRoster(people: readonly TalkPerson[]) {
  const shown = people.slice(0, MOST_NAMES);
  return { shown, more: people.length - shown.length };
}

/** The list keeps everyone, but only those still in the talk count alongside me. */
export const inTalk = (person: Pick<TalkPerson, "notListening" | "lineLost">): boolean => !person.notListening && !person.lineLost;
export const talkCount = ({ talk }: Pick<FrameState, "talk">): number => talk ? talk.people.filter(inTalk).length + 1 : 0;
export const talkButton = (say: Say, count: number) => count === 1 ? say("talk.justYou") : say("talk.count", { count });

/** Use the same icon and words in the small list and the full talk panel. */
export function talkVoice(person: TalkPerson, lost: boolean): { icon: IconName; off?: boolean; word: WordKey & `tile.${string}` } {
  if (lost || person.lineLost) return { icon: "line", off: true, word: "tile.lineLost" };
  if (person.notListening) return { icon: "ear", off: true, word: "tile.notListening" };
  if (person.talking) return { icon: "talking", word: "tile.talking" };
  if (person.handUp) return { icon: "hand", word: "tile.handUp" };
  return person.mic ? { icon: "mic", word: "tile.micOn" } : { icon: "mic", off: true, word: "tile.micOff" };
}
