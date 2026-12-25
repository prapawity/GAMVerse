import { useId, useState, type FormEvent } from "react";
import { HELP_CONTACT_MAX_CHARACTERS } from "@gammyverse/shared";
import { whoCanHelp } from "./entry/newPassword";
import { plainText, requestJson } from "./entry/plainRequest";
import { EntryWaitLine } from "./entry/EntryWaitLine";
import { usePatientLoad } from "./entry/usePatientLoad";

const WORDS = {
  title: "Whom to ask for help", text: "People who cannot sign in read this. Write a name and a telephone number or a place.", label: "Name and how to reach this person",
  save: "Save", saving: "Saving…", saved: "Saved.", shown: "People read now:", notSaved: "Could not save this. Try again.", notLoaded: "Could not read this. Try again.", loading: "Reading…",
};

/** The contact on the page for a forgotten password. */
export function HelpContactForm({ endpoint }: { endpoint: string }) {
  const [saved, setSaved] = useState<string | null>(null), [draft, setDraft] = useState(""), [busy, setBusy] = useState(false), [message, setMessage] = useState<{ text: string; problem: boolean } | null>(null), id = useId();
  const loading = usePatientLoad("contact", (signal) => requestJson<{ helpContact?: string | null }>(`${endpoint}/auth/config`, { failure: WORDS.notLoaded, signal }), ({ helpContact }) => { setSaved(helpContact ?? null); setDraft(helpContact ?? ""); }, WORDS.notLoaded);
  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setMessage(null);
    try {
      const { helpContact } = await requestJson<{ helpContact: string | null }>(`${endpoint}/api/maintainer/help-contact`, { method: "PATCH", body: { contact: draft }, failure: WORDS.notSaved });
      setSaved(helpContact); setDraft(helpContact ?? ""); setMessage({ text: WORDS.saved, problem: false });
    } catch (cause) { setMessage({ text: plainText(cause, WORDS.notSaved), problem: true }); }
    finally { setBusy(false); }
  };
  return <section className="maintainer-feature-toggles" aria-labelledby={`${id}-title`}><h3 id={`${id}-title`}>{WORDS.title}</h3><p>{WORDS.text}</p>
    {loading.state.phase !== "done" ? <EntryWaitLine label={WORDS.loading} state={loading.state} onTryNow={loading.tryNow} /> : <form noValidate onSubmit={(event) => void save(event)}>
      <div className="entry-field"><label htmlFor={id}>{WORDS.label}</label><input id={id} maxLength={HELP_CONTACT_MAX_CHARACTERS} value={draft} onChange={(event) => { setDraft(event.target.value); setMessage(null); }} /></div>
      <p className="entry-note">{WORDS.shown} {whoCanHelp(saved)}</p>
      {message && <p className={message.problem ? "entry-problem" : "entry-note"} role={message.problem ? "alert" : "status"}>{message.text}</p>}
      <div className="entry-buttons"><button type="submit" className="is-main" disabled={busy}>{busy ? WORDS.saving : WORDS.save}</button></div>
    </form>}
  </section>;
}
