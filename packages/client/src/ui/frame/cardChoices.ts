import type { Wish } from "./frameWishes";
import type { Act, Step } from "./nextStep";
import type { Said } from "./said";

/** Only an explicit negative answer can be used by Escape. Stop controls
 * finish their activity on a deliberate press, never as a side effect of Esc. */
export function declines(wish: Wish): boolean {
  switch (wish[0]) {
    case "putAway": return true;
    case "answerRecording": case "answerKnock": case "answerSpeaking": return wish[2] === false;
    case "answerCall": return wish[2] === "no";
    case "helpMic": return wish[1] === "leaveOff" || wish[1] === "keepOther";
    case "ownScreen": return wish[1] === "close";
    default: return false;
  }
}

function stops(wish: Wish): boolean {
  switch (wish[0]) {
    case "stopCalling": case "stopKnocking": case "stopWalking": case "stopSpeakingToAll": return true;
    case "follow": return wish[1] === null;
    case "record": return wish[1] === false;
    case "ownScreen": return wish[1] === "stop";
    default: return false;
  }
}

/** Keep the negative answer first, including on three-button requests.
 * Other prompts (for example an appointment) can be put aside locally. */
export function cardChoices(step: Step) {
  const others = [...step.others ?? []].reverse();
  const acts = step.main ? [...others, step.main] : others;
  const decline = acts.find(act => declines(act.wish));
  const stop = acts.find(act => stops(act.wish));
  return { acts, decline, stop, dismiss: !decline && !stop };
}

/** The heading already names the person. A long name never widens a button. */
export function cardWord(act: Act): Said {
  if (act.wish[0] === "answerCall" && act.wish[2] === "write") return ["step.reply"];
  if (act.wish[0] === "walkTo" || act.wish[0] === "visitInstead") return ["step.walkOver"];
  return act.word;
}

/** Keep a dismissed suggestion out of the queue only while it is still true.
 * A change to the answers (e.g. a newly available mic) is a new question. */
export function remainingDismissals(ids: readonly string[], all: readonly Step[]): readonly string[] {
  const remaining = ids.filter(id => all.some(step => step.id === id && cardChoices(step).dismiss));
  return remaining.length === ids.length ? ids : remaining;
}
