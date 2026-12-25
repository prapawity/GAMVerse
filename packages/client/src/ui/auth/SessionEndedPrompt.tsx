import { useEffect, useRef, useState } from "react";
import { Button } from "../kit";
import { useWords } from "../words/useWords";
import { CalmDialog } from "../workspace/CalmDialog";
import { createSessionWatch } from "./sessionWatch";

interface SessionEndedPromptProps {
  endpoint: string;
  username: string;
  /** Switches the microphone off, so that nobody believes they are heard. */
  onEnded(): void;
  /** The person signed in again in another tab. */
  onRestored(): void;
}

/** Watches every API request while somebody is signed in, and asks them to sign in again when the session has ended. */
export function SessionEndedPrompt({ endpoint, username, onEnded, onRestored }: SessionEndedPromptProps) {
  const say = useWords(), [ended, setEnded] = useState(false), [paused, setPaused] = useState(false);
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
  return <CalmDialog width="narrow" title={say(paused ? "notice.paused.what" : "ended.title")}>
    <p role="alert">{say(paused ? "ended.pausedText" : "ended.text")}</p>
    <Button wide kind="main" word={say(paused ? "ended.toStart" : "entry.signIn")} onPress={() => window.location.reload()} />
  </CalmDialog>;
}
