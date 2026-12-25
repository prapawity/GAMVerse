import { useEffect, useRef, useState } from "react";
import { WorkspaceDialog } from "../workspace/WorkspaceDialog";
import { createSessionWatch } from "./sessionWatch";

interface SessionEndedPromptProps {
  endpoint: string;
  username: string;
  /** Switches the microphone off, so that nobody believes they are heard. */
  onEnded(): void;
  /** The person signed in again in another tab. */
  onRestored(): void;
}
const ignoreClose = () => {};
const WORDS = {
  endedTitle: "Please sign in again", ended: "Your sign-in has ended. Your microphone is off, and changes you make to the office are not saved until you sign in.", signIn: "Sign in",
  pausedTitle: "This account is paused", paused: "Your microphone is off, and you are no longer in the office. Ask the person who looks after GAMVerse.", toStart: "Go to the start page",
};

/** Watches every API request while somebody is signed in, and asks them to sign in again when the session has ended. */
export function SessionEndedPrompt({ endpoint, username, onEnded, onRestored }: SessionEndedPromptProps) {
  const [ended, setEnded] = useState(false), [paused, setPaused] = useState(false);
  const callbacks = useRef({ onEnded, onRestored });
  callbacks.current = { onEnded, onRestored };
  useEffect(() => {
    const original = window.fetch;
    const watch = createSessionWatch({ endpoint, username, fetcher: original.bind(window), onChange: (value, isPaused) => {
      setEnded(value); setPaused(isPaused);
      if (value) callbacks.current.onEnded(); else callbacks.current.onRestored();
    } });
    window.fetch = watch.fetch;
    const look = () => { if (document.visibilityState === "visible") void watch.check(); };
    document.addEventListener("visibilitychange", look);
    return () => {
      document.removeEventListener("visibilitychange", look);
      watch.stop();
      if (window.fetch === watch.fetch) window.fetch = original;
      setEnded(false);
    };
  }, [endpoint, username]);
  if (!ended) return null;
  return <WorkspaceDialog labelledBy="session-ended-title" onClose={ignoreClose} className="platform-feature-disabled-dialog">
    <section className="manager-dialog">
      <h2 id="session-ended-title">{paused ? WORDS.pausedTitle : WORDS.endedTitle}</h2>
      <p role="alert">{paused ? WORDS.paused : WORDS.ended}</p>
      <button type="button" className="lobby-button primary" onClick={() => window.location.reload()}>{paused ? WORDS.toStart : WORDS.signIn}</button>
    </section>
  </WorkspaceDialog>;
}
