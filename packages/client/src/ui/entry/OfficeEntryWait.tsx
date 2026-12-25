import { useEffect, useState } from "react";
import { CONNECTION_ACTION_LABEL, type ConnectionAction, type ConnectionStatus } from "../connection/connectionBannerView";
import type { ConnectionProblem } from "../connection/officeRejoin";
import { WaitPage } from "./EntryWait";
import { officeEntryView } from "./officeEntryView";
import { SLOW_AFTER_MS } from "./patientLoad";

/** Covers the office until the person is inside, because nothing in it works before. */
export function OfficeEntryWait({ name, status, problem, onAction }: { name: string; status: ConnectionStatus; problem: ConnectionProblem | null; onAction(action: ConnectionAction): void }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => { const timer = setTimeout(() => setSlow(true), SLOW_AFTER_MS); return () => clearTimeout(timer); }, []);
  const view = officeEntryView(name, status, problem, slow);
  return <WaitPage text={view.text} waiting={view.waiting} buttons={view.actions.length > 0 && view.actions.map((action, index) => <button key={action} type="button" className={index === 0 ? "is-main" : undefined} onClick={() => onAction(action)}>{CONNECTION_ACTION_LABEL[action]}</button>)} />;
}
