import { MEET_WORDS } from "@gammyverse/shared";
import type { Said } from "../frame/said";
import type { PlainKey as Plain, WordKey } from "../words/words";

/**
 * The voice line, the recorder and the server still tell their news in English sentences. Here each gets its place in the table of words.
 * The first line that fits wins. A sentence that nobody knows gives the plain sentence of its kind, never English in a Thai office.
 */
const NEWS: readonly (readonly [RegExp, Plain])[] = [
  [/^Camera and screen sharing stopped because you moved/, "media.movedOn"], [/^Camera and screen sharing stopped because you left/, "media.left"],
  [/^Camera and screen sharing stopped because voice is not/, "media.notHere"], [/^Camera and screen sharing stopped because voice could not/, "media.lineLost"],
  [/^Your camera is off because you moved/, "media.cameraMovedOn"], [/^Your camera is off because you left/, "media.cameraLeft"], [/^Your camera is off because there is no voice/, "media.cameraNotHere"], [/^Your camera is off because the connection/, "media.cameraLineLost"],
  [/^Your microphone was muted by a colleague/, "media.micByOther"], [/^Your camera was turned off by a colleague/, "media.cameraByOther"], [/^Your screen share was stopped by a colleague/, "media.shareByOther"],
  [/^Your microphone stopped working/, "media.micBroke"], [/^Your camera stopped working/, "media.cameraBroke"], [/^Your screen share ended/, "media.shareEnded"],
  [/^Your saved microphone is not connected/, "media.otherMic"], [/^Your saved camera is not connected/, "media.otherCamera"],
  [/background effect/i, "media.behindFailed"],
  [/^Microphone access was denied/, "mic.blockedHelp"], [/^Camera access was denied/, "camera.blockedHelp"], [/^No microphone was found/, "step.micMissing"], [/^No camera was found/, "step.cameraMissing"],
  [/^Your microphone could not be started/, "step.micInUse"], [/^Your camera could not be started/, "step.cameraInUse"],
  [/^Your microphone could not be switched/, "media.micFailed"], [/^Your camera could not be switched/, "media.cameraFailed"], [/^Your screen could not be shared/, "media.shareFailed"], [/^Screen sharing was cancelled/, "media.shareStopped"],
  [/^Could not (connect to|authorize) voice|^Voice disconnected/, "media.voiceFailed"], [/^This did not work\. Everything else/, "media.failed"],
  [/^Local screen recording isn.t supported|doesn.t support a downloadable/, "record.cannot"], [/^Screen capture was cancelled/, "record.failed"], [/enable (its|tab) audio/, "record.noAudio"],
  [/^Recording ended because the meeting audio|ended while you were reconnecting/, "record.lineLost"], [/declined the recording request/, "record.declined"], [/^The recording request expired/, "record.expired"],
  [/^Recording (reached|downloaded)/, "record.saved"], [/^The local recording ended/, "record.ended"], [/^Your voice and everybody in the room will be recorded/, "record.waiting"], [/^Recording|^Couldn.t capture/, "record.failed"],
];
const saidOf = (text: string, otherwise: Plain): Said => [NEWS.find(([is]) => is.test(text))?.[1] ?? otherwise] as Said;
export const voiceNews = (text: string): Said => saidOf(text, "media.failed");
export const recordingNews = (text: string): Said => saidOf(text, "record.failed");

/** Which device it is about and why, when that is what the sentence says. */
export function deviceTrouble(text: string): { readonly device: "mic" | "camera"; readonly why: "blocked" | "missing" | "inUse" } | null {
  const [key] = voiceNews(text) as readonly [WordKey];
  switch (key) {
    case "mic.blockedHelp": return { device: "mic", why: "blocked" };
    case "camera.blockedHelp": return { device: "camera", why: "blocked" };
    case "step.micMissing": return { device: "mic", why: "missing" };
    case "step.cameraMissing": return { device: "camera", why: "missing" };
    case "step.micInUse": return { device: "mic", why: "inUse" };
    case "step.cameraInUse": return { device: "camera", why: "inUse" };
    default: return null;
  }
}

const MEET: Readonly<Partial<Record<keyof typeof MEET_WORDS.problems, Plain>>> = { gone: "meet.gone", "not-available": "meet.notAvailable", failed: "meet.failed", "no-membership": "meet.membersOnly", "caller-locked": "meet.myRoomLocked", "room-locked": "way.locked", "not-here": "meet.notHere", "no-free-room": "meet.noFreeRoom" };
/** The office writes the name of the other person into some sentences, so the text around the name is compared. */
export function meetNews(text: string): Said {
  const found = Object.entries(MEET_WORDS.problems).find(([, sentence]) => sentence.split("{name}").every((part) => text.includes(part)));
  return [(found && MEET[found[0] as keyof typeof MEET]) ?? "meet.failed"] as Said;
}
