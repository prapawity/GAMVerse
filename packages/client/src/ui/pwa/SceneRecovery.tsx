import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Button } from "../kit";
import { useWords } from "../words/useWords";
import { CalmDialog } from "../workspace/CalmDialog";
import { appUpdate } from "./appUpdate";

/** An old tab may be asking for a scene that was replaced when the app changed. Never reload a live office by itself. */
export function SceneRecovery({ retryFailed, stay }: { retryFailed: boolean; stay(): void }) {
  const say = useWords(), safe = useRef<HTMLButtonElement>(null);
  const [question, ask] = useState<"reload" | "text" | null>(null);
  const updateOffered = useSyncExternalStore(appUpdate.subscribe, appUpdate.offered);
  useEffect(() => { appUpdate.check(); }, []);
  if (!retryFailed || (updateOffered && !question)) return null;
  return <>
    <button type="button" onClick={() => ask("reload")}>{say("app.reopen")}</button>
    {question && <CalmDialog title={say("app.reopen3d")} width="narrow" initialFocusRef={safe} onClose={() => ask(null)}>
      <p>{say(question === "text" ? "app.reopenText" : "app.reopenCall")}</p>
      <Button wide kind="main" buttonRef={safe} word={say("app.stay2d")} onPress={stay} />
      {question === "reload" && <Button wide word={say("app.reopen")} onPress={() => {
        if (!appUpdate.reloadAfterFailure()) { ask("text"); safe.current?.focus(); }
      }} />}
    </CalmDialog>}
  </>;
}
