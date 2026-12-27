import { useRef, useState, type FormEvent } from "react";
import { HELP_CONTACT_MAX_CHARACTERS } from "@gammyverse/shared";
import { plainText, requestJson } from "./entry/plainRequest";
import { usePatientLoad } from "./entry/usePatientLoad";
import { Button, TextField } from "./kit";
import { contactDraftAfterSave, saveReadback } from "./maintainer/saveReadback";
import { useWords } from "./words/useWords";
import { sayNow } from "./words/sayNow";
import { serverText } from "./words/serverText";

type Contact = { helpContact: string | null };
type Message = {
  status: "saved" | "reread" | "refused" | "unknown";
  raw?: string;
};
export function HelpContactForm({ endpoint }: { endpoint: string }) {
  const say = useWords(),
    inFlight = useRef(false);
  const [saved, setSaved] = useState<string | null>(null),
    [draft, setDraft] = useState(""),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState<Message | null>(null);
  const read = (signal?: AbortSignal) =>
    requestJson<Contact>(`${endpoint}/auth/config`, {
      failure: sayNow("maint.loadFailed"),
      signal,
    });
  const loading = usePatientLoad(
    `${endpoint}:contact`,
    read,
    ({ helpContact }) => {
      setSaved(helpContact ?? null);
      setDraft(helpContact ?? "");
    },
    say("maint.loadFailed"),
  );
  const readCurrent = async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    try {
      setSaved((await read()).helpContact);
      setMessage({ status: "reread" });
    } catch (cause) {
      setMessage({
        status: "unknown",
        raw: plainText(cause, sayNow("maint.loadFailed")),
      });
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };
  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (inFlight.current || message?.status === "unknown") return;
    inFlight.current = true;
    setBusy(true);
    const submitted = draft;
    const result = await saveReadback(
      () =>
        requestJson<Contact>(`${endpoint}/api/maintainer/help-contact`, {
          method: "PATCH",
          body: { contact: submitted },
          failure: sayNow("maint.failed"),
        }),
      read,
    );
    if (result.status === "saved" || result.status === "reread") {
      setSaved(result.value.helpContact);
      setDraft((current) =>
        contactDraftAfterSave(
          current,
          submitted,
          result.value.helpContact,
          result.status,
        ),
      );
      setMessage({ status: result.status });
    } else
      setMessage({
        status: result.status,
        raw: plainText(result.error, sayNow("maint.failed")),
      });
    inFlight.current = false;
    setBusy(false);
  };
  return (
    <section className="mw-feature" aria-label={say("maint.helpTitle")}>
      <h3>{say("maint.helpTitle")}</h3>
      <p>{say("maint.helpText")}</p>
      {loading.state.phase !== "done" ? (
        <div
          className="mw-feedback"
          role={loading.state.phase === "trouble" ? "alert" : "status"}
        >
          <p>
            {loading.state.phase === "trouble"
              ? serverText(loading.state.text)
              : say("maint.loading")}
          </p>
          <Button
            word={say("maint.retry")}
            busy={loading.state.phase === "loading"}
            onPress={loading.tryNow}
          />
        </div>
      ) : (
        <form
          noValidate
          onSubmit={(event) => void save(event)}
          className="mw-feature"
        >
          <TextField
            label={say("maint.helpLabel")}
            maxLength={HELP_CONTACT_MAX_CHARACTERS}
            value={draft}
            onChange={setDraft}
          />
          {(saved || message?.status === "unknown") && <p>
            {say(
              message?.status === "unknown"
                ? "maint.lastReadContact"
                : "maint.helpShown",
            )}{" "}
            · {saved || say("maint.helpEmpty")}
          </p>}
          {message && (
            <div
              className="mw-feedback"
              role={message.status === "saved" ? "status" : "alert"}
            >
              <p>
                {message.status === "refused"
                  ? serverText(message.raw ?? say("maint.failed"))
                  : say(
                      message.status === "saved"
                        ? "maint.saved"
                        : message.status === "reread"
                          ? "maint.contactReadback"
                          : "maint.contactUnknown",
                    )}
              </p>
              {message.status === "unknown" && message.raw && (
                <p>{serverText(message.raw)}</p>
              )}
              {message.status === "unknown" && (
                <Button
                  word={say("maint.readCurrent")}
                  busy={busy}
                  onPress={() => void readCurrent()}
                />
              )}
            </div>
          )}
          <div className="mw-actions">
            <Button
              submit
              kind="main"
              word={say("maint.save")}
              busy={busy}
              why={
                message?.status === "unknown"
                  ? say("maint.contactUnknown")
                  : undefined
              }
            />
          </div>
        </form>
      )}
    </section>
  );
}
