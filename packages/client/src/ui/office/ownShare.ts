import type { Matter, SharedScreen } from "../frame";
import type { Act } from "../frame/nextStep";
import type { Said } from "../frame/said";
import { SHARE_ACTION_WORD, shareLine, shareSentence, type ShareAction, type ShareView } from "../media/share/shareView";

type Speak = (said: Said) => string;
const ICONS = { stop: "close", show: "tick", again: "share", close: "close" } as const satisfies Record<ShareAction, string>;
const act = (action: ShareAction): Act => ({ icon: ICONS[action], word: [SHARE_ACTION_WORD[action]], wish: ["ownScreen", action] });

/** What the presenter has to decide or to know. While everybody sees it the small picture on the map says so (`ownScreen`). */
export function shareMatter(view: ShareView, speak: Speak): Matter | null {
  const line = shareLine(view);
  if (!line || view.state === "starting" || (view.state === "on" && view.unseenBy.length === 0)) return null;
  // With the people in its name: a button that is about somebody else now does not take the press that was meant for the first.
  const about = view.state === "asking" ? view.people : view.state === "on" ? view.unseenBy : [];
  return { kind: view.state === "paused" ? "shareNews" : "ownShare", id: [view.state, ...about.map((person) => person.username)].join(" "), text: shareSentence(line, speak), acts: line.actions.map(act) };
}

/** My screen beside the map: what goes out, or that it is paused. `toAll`: it goes to the whole office. */
export function ownScreen(view: ShareView, toAll: boolean, speak: Speak): Pick<SharedScreen, "said"> | null {
  if (view.state === "on" || view.state === "starting") return { said: shareSentence(shareLine({ ...view, ...(view.state === "on" ? { unseenBy: [] } : {}) })!, speak) };
  if (toAll) return {};
  return view.state === "paused" || view.state === "asking" ? { said: ["shareLine.titlePaused"] } : null;
}

export const unseenNames = (view: ShareView): ReadonlySet<string> => new Set(view.state === "on" ? view.unseenBy.map((person) => person.username) : []);
