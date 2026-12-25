import { useEffect, useState } from "react";
import { useWords } from "../words/useWords";
import type { WordKey } from "../words/words";
import { Button } from "./Button";
import { Icon } from "./Icon";
import type { IconName } from "./icons";

export type MissingState = "loading" | "empty" | "failed" | "offline" | "noRight";
/** After this time of loading there is a way out. */
export const LOADING_LONG_MS = 15_000;

const NOTES = {
  loading: { icon: null, title: "state.loading", text: null }, empty: { icon: "info", title: "state.empty", text: null },
  failed: { icon: "warn", title: "state.failed", text: "state.failedHelp" }, offline: { icon: "line", title: "state.offline", text: "state.offlineHelp" },
  noRight: { icon: "lock", title: "state.noRight", text: "state.noRightHelp" },
} as const satisfies Record<MissingState, { icon: IconName | null; title: WordKey; text: WordKey | null }>;

interface StateNoteProps {
  state: MissingState;
  /** Instead of the general words: what exactly is missing here, and what helps. */
  title?: string;
  text?: string;
  /** The way on: write the first one, ask somebody. */
  action?: { word: string; icon?: IconName; onPress(): void };
  /** Shown when it failed, without a line, and after a long time of loading. */
  onTryAgain?(): void;
}

/** Stands where contents are missing. Loading, empty, failed, offline and no right never look alike. */
export function StateNote({ state, title, text, action, onTryAgain }: StateNoteProps) {
  const say = useWords(), note = NOTES[state], [isLong, setIsLong] = useState(false);
  useEffect(() => {
    setIsLong(false);
    if (state !== "loading") return;
    const wait = setTimeout(() => setIsLong(true), LOADING_LONG_MS);
    return () => clearTimeout(wait);
  }, [state]);
  const words = text ?? (state === "loading" ? (isLong ? say("state.loadingLong") : null) : note.text && say(note.text));
  const again = onTryAgain && (state === "failed" || state === "offline" || (state === "loading" && isLong));
  return <div className={`k-note is-${state}`} role={state === "failed" ? "alert" : "status"}>
    {note.icon ? <Icon name={note.icon} size="l" off={state === "offline"} /> : <span className="k-loading" aria-hidden="true"><i /><i /><i /></span>}
    <strong>{title ?? say(note.title)}</strong>
    {words && <p>{words}</p>}
    {again && <Button icon="turn" word={say("tryAgain")} onPress={onTryAgain} />}
    {action && <Button icon={action.icon} word={action.word} onPress={action.onPress} />}
  </div>;
}
