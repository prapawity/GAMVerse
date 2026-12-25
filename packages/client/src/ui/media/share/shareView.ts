import type { SHARE_LINE } from "../../words/table/shareLine";
import type { Said } from "../../frame/said";
import type { SharePerson } from "./shareTalk";

export type ShareSurface = { readonly kind: "screen" | "window" | "tab" | "unknown"; /** What the browser calls it, when that is a name for people. */ readonly name: string | null };
/** line: the connection is away. alone: nobody is here. outside: people are here, but the person does not take part in their conversation. */
export type PauseReason = "line" | "alone" | "outside";
/** What the presenter has to know about the shared screen. Plain data: any menu can show it. */
export type ShareView =
  | { readonly state: "off" }
  /** Chosen, and on its way to the others for the first time. */
  | { readonly state: "starting"; readonly surface: ShareSurface }
  /** The others see it. `unseenBy`: people who have come and do not see it. */
  | { readonly state: "on"; readonly surface: ShareSurface; readonly unseenBy: readonly SharePerson[] }
  /** Nobody sees it. */
  | { readonly state: "paused"; readonly why: PauseReason; readonly surface: ShareSurface }
  /** Nobody sees it, and it needs the word of the presenter, because these people have not seen it before. */
  | { readonly state: "asking"; readonly surface: ShareSurface; readonly people: readonly SharePerson[] }
  /** It was paused for too long. */
  | { readonly state: "ended" };
export const NO_SHARE: ShareView = { state: "off" };
/** The browser still takes the picture of the screen, so there is something to stop. */
export const isCapturing = (view: ShareView): boolean => view.state !== "off" && view.state !== "ended";

type ShareWord = keyof typeof SHARE_LINE;
export type ShareAction = "stop" | "show" | "again" | "close";
export interface ShareLine { readonly text: ShareWord; readonly names?: readonly string[]; readonly surface?: ShareSurface; readonly actions: readonly ShareAction[] }
export const SHARE_ACTION_WORD = { stop: "shareLine.stop", show: "shareLine.show", again: "shareLine.again", close: "shareLine.close" } as const satisfies Record<ShareAction, ShareWord>;
const SURFACE_WORD = { screen: "shareLine.wholeScreen", window: "shareLine.window", tab: "shareLine.tab", unknown: "shareLine.screen" } as const satisfies Record<ShareSurface["kind"], ShareWord>;
const PAUSED_WORD = { line: "shareLine.pausedLine", alone: "shareLine.pausedAlone", outside: "shareLine.pausedOutside" } as const satisfies Record<PauseReason, ShareWord>;

/** The one line about my shared screen and its buttons. Stop is there at every moment in which the screen is captured. */
export function shareLine(view: ShareView): ShareLine | null {
  switch (view.state) {
    case "off": return null;
    case "starting": return { text: "shareLine.starting", surface: view.surface, actions: ["stop"] };
    case "on": return view.unseenBy.length === 0 ? { text: "shareLine.on", surface: view.surface, actions: ["stop"] }
      : { text: "shareLine.newcomers", names: view.unseenBy.map(person => person.name), actions: ["show", "stop"] };
    case "paused": return { text: PAUSED_WORD[view.why], actions: ["stop"] };
    case "asking": return { text: "shareLine.asking", names: view.people.map(person => person.name), actions: ["show", "stop"] };
    case "ended": return { text: "shareLine.ended", actions: ["again", "close"] };
  }
}

/** So many names stand in the sentence; the others are counted. */
const NAMES_SHOWN = 2;
export function shareSentence({ text, names = [], surface }: ShareLine, speak: (said: Said) => string): Said {
  const shown = names.slice(0, NAMES_SHOWN).join(", "), more = names.length - NAMES_SHOWN;
  if (surface) return [text, { what: surface.name ?? speak([SURFACE_WORD[surface.kind]]) }] as unknown as Said;
  return (names.length === 0 ? [text] : [text, { names: more > 0 ? speak(["shareLine.andMore", { names: shown, count: more }]) : shown }]) as unknown as Said;
}

/** Chrome names its sources for programs ("window:1234:0"), Firefox and Safari often for people. */
const PROGRAM_NAME = /^(screen|window|web-contents-media-stream|tab)[:/]/i;
const SURFACE_KIND: Record<string, ShareSurface["kind"]> = { monitor: "screen", window: "window", browser: "tab" };
export function shareSurface(track: Pick<MediaStreamTrack, "label" | "getSettings">): ShareSurface {
  const label = track.label.trim(), kind = SURFACE_KIND[(track.getSettings() as { displaySurface?: string }).displaySurface ?? ""] ?? "unknown";
  return { kind, name: label && !PROGRAM_NAME.test(label) ? label : null };
}

/** Stands in front of the title of the browser tab, because the presenter usually looks at another window. */
export function shareTitle(view: ShareView): "shareLine.titleOn" | "shareLine.titlePaused" | null {
  return !isCapturing(view) ? null : view.state === "on" ? "shareLine.titleOn" : "shareLine.titlePaused";
}
