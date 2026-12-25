import { useSyncExternalStore } from "react";
import { useWords } from "../words/useWords";
import { appUpdate } from "./appUpdate";

export function AppUpdateBanner() {
  const say = useWords();
  const offered = useSyncExternalStore(appUpdate.subscribe, appUpdate.offered);
  if (!offered) return null;
  return <div className="app-update-banner" role="status">
    <span>{say("app.newVersion")}</span>
    <button type="button" onClick={() => appUpdate.reload()}>{say("app.reload")}</button>
    <button type="button" className="is-quiet" onClick={() => appUpdate.later()}>{say("app.later")}</button>
  </div>;
}
