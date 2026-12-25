import { useEffect } from "react";
import { FeatherIcon } from "../../FeatherIcon";
import { useWords } from "../../words/useWords";
import { SHARE_ACTION_WORD, shareLine, shareTitle, type ShareAction, type ShareLine, type ShareView } from "./shareView";
import "./ShareBar.css";

/** So many names stand in the sentence; the others are counted. */
const NAMES_SHOWN = 2;

export function useShareText(): (line: ShareLine) => string {
  const say = useWords();
  return ({ text, names = [], surface }) => {
    const shown = names.slice(0, NAMES_SHOWN).join(", "), more = names.length - NAMES_SHOWN;
    const places = { names: more > 0 ? say("shareLine.andMore", { names: shown, count: more }) : shown, what: surface ? typeof surface === "string" ? (say as (key: string) => string)(surface) : surface.name : "" };
    return (say as (key: string, places: object) => string)(text, places);
  };
}

/** Stands as long as the screen is captured: what is shared, who sees it, and the button that stops it. */
export function ShareBar({ view, canStart, onAction }: { view: ShareView; /** There is a conversation in which one may share. */ canStart: boolean; onAction(action: ShareAction): void }) {
  const say = useWords() as (key: string) => string, text = useShareText(), line = shareLine(view, canStart);
  const word = shareTitle(view), title = word && say(word);
  useEffect(() => {
    if (!title) return;
    const before = document.title;
    document.title = `${title} · ${before}`;
    return () => { document.title = before; };
  }, [title]);
  if (!line) return null;
  return <div className={`office-context-notice share-bar is-${line.look}`} role="status">
    <span>{text(line)}</span>
    {line.actions.map(action => <button key={action} type="button" className={action === "stop" ? "share-bar-stop" : undefined} onClick={() => onAction(action)}>{say(SHARE_ACTION_WORD[action])}</button>)}
  </div>;
}

/** The button in the row of controls. Once the screen is captured it always works, also without a line. */
export function ShareButton({ capturing, canStart, whyNot, onAction }: { capturing: boolean; canStart: boolean; /** Why one may not share here. */ whyNot: string | null; onAction(action: ShareAction): void }) {
  const label = capturing ? "Stop sharing screen" : "Share screen";
  return <button type="button" className={`dock-button ${capturing ? "active" : ""}`} aria-pressed={capturing} disabled={!capturing && !canStart} title={!capturing && whyNot ? whyNot : label} aria-label={label} onClick={() => onAction(capturing ? "stop" : "again")}><FeatherIcon name={capturing ? "screen" : "screenOff"} /></button>;
}
