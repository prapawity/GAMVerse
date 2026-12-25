import { useEffect, useState } from "react";
import { officeRequest, versionsKeptText, versionOrigin, versionQuestion, versionTitle, type OfficeVersion, type Stored } from "./officeManagement";
import { plainText } from "../entry/plainRequest";
import { Button, Icon, StateNote } from "../kit";
import { sayNow } from "../words/sayNow";
import { useDayWriter } from "../words/useDayWriter";
import { useWords } from "../words/useWords";


/** Earlier furniture and maps of an office, and a button to bring one back. */
export function OfficeVersions({ endpoint, officeId }: { endpoint: string; officeId: string }) {
  const say = useWords(), write = useDayWriter();
  const [versions, setVersions] = useState<OfficeVersion[] | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    officeRequest<{ versions: OfficeVersion[] }>(`${endpoint}/offices/${officeId}/versions`, { failure: sayNow("manage.versionsFailed") })
      .then((result) => { if (active) setVersions(result.versions); }, (cause: unknown) => { if (active) setMessage({ text: plainText(cause, sayNow("manage.versionsFailed")), error: true }); });
    return () => { active = false; };
  }, [endpoint, officeId, revision]);
  const restore = async (version: OfficeVersion) => {
    setBusy(true); setMessage(null);
    try {
      const { warning } = await officeRequest<Stored>(`${endpoint}/offices/${officeId}/versions/${version.id}/restore`, { method: "POST", failure: sayNow("manage.versionFailed") });
      setMessage({ text: [sayNow("manage.isBack", { when: write.time(version.replacedAt) }), warning].filter(Boolean).join(" "), error: false });
      setChosen(null); setRevision((value) => value + 1);
    } catch (cause) { setMessage({ text: plainText(cause, sayNow("manage.versionFailed")), error: true }); }
    finally { setBusy(false); }
  };
  return <section className="calm-part"><h3>{say("manage.versions")}</h3><p>{versionsKeptText()}</p>
    {message && <p className={message.error ? "k-problem" : undefined} role={message.error ? "alert" : "status"}>{message.error && <Icon name="warn" />}{message.text}</p>}
    {versions === null ? !message && <StateNote state="loading" /> : versions.length === 0 ? <p>{say("manage.noVersions")}</p> : <ul className="calm-list is-long">{versions.map((version) => <li key={version.id}>
      <div className="calm-line"><span>{versionTitle(version)}<small>{versionOrigin(version, write.time(version.replacedAt))}</small></span>
        {chosen !== version.id && <Button icon="undo" word={say(version.setAside ? "manage.use" : "manage.bringBack")} stopped={busy} onPress={() => { setChosen(version.id); setMessage(null); }} />}</div>
      {chosen === version.id && <div className="calm-ask"><p>{versionQuestion(version)}</p>
        <Button wide word={say("cancel")} stopped={busy} onPress={() => setChosen(null)} /><Button wide kind="main" icon="undo" word={say(version.setAside ? "manage.use" : "manage.bringBack")} busy={busy} onPress={() => void restore(version)} /></div>}
    </li>)}</ul>}
  </section>;
}
