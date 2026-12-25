import { useEffect, useState } from "react";
import { officeRequest, type DeletedOffice } from "./officeManagement";
import { plainText } from "../entry/plainRequest";
import "./ManageOffice.css";

const NOT_BACK_LABEL = "Could not bring this office back. Try again.";

const DAY = new Intl.DateTimeFormat(undefined, { dateStyle: "long" });

/** Deleted offices that can still be brought back. Shows nothing when there are none. */
export function DeletedOffices({ endpoint, revision, onRestored }: { endpoint: string; revision: unknown; onRestored(): void }) {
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
      await officeRequest(`${endpoint}/offices/${office.id}/restore`, { method: "POST", failure: NOT_BACK_LABEL });
      setOffices((current) => current.filter(({ id }) => id !== office.id));
      onRestored();
    } catch (cause) { setError(plainText(cause, NOT_BACK_LABEL)); }
    finally { setBusy(false); }
  };
  if (offices.length === 0) return null;
  return <section className="deleted-offices" aria-labelledby="deleted-offices-title">
    <h3 id="deleted-offices-title">Recently deleted</h3>
    {error && <p className="auth-error" role="alert">{error}</p>}
    <ul>{offices.map((office) => <li key={office.id}>
      <div><strong>{office.name}</strong><small>Owner: {office.ownerUsername} · removed for good on {DAY.format(new Date(office.removedAt))}</small></div>
      <button type="button" className="lobby-button" disabled={busy} onClick={() => void restore(office)}>Bring back</button>
    </li>)}</ul>
  </section>;
}
