import { useState } from "react";
import { normalizeDisplayName } from "@gammyverse/shared";
import { ACCOUNT_WORDS } from "../entry/account";
import { EntryCard, EntryProblem } from "../entry/EntryPage";
import { NameFields } from "../entry/NameFields";
import { NO_NAMES } from "../entry/nameEntry";
import { Button } from "../kit";
import { useWords } from "../words/useWords";
import { completeGoogleSignup } from "./googleSignupRequest";
import { capturePendingToken } from "./pendingSignupToken";

/** A whole new page, so that nothing of the unfinished account stays. */
const toSignIn = () => window.location.assign("/");
type GoogleSignupPageProps = { endpoint: string; onSignedIn(user: unknown): void };

export function GoogleSignupPage({ endpoint, onSignedIn }: GoogleSignupPageProps) {
  const say = useWords(), [token] = useState(() => capturePendingToken(window.location, window.history));
  const [names, setNames] = useState(NO_NAMES);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expired, setExpired] = useState(token === null);

  const submit = async () => {
    if (!token || busy) return;
    if (!normalizeDisplayName(names.displayName)) { setError(ACCOUNT_WORDS.nameMissing); return; }
    setBusy(true);
    setError(null);
    const result = await completeGoogleSignup(endpoint, token, names.username, names.displayName);
    setBusy(false);
    if (result.kind === "ok") { onSignedIn(result.user); return; }
    if (result.kind === "expired") setExpired(true);
    else setError(result.message);
  };

  if (expired) return <EntryCard title={say("google.expiredTitle")}><p role="alert">{say("google.expired")}</p><Button wide kind="main" word={say("who.toSignIn")} onPress={toSignIn} /></EntryCard>;
  return <EntryCard title={say("google.namesTitle")} sub={say("google.confirmed")} onSubmit={() => void submit()}>
    <NameFields entry={names} onChange={setNames} />
    {error && <EntryProblem text={error} />}
    <div className="e-buttons"><Button wide submit kind="main" busy={busy} word={say(busy ? "who.wait" : "who.register")} /><Button wide word={say("who.toSignIn")} onPress={toSignIn} /></div>
  </EntryCard>;
}
