import { useCallback, useEffect, useState, type FormEvent } from "react";
import { errorFromBody, parseGoogleStatus, mapSetPasswordResponse, parseLinkUrl, signInMethodsView, validateNewPassword, type GoogleStatus } from "./signInMethodsView";
import { ACCOUNT_WORDS } from "../entry/account";
import { EntryProblem } from "../entry/EntryPage";
import { PasswordField } from "../entry/PasswordField";
import { plainText } from "../entry/plainRequest";
import { Button } from "../kit";
import { sayNow } from "../words/sayNow";
import { useWords } from "../words/useWords";

type Props = { onPassword(): void; endpoint: string; notice?: string | null; initialError?: string | null; onReauth?: (message: string) => void; onStatus?: (status: GoogleStatus | null) => void };

async function readBody(response: Response): Promise<unknown> { try { return await response.json(); } catch { return null; } }

/** Part of the settings: connect/disconnect Google and set a first password. */
export function SignInMethods({ onPassword, endpoint, notice = null, initialError = null, onStatus, onReauth }: Props) {
  const say = useWords(), [status, setStatus] = useState<GoogleStatus | null>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  const [info, setInfo] = useState<string | null>(notice);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [asking, setAsking] = useState(false);

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const response = await fetch(`${endpoint}/auth/google/status`, { signal, credentials: "include", cache: "no-store" });
      const parsed = response.ok ? parseGoogleStatus(await readBody(response)) : null;
      if (signal?.aborted) return;
      setStatus(parsed); onStatus?.(parsed);
    } catch { if (signal?.aborted) return; setStatus(null); onStatus?.(null); }
  }, [endpoint, onStatus]);
  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const feedback = <>{info && <p role="status">{info}</p>}{error && <EntryProblem text={error} />}</>;
  if (status === undefined) return <>{feedback}<p role="status">{say("mine.loading")}</p></>;
  if (!status) return <>{feedback}<p role="alert">{say("mine.unavailable")}</p>
    <Button word={say("tryAgain")} onPress={() => { setStatus(undefined); void load(); }} /></>;
  const passwordAction = status.hasPassword && <Button wide="start" icon="lock" word={say("pass.change")} onPress={onPassword} />;
  const view = signInMethodsView(status);
  if (!view.visible) return <>{feedback}{passwordAction}</>;

  const run = async (action: () => Promise<void>, fallback: string) => {
    setBusy(true); setError(null); setInfo(null);
    try { await action(); } catch (cause) { setError(plainText(cause, fallback)); }
    finally { setBusy(false); }
  };
  const connect = () => run(async () => {
    const response = await fetch(`${endpoint}/auth/google/link`, { method: "POST", credentials: "include" });
    const body = await readBody(response);
    const url = response.ok ? parseLinkUrl(body) : null;
    if (!url) throw new Error(errorFromBody(body, sayNow("google.notStarted")));
    window.location.assign(url);
  }, sayNow("google.notStarted"));
  const disconnect = () => run(async () => {
    const response = await fetch(`${endpoint}/auth/google`, { method: "DELETE", credentials: "include" });
    if (!response.ok) throw new Error(errorFromBody(await readBody(response), sayNow("google.notStopped")));
    setAsking(false); setInfo(sayNow("google.disconnected")); await load();
  }, sayNow("google.notStopped"));
  const setInitialPassword = (event: FormEvent) => {
    event.preventDefault();
    const invalid = validateNewPassword(password, confirm);
    if (invalid) { setError(invalid); return; }
    void run(async () => {
      const response = await fetch(`${endpoint}/auth/password/set`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ newPassword: password }) });
      const outcome = mapSetPasswordResponse(response.status, await readBody(response));
      if (outcome.kind === "error") throw new Error(outcome.message);
      setPassword(""); setConfirm("");
      if (outcome.kind === "reauth") { onReauth?.(outcome.message); setInfo(outcome.message); return; }
      setPassword(""); setConfirm(""); setInfo(sayNow("google.passwordSet")); await load();
    }, sayNow("google.passwordNotSet"));
  };

  return <>
    {feedback}
    {passwordAction}
    <p>{status?.linked ? view.email ? say("google.connectedAs", { email: view.email }) : say("google.connected") : say("google.notConnected")}</p>
    {view.canConnect && <Button wide icon="link" word={say("google.connect")} busy={busy} onPress={() => void connect()} />}
    {status?.linked && !asking && <Button wide kind="danger" icon="line" word={say("google.disconnect")} why={view.disconnectHint ?? undefined} busy={busy} onPress={() => setAsking(true)} />}
    {asking && <div className="calm-ask" role="group"><p>{say("google.disconnectAsk")}</p>
      <div className="calm-line"><Button word={say("cancel")} busy={busy} onPress={() => setAsking(false)} /><Button kind="danger" word={say("google.disconnect")} busy={busy} onPress={() => void disconnect()} /></div></div>}
    {view.showSetPassword && <form className="calm-part calm-form" noValidate onSubmit={setInitialPassword}>
      <PasswordField label={say("pass.next")} help={ACCOUNT_WORDS.passwordRule} autoComplete="new-password" value={password} onChange={setPassword} />
      <PasswordField label={say("pass.again")} autoComplete="new-password" value={confirm} onChange={setConfirm} />
      <Button wide submit kind="main" icon="save" word={say("google.setPassword")} busy={busy} />
    </form>}
  </>;
}
