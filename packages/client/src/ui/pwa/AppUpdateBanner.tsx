import { useSyncExternalStore } from "react";
import { appUpdate } from "./appUpdate";

export function AppUpdateBanner() {
  const offered = useSyncExternalStore(appUpdate.subscribe, appUpdate.offered);
  if (!offered) return null;
  return <div className="app-update-banner" role="status">
    <span>A new version of GAMVerse is ready.</span>
    <button type="button" onClick={() => appUpdate.reload()}>Reload now</button>
    <button type="button" className="is-quiet" onClick={() => appUpdate.later()}>Later</button>
  </div>;
}
