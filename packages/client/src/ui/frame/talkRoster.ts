import type { IconName } from "../kit/icons";
import type { WordKey } from "../words/words";
import type { FrameState, TalkPerson } from "./frameState";

const MOST_NAMES = 4;

/** Talk.people already excludes me. Even a speaker below the fold keeps their place. */
export function talkRoster(people: readonly TalkPerson[]) {
  const shown = people.slice(0, MOST_NAMES);
  return { shown, more: people.length - shown.length };
}

/** The button opens the whole roster, including colleagues who aren't listening. */
export const talkCount = ({ talk }: Pick<FrameState, "talk">): number => talk ? talk.people.length + 1 : 0;

/** Use the same icon and words in the small list and the full talk panel. */
export function talkVoice(person: TalkPerson, lost: boolean): { icon: IconName; off?: boolean; word: WordKey & `tile.${string}` } {
  if (lost || person.lineLost) return { icon: "line", off: true, word: "tile.lineLost" };
  if (person.notListening) return { icon: "ear", off: true, word: "tile.notListening" };
  if (person.talking) return { icon: "talking", word: "tile.talking" };
  if (person.handUp) return { icon: "hand", word: "tile.handUp" };
  return person.mic ? { icon: "mic", word: "tile.micOn" } : { icon: "mic", off: true, word: "tile.micOff" };
}
