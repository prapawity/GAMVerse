import { CONNECTION_ACTION_LABEL, connectionBannerView, type ConnectionAction, type ConnectionStatus } from "./connectionBannerView";
import { useWords } from "../words/useWords";
import type { ConnectionProblem } from "./officeRejoin";
import { useVoiceWhileLost } from "./voiceWhileLost";

/** Always in the page, so that a screen reader hears the text when it appears. */
export function ConnectionBanner({ status, problem, heard, onAction }: { status: ConnectionStatus; problem: ConnectionProblem | null; /** Voice still gets through. */ heard: boolean; onAction(action: ConnectionAction): void }) {
  const view = connectionBannerView(status, problem, useVoiceWhileLost(status !== "connected", heard), useWords());
  return <div className="connection-banner-slot" role="status" aria-live="polite">
    {view && <div className={`connection-banner${view.waiting ? "" : " is-stopped"}`}>
      {view.waiting && <span className="connection-banner-spinner" aria-hidden="true" />}
      <span>{view.text}</span>
      {view.actions.map(action => <button key={action} type="button" onClick={() => onAction(action)}>{CONNECTION_ACTION_LABEL[action]}</button>)}
    </div>}
  </div>;
}
