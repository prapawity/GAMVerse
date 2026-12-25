import { useEffect, useState } from "react";
import { officeRequest, type DeletedOffice } from "./officeManagement";
import { EntryProblem } from "../entry/EntryPage";
import { plainText } from "../entry/plainRequest";
import { Button } from "../kit";
import { sayNow } from "../words/sayNow";
import { useDayWriter } from "../words/useDayWriter";
import { useWords } from "../words/useWords";

/** Deleted offices that can still be brought back. Shows nothing when there are none. */
export function DeletedOffices({ endpoint, revision, onRestored }: { endpoint: string; revision: unknown; onRestored(): void }) {
  const say = useWords(), write = useDayWriter();
  const [offices, setOffices] = useState<DeletedOffice[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    officeRequest<{ offices: DeletedOffice[] }>(`${endpoint}/offices/deleted`, { failure: "" })
      .then((result) => { if (active) setOffices(result.offices); }, () => { /* The list above shows its own error. */ });
    return () => { active = false; };
  }, [endpoint, revision]);
  const restore = async (office: DeletedOffice) => {
    setBusy(true); setError(null);
    try {
      await officeRequest(`${endpoint}/offices/${office.id}/restore`, { method: "POST", failure: sayNow("manage.notBack") });
      setOffices((current) => current.filter(({ id }) => id !== office.id));
      onRestored();
    } catch (cause) { setError(plainText(cause, sayNow("manage.notBack"))); }
    finally { setBusy(false); }
  };
  if (offices.length === 0) return null;
  return <section className="e-list" aria-labelledby="deleted-offices-title">
    <h2 id="deleted-offices-title">{say("manage.deleted")}</h2>
    {error && <EntryProblem text={error} />}
    <ul className="e-rows">{offices.map((office) => <li key={office.id} className="e-row">
      <div><strong>{office.name}</strong><small>{say("manage.owner", { name: office.ownerUsername })} · {say("manage.goneOn", { day: write.day(office.removedAt) })}</small></div>
      <Button icon="undo" word={say("manage.bringBack")} busy={busy} onPress={() => void restore(office)} />
    </li>)}</ul>
  </section>;
}
