import { useEffect, useState } from "react";
import { officeRequest, VERSIONS_KEPT_TEXT, versionOrigin, versionQuestion, versionTitle, type OfficeVersion, type Stored } from "./officeManagement";
import { plainText } from "../entry/plainRequest";

const NOT_LOADED_LABEL = "Could not load the earlier versions. Try again.";
const NOT_RESTORED_LABEL = "Could not bring this version back. Try again.";
const TIME = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

/** Earlier furniture and maps of an office, and a button to bring one back. */
export function OfficeVersions({ endpoint, officeId }: { endpoint: string; officeId: string }) {
  const [versions, setVersions] = useState<OfficeVersion[] | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    officeRequest<{ versions: OfficeVersion[] }>(`${endpoint}/offices/${officeId}/versions`, { failure: NOT_LOADED_LABEL })
      .then((result) => { if (active) setVersions(result.versions); }, (cause: unknown) => { if (active) setMessage({ text: plainText(cause, NOT_LOADED_LABEL), error: true }); });
    return () => { active = false; };
  }, [endpoint, officeId, revision]);
  const restore = async (version: OfficeVersion) => {
    setBusy(true); setMessage(null);
    try {
      const { warning } = await officeRequest<Stored>(`${endpoint}/offices/${officeId}/versions/${version.id}/restore`, { method: "POST", failure: NOT_RESTORED_LABEL });
      setMessage({ text: `${version.kind === "props" ? "The furniture" : "The map"} of ${TIME.format(new Date(version.replacedAt))} ${version.setAside ? "is used now" : "is back"}.${warning ? ` ${warning}` : ""}`, error: false });
      setChosen(null); setRevision((value) => value + 1);
    } catch (cause) { setMessage({ text: plainText(cause, NOT_RESTORED_LABEL), error: true }); }
    finally { setBusy(false); }
  };
  return <section className="office-versions" aria-labelledby="office-versions-title">
    <strong id="office-versions-title">Earlier versions</strong>
    <p>{VERSIONS_KEPT_TEXT}</p>
    {message && <p className={message.error ? "auth-error" : "manager-notice"} role={message.error ? "alert" : "status"}>{message.text}</p>}
    {versions === null ? !message && <p role="status">Loading…</p> : versions.length === 0 ? <p>Nothing has been changed yet.</p> : <ul>{versions.map((version) => <li key={version.id}>
      <div><strong>{versionTitle(version)}</strong><small>{versionOrigin(version, TIME.format(new Date(version.replacedAt)))}</small></div>
      {chosen !== version.id ? <button type="button" className="lobby-button" disabled={busy} onClick={() => { setChosen(version.id); setMessage(null); }}>{version.setAside ? "Use it" : "Restore"}</button>
        : <div className="office-version-confirm"><p>{versionQuestion(version)}</p><button type="button" className="lobby-button" disabled={busy} onClick={() => setChosen(null)}>Cancel</button><button type="button" className="lobby-button primary" disabled={busy} onClick={() => void restore(version)}>{busy ? "Restoring…" : version.setAside ? "Use this version" : "Restore this version"}</button></div>}
    </li>)}</ul>}
  </section>;
}
