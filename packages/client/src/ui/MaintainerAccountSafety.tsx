import { RecoveryQueue } from "./maintainer/RecoveryQueue";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { RESET_LINK_MINUTES } from "./entry/newPassword";
import { CountChip } from "./lobby/LobbyCollectionControls";
import { Button, Choice, Question } from "./kit";
import {
  accessChanges,
  accountChangeIsDangerous,
  accountProblem,
  makeResetLink,
  keepAccountSelection,
  readCurrentAccount,
  changeAccount,
  type AccountChange,
  type MaintainerAccount,
} from "./maintainerAccountActions";
import { maintainerGoogleAvailability } from "./maintainerGoogleActions";
import { accountWords, readableDate } from "./maintainer/maintainerView";
import { CalmDialog } from "./workspace/CalmDialog";
import { useWords } from "./words/useWords";
import type { PlainKey } from "./words/words";
import { useDayWriter } from "./words/useDayWriter";
import { serverText } from "./words/serverText";
export type { MaintainerAccount };
type Feedback = { problem: boolean; reason?: string } & ({ word: PlainKey } | { change: AccountChange; name: string });
type Props = {
  accounts: MaintainerAccount[];
  total?: number | null;
  collectionControls?: ReactNode;
  pagination?: ReactNode;
  loading?: boolean;
  loadError?: string | null;
  onRetry?(): void;
  endpoint: string;
  currentUsername: string;
  onAccountUpdated(account: MaintainerAccount): void;
};
export function MaintainerAccountSafety({
  accounts,
  total = accounts.length,
  collectionControls,
  pagination,
  loading = false,
  loadError = null,
  onRetry,
  endpoint,
  currentUsername,
  onAccountUpdated,
}: Props) {
  const say = useWords(),
    write = useDayWriter(),
    selection = useRef(0);
  const content = useRef<HTMLDivElement>(null),
    notice = useRef<HTMLDivElement>(null),
    saving = useRef(false),
    previousQuestion = useRef<AccountChange | null>(null);
  const [selected, setSelected] = useState<MaintainerAccount | null>(null),
    [part, setPart] = useState<"overview" | "signIn" | "rights">("overview");
  const [unverified, setUnverified] = useState<readonly string[]>([]);
  const [queueVersion, refreshQueue] = useState(0);
  const [resetUrl, setResetUrl] = useState<string | null>(null);
  const [question, setQuestion] = useState<AccountChange | null>(null),
    [busy, setBusy] = useState<"change" | "link" | "read" | null>(null),
    [feedback, setFeedback] = useState<Feedback | null>(null);
  useLayoutEffect(() => {
    const prior = previousQuestion.current;
    previousQuestion.current = question;
    const checked = feedback && "word" in feedback && feedback.word === "account.checkChange";
    if (question || (!prior && !checked)) return;
    if (notice.current) notice.current.focus();
    else if (prior) content.current?.querySelector<HTMLButtonElement>('button[name="' + prior + '"]')?.focus({ preventScroll: true });
  }, [question, feedback]);
  // An email or role change can remove this account from the current search. Keep the outcome visible until dismissed.
  useLayoutEffect(() => {
    setSelected((previous) => keepAccountSelection(previous, accounts));
  }, [accounts]);
  const select = (account: MaintainerAccount | null) => {
    if (saving.current) return;
    selection.current++;
    setResetUrl(null);
    setSelected(account);
    setQuestion(null);
    setFeedback(null);
    setPart("overview");
  };
  const recover = async (username: string): Promise<Feedback | null> => {
    setBusy("read");
    const current = await readCurrentAccount(endpoint, username);
    if (!current) {
      setUnverified((names) => (names.includes(username) ? names : [...names, username]));
      return null;
    }
    setUnverified((names) => names.filter((name) => name !== username));
    setSelected(current);
    onAccountUpdated(current);
    return { word: "account.checkChange", problem: true };
  };
  const run = async (kind: "change" | "link" | "read", action: () => Promise<Feedback | null>) => {
    if (saving.current) return;
    saving.current = true;
    const at = ++selection.current;
    setBusy(kind);
    setFeedback(null);
    try {
      const result = await action();
      if (selection.current === at) setFeedback(result);
    } catch (cause) {
      if (selection.current !== at) return;
      const problem = accountProblem(cause, kind === "link" ? "link" : "change");
      if (problem.refresh && selected && kind === "change") setFeedback(await recover(selected.username));
      else setFeedback({ ...problem, problem: true });
    } finally {
      saving.current = false;
      setBusy(null);
      if (selection.current === at) setQuestion(null);
    }
  };
  const change = (account: MaintainerAccount, wanted: AccountChange) =>
    run("change", async () => {
      const result = await changeAccount(endpoint, account, wanted);
      setSelected(result.account);
      onAccountUpdated(result.account);
      return result.warning
        ? {
            word: "maint.pending",
            problem: true,
            reason: result.reason,
          }
        : {
            change: wanted,
            name: account.username,
            problem: false,
          };
    });
  const makeLink = (name: string) =>
    run("link", async () => {
      // Requesting another link invalidates the one displayed, even if the answer is lost.
      setResetUrl(null);
      setResetUrl(await makeResetLink(endpoint, name, window.location.origin));
      refreshQueue(version => version + 1);
      return { word: "maint.linkReady", problem: false };
    });
  const copy = async (url: string) => {
    const at = selection.current;
    try {
      await navigator.clipboard.writeText(url);
      if (at === selection.current) setFeedback({ word: "maint.linkCopied", problem: false });
    } catch {
      if (at === selection.current) setFeedback({ word: "maint.copyFailed", problem: true });
    }
  };
  return (
    <section className="mw-panel" aria-labelledby="maintainer-accounts-title">
      <div className="mw-heading">
        <h2 id="maintainer-accounts-title">{say("maint.accounts")}</h2>
        <CountChip total={total} />
      </div>
      <RecoveryQueue endpoint={endpoint} version={queueVersion} open={async name => {
        const at = selection.current;
        const account = accounts.find(row => row.username === name) ?? await readCurrentAccount(endpoint, name);
        if (!account || at !== selection.current) return false;
        select(account);
        setPart("signIn");
        return true;
      }} />
      {collectionControls}
      {loading ? (
        <p role="status">{say("maint.loading")}</p>
      ) : loadError && !accounts.length ? (
        <div className="mw-feedback" role="alert">
          <p>{serverText(loadError)}</p>
          {onRetry && <Button word={say("maint.retry")} onPress={onRetry} />}
        </div>
      ) : !accounts.length ? (
        <p>{say("maint.noAccounts")}</p>
      ) : (
        <ul className="mw-list">
          {accounts.map((account) => (
            <li key={account.username}>
              <button
                type="button"
                className="k-btn is-quiet mw-account-row"
                aria-label={say("maint.manageAccount", {
                  name: account.username,
                })}
                onClick={() => select(account)}
              >
                <strong>{account.username}</strong>
                <span>{account.email || say("maint.noEmail")}</span>
                <span>
                  {say(account.suspendedAt ? "maint.paused" : "maint.active")} ·{" "}
                  {say(account.role === "maintainer" ? "maint.maintainerRole" : "maint.normalUser")}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {pagination}
      {loadError && accounts.length > 0 && (
        <p className="mw-feedback" role="alert">
          {serverText(loadError)}
        </p>
      )}
      {selected &&
        (() => {
          const account = selected,
            isSelf = account.username === currentUsername,
            availability = maintainerGoogleAvailability(account);
          const googleChanges: AccountChange[] = [
            ...(availability.canDisconnectGoogle ? ["google" as const] : []),
            ...(availability.canClearEmail ? ["email" as const] : []),
          ];
          const ask = (changes: AccountChange[]) =>
            question && changes.includes(question) ? (
              <Question
                question={accountWords(say, question, account.username).question}
                go={accountWords(say, question, account.username).action}
                stay={say("maint.cancel")}
                danger={accountChangeIsDangerous(question)}
                busy={busy !== null}
                onStay={() => {
                  if (!saving.current) setQuestion(null);
                }}
                onGo={() => void change(account, question)}
              />
            ) : (
              <div className="mw-actions">
                {changes.map((item) => (
                  <Button
                    key={item}
                    kind={accountChangeIsDangerous(item) ? "danger" : "quiet"}
                    name={item}
                    word={accountWords(say, item, account.username).action}
                    busy={busy !== null}
                    why={isSelf && !googleChanges.includes(item) ? say("maint.self") : undefined}
                    onPress={() => {
                      setFeedback(null);
                      setQuestion(item);
                    }}
                  />
                ))}
              </div>
            );
          return (
            <CalmDialog
              title={account.username}
              sub={say("maint.accountDetails")}
              width="wide"
              onClose={
                busy
                  ? undefined
                  : () => {
                      if (saving.current) return;
                      if (question) setQuestion(null);
                      else select(null);
                    }
              }
            >
              <div ref={content}>
                {unverified.includes(account.username) ? (
                  <div ref={notice} className="mw-feedback" role="alert" tabIndex={-1}>
                    <p>{say("maint.unverified")}</p>
                    <Button
                      word={say(busy === "read" ? "maint.loading" : "maint.readAccount")}
                      busy={busy !== null}
                      onPress={() => void run("read", () => recover(account.username))}
                    />
                  </div>
                ) : (
                  <>
                    <fieldset className="mw-tabs" disabled={busy !== null}>
                      <Choice
                        look="tabs"
                        name={say("maint.accountDetails")}
                        value={part}
                        onChoose={(value) => {
                          if (saving.current) return;
                          setPart(value);
                          setQuestion(null);
                        }}
                        answers={[
                          { value: "overview", word: say("maint.overview") },
                          { value: "signIn", word: say("maint.signIn") },
                          { value: "rights", word: say("maint.rights") },
                        ]}
                      />
                    </fieldset>
                    {busy && <p role="status">{say(busy === "read" ? "maint.loading" : "account.savingChange")}</p>}
                    {feedback && (
                      <div ref={notice} className="mw-feedback" tabIndex={-1} role={feedback.problem ? "alert" : "status"}>
                        <p>
                          {feedback.reason
                            ? serverText(feedback.reason)
                            : "change" in feedback
                              ? accountWords(say, feedback.change, feedback.name).done
                              : say(feedback.word)}
                        </p>
                      </div>
                    )}
                    {part === "overview" && (
                      <dl className="mw-details">
                        <div>
                          <dt>{say("maint.email")}</dt>
                          <dd>{account.email || say("maint.noEmail")}</dd>
                        </div>
                        {account.googleLinked && (
                          <div>
                            <dt>Google</dt>
                            <dd>
                              {say("maint.connectedGoogle", {
                                email: account.googleEmail ?? "",
                              })}
                            </dd>
                          </div>
                        )}
                        <div>
                          <dt>{say("maint.rights")}</dt>
                          <dd>{say(account.role === "maintainer" ? "maint.maintainerRole" : "maint.normalUser")}</dd>
                        </div>
                        <div>
                          <dt>{say("maint.account")}</dt>
                          <dd>
                            {account.suspendedAt
                              ? say("maint.pausedSince", {
                                  time: readableDate(account.suspendedAt, write.time, say),
                                })
                              : say("maint.active")}
                          </dd>
                        </div>
                        <div>
                          <dt>{say("maint.lastActive")}</dt>
                          <dd>{readableDate(account.lastActiveAt, write.time, say)}</dd>
                        </div>
                      </dl>
                    )}
                    {part === "signIn" && (
                      <>
                        <section className="calm-part">
                          <h3>{say("maint.linkTitle")}</h3>
                          <strong>{say("pass.verify")}</strong>
                          <p>
                            {say("maint.linkHelp", {
                              minutes: RESET_LINK_MINUTES,
                            })}
                          </p>
                          <Button
                            kind="main"
                            word={say(busy === "link" ? "maint.makingLink" : "maint.makeLink")}
                            busy={busy !== null}
                            onPress={() => void makeLink(account.username)}
                          />
                          {resetUrl && (
                            <div className="mw-feedback">
                              <code className="mw-link">{resetUrl}</code>
                              <Button icon="copy" word={say("maint.copy")} onPress={() => void copy(resetUrl)} />
                            </div>
                          )}
                        </section>
                        {googleChanges.length > 0 && (
                          <section className="calm-part">
                            <h3>{say("maint.google")}</h3>
                            {ask(googleChanges)}
                          </section>
                        )}
                      </>
                    )}
                    {part === "rights" && (
                      <section className="calm-part">
                        <h3>{say("maint.rights")}</h3>
                        {ask(accessChanges(account))}
                        {isSelf && <p>{say("maint.self")}</p>}
                      </section>
                    )}
                  </>
                )}
              </div>
            </CalmDialog>
          );
        })()}
    </section>
  );
}
