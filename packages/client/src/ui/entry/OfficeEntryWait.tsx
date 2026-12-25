import { useEffect, useState } from "react";
import type { ConnectionAction, ConnectionStatus } from "../connection/connectionBannerView";
import type { ConnectionProblem } from "../connection/officeRejoin";
import { Button } from "../kit";
import { useWords } from "../words/useWords";
import type { PlainKey } from "../words/words";
import { WaitPage } from "./EntryWait";
import { officeEntryView } from "./officeEntryView";
import { SLOW_AFTER_MS } from "./patientLoad";

const ACTION_WORDS = { tryNow: "tryAgain", enterHere: "wait.enterHere", lobby: "wait.toOffices" } as const satisfies Record<ConnectionAction, PlainKey>;

/** Covers the office until the person is inside, because nothing in it works before. */
export function OfficeEntryWait({ name, status, problem, onAction }: { name: string; status: ConnectionStatus; problem: ConnectionProblem | null; onAction(action: ConnectionAction): void }) {
  const say = useWords(), [slow, setSlow] = useState(false);
  useEffect(() => { const timer = setTimeout(() => setSlow(true), SLOW_AFTER_MS); return () => clearTimeout(timer); }, []);
  const view = officeEntryView(name, status, problem, slow);
  return <WaitPage text={view.text} waiting={view.waiting} buttons={view.actions.length > 0 && view.actions.map((action, index) => <Button key={action} kind={index === 0 ? "main" : "quiet"} word={say(ACTION_WORDS[action])} onPress={() => onAction(action)} />)} />;
}
