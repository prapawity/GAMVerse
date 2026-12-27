import type { PlacesOf, WordKey } from "../words/words";
import type { FrameState } from "./frameState";
import type { Said } from "./said";
import { inTalk } from "./talkRoster";

/** One of the two plain sentences beside mic, camera and share. */
export interface AudienceLine { readonly key: WordKey; readonly short: WordKey; readonly count: number; readonly look: "yes" | "no" | "problem" }
type Known = Pick<FrameState, "mic" | "camera" | "share" | "audience" | "line" | "talk">;

const line = (key: WordKey, short: WordKey, look: AudienceLine["look"], count = 0): AudienceLine => ({ key, short, count, look });
const hasLine = ({ line }: Known) => line.state === "fine" || line.state === "weak" || (line.state === "lost" && Boolean(line.voiceGoesOn));

/** Who hears me, by what is really sent and received. The first line that is true wins. */
export function heardLine(state: Known): AudienceLine {
  if (hasLine(state) && state.audience.toAll) return line("heard.everybody", "heard.everybodyShort", "yes");
  const on = state.mic.state === "on" || state.mic.state === "lost";
  if (!hasLine(state) || state.mic.state === "lost") return line("heard.nobody", "heard.nobodyShort", on ? "problem" : "no");
  if (!on) return line("heard.nobody", "heard.nobodyShort", "no");
  if (state.audience.hear === null) return line("heard.connecting", "heard.connectingShort", "problem");
  if (state.audience.hear === 0 && state.talk?.people.some(person => !inTalk(person))) return line("heard.nobody", "heard.nobodyShort", "no");
  if (state.audience.hear === 0) return line("heard.nobodyNear", "heard.nobodyNearShort", "no");
  return line("heard.by", "heard.byShort", "yes", state.audience.hear);
}

/** What is true for me while the line of the office is lost. Only what really comes back is promised. */
export function lostWords(state: Pick<FrameState, "mic" | "share" | "line" | "audience" | "talk" | "matters">): readonly Said[] {
  const words: Said[] = [], goesOn = state.line.state === "lost" && Boolean(state.line.voiceGoesOn) && (state.talk?.people.some(inTalk) ?? false);
  if (!goesOn) words.push(["line.lostHelp"]);
  // A dead network ends the sound a moment later, so for this moment nothing is said about it.
  else if (state.line.state === "lost" && state.line.voiceGoesOn !== "unsure") words.push([state.mic.state === "on" && (state.audience.hear ?? 0) > 0 ? "line.stillHeard" : "line.talkGoesOn"]);
  if (state.mic.state === "lost") words.push(["line.micBack"]);
  if (state.share?.state === "lost") words.push(["shareLine.titlePaused"]);
  if (state.matters.some((matter) => matter.kind === "trouble" && (matter.text[0] === "media.lineLost" || matter.text[0] === "media.cameraLineLost"))) words.push(["line.cameraAgain"]);
  return words;
}

/** Who sees me or my screen. A screen says more than a face, so it is named. */
export function seenLine(state: Known): AudienceLine {
  if (hasLine(state) && state.audience.allSee) return line("seen.everybody", "seen.everybodyShort", "yes");
  const going = (device: Known["share"]) => device?.state === "on" || device?.state === "lost", camera = going(state.camera), screen = going(state.share), cameraOut = state.camera.state === "on", screenOut = state.share?.state === "on";
  if (!hasLine(state) || (!cameraOut && !screenOut)) return line("seen.nobody", "seen.nobodyShort", camera || screen ? "problem" : "no");
  if (state.audience.see === null) return line("seen.connecting", "seen.connectingShort", "problem");
  if (state.audience.see === 0) return line("seen.nobody", "seen.nobodyShort", "no");
  const count = state.audience.see, screens = state.audience.seeScreen ?? count;
  // Somebody has just come and gets the face, but not the screen yet: both in one number would not be true.
  if (screenOut && cameraOut && screens === count) return line("seen.both", "seen.bothShort", "yes", count);
  if (screenOut && !cameraOut) return screens > 0 ? line("seen.screen", "seen.screenShort", "yes", screens) : line("seen.nobody", "seen.nobodyShort", "no");
  return line("seen.by", "seen.byShort", "yes", count);
}

/** Every sentence that can stand there, so that the place is always as wide as the widest. */
export const HEARD_KEYS = ["heard.nobody", "heard.nobodyNear", "heard.by", "heard.everybody", "heard.connecting"] as const;
export const HEARD_SHORT_KEYS = ["heard.nobodyShort", "heard.nobodyNearShort", "heard.byShort", "heard.everybodyShort", "heard.connectingShort"] as const;
export const SEEN_KEYS = ["seen.nobody", "seen.by", "seen.screen", "seen.both", "seen.everybody", "seen.connecting"] as const;
export const SEEN_SHORT_KEYS = ["seen.nobodyShort", "seen.byShort", "seen.screenShort", "seen.bothShort", "seen.everybodyShort", "seen.connectingShort"] as const;
export type CountedPlaces = PlacesOf<"heard.by">;
