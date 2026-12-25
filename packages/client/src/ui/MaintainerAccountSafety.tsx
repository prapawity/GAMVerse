import { useState, type ReactNode } from "react";
import { RESET_LINK_MINUTES } from "./entry/newPassword";
import { plainText } from "./entry/plainRequest";
import { Question } from "./entry/Question";
import { CountChip } from "./lobby/LobbyCollectionControls";
import { accessChanges, ACCOUNT_CHANGES, changeAccount, type AccountChange, type MaintainerAccount } from "./maintainerAccountActions";
import { maintainerGoogleAvailability } from "./maintainerGoogleActions";
import { WorkspaceDialog } from "./workspace/WorkspaceDialog";
import "./MaintainerAccountSafety.css";

export type { MaintainerAccount };
const WORDS = {
  failed: "This did not work. Nothing was changed. Try again.",
  linkTitle: "Link for a new password", linkText: `For somebody who forgot the password. The link works once and for ${RESET_LINK_MINUTES} minutes. A new link ends the one before.`,
  makeLink: "Make a link for a new password", makingLink: "Making the link…", linkReady: "The link is ready. Send it to this person only.", copyLink: "Copy link", linkCopied: "Link copied. Send it to this person only.", linkNotCopied: "Mark the link and copy it.",
  rights: "Rights and pause", ownAccount: "You cannot change these for your own account.",
};

function formatTimestamp(value: string | null) {
  if (!value) return "Never";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Unknown" : date.toLocaleString();
}

type MaintainerAccountSafetyProps = {
  accounts: MaintainerAccount[];
  total?: number | null;
  collectionControls?: ReactNode;
  pagination?: ReactNode;
  loading?: boolean;
  loadError?: string | null;
  onRetry?: () => void;
  endpoint: string;
  currentUsername: string;
  onAccountUpdated: (account: MaintainerAccount) => void;
  resetUrls?: Record<string, string>;
  onGenerateResetLink?: (username: string) => void | Promise<void>;
};

export function MaintainerAccountSafety({ accounts, total = accounts.length, collectionControls, pagination, loading = false, loadError = null, onRetry, endpoint, currentUsername, onAccountUpdated, resetUrls = {}, onGenerateResetLink }: MaintainerAccountSafetyProps) {
  const [selectedUsername, setSelectedUsername] = useState<string | null>(null);
  const [question, setQuestion] = useState<AccountChange | null>(null);
  const [busy, setBusy] = useState<"change" | "link" | null>(null);
  /** The latest state that the server confirmed, until the list was read again. */
  const [confirmed, setConfirmed] = useState<Record<string, MaintainerAccount>>({});
  const [feedback, setFeedback] = useState<{ text: string; problem: boolean } | null>(null);
  const select = (username: string | null) => { setSelectedUsername(username); setQuestion(null); setFeedback(null); };
  const run = async (kind: "change" | "link", action: () => Promise<{ text: string; problem: boolean }>) => {
    setBusy(kind); setFeedback(null);
    try { setFeedback(await action()); } catch (cause) { setFeedback({ text: plainText(cause, WORDS.failed), problem: true }); }
    finally { setBusy(null); setQuestion(null); }
  };
  const change = (account: MaintainerAccount, wanted: AccountChange) => run("change", async () => {
    const result = await changeAccount(endpoint, account, wanted);
    setConfirmed((current) => ({ ...current, [account.username]: result.account }));
    onAccountUpdated(result.account);
    return { text: result.text, problem: result.warning };
  });
  const makeLink = (username: string) => run("link", async () => { await onGenerateResetLink!(username); return { text: WORDS.linkReady, problem: false }; });
  const copyLink = (url: string) => { void Promise.resolve().then(() => navigator.clipboard.writeText(url)).then(() => setFeedback({ text: WORDS.linkCopied, problem: false }), () => setFeedback({ text: WORDS.linkNotCopied, problem: true })); };

  return <section className="lobby-panel maintainer-account-safety" aria-labelledby="maintainer-account-safety-title">
    <div className="card-heading">
      <div><span className="eyebrow">ACCOUNT ACCESS</span><h2 id="maintainer-account-safety-title">Accounts</h2></div>
      <CountChip total={total} />
    </div>
    <p className="empty-people">Open an account to make a link for a new password, to pause it or to change its rights.</p>
    {collectionControls}
    {loading ? <p className="empty-people" role="status">Loading platform accounts…</p> : loadError && accounts.length === 0 ? <div><p className="auth-error" role="alert">{loadError}</p>{onRetry && <button className="lobby-button" type="button" onClick={onRetry}>Retry</button>}</div> : accounts.length === 0 ? <p className="empty-people">No accounts found.</p> : <ul className="manager-member-list maintainer-account-safety-list">
      {accounts.map((listed) => {
        const account = confirmed[listed.username] ?? listed, { suspendedAt, role } = account;
        return <li key={account.username}>
          <button className="maintainer-account-card" type="button" onClick={() => select(account.username)} aria-label={`Manage account ${account.username}`}>
            <span className="maintainer-account-safety-info">
              <strong>{account.username}</strong>
              <small>{account.email || "No email"}</small>
            </span>
            <span className="maintainer-account-card-meta">
              <span className={`maintainer-account-status${suspendedAt ? " is-suspended" : ""}`}>{suspendedAt ? "Paused" : "Active"}</span>
              <small>{role === "maintainer" ? "Maintainer" : "User"}</small>
            </span>
            <span className="maintainer-account-card-open" aria-hidden="true">›</span>
          </button>
        </li>;
      })}
    </ul>}
    {pagination}
    {loadError && accounts.length > 0 && <p className="entry-problem" role="alert">{loadError}</p>}
    {selectedUsername && (() => {
      const listed = accounts.find((item) => item.username === selectedUsername);
      if (!listed) return null;
      const account = confirmed[listed.username] ?? listed, { suspendedAt, role } = account;
      const isSelf = account.username === currentUsername, resetUrl = resetUrls[account.username];
      const { canDisconnectGoogle, canClearEmail } = maintainerGoogleAvailability(account);
      const googleChanges: AccountChange[] = [...(canDisconnectGoogle ? ["google" as const] : []), ...(canClearEmail ? ["email" as const] : [])];
      const askFor = (changes: AccountChange[]) => question && changes.includes(question)
        ? <Question text={ACCOUNT_CHANGES[question].question(account.username)} action={ACCOUNT_CHANGES[question].action} danger={ACCOUNT_CHANGES[question].danger} busy={busy === "change"} onCancel={() => setQuestion(null)} onConfirm={() => void change(account, question)} />
        : <div className="maintainer-account-dialog-actions">{changes.map((item) => <button key={item} className="lobby-button quiet" type="button" disabled={busy !== null || isSelf && !googleChanges.includes(item)} onClick={() => { setFeedback(null); setQuestion(item); }}>{ACCOUNT_CHANGES[item].action}</button>)}</div>;
      return <WorkspaceDialog className="maintainer-account-dialog" labelledBy="maintainer-account-dialog-title" onClose={() => select(null)}>
        <header className="maintainer-account-dialog-header">
          <div><span className="eyebrow">ACCOUNT DETAILS</span><h2 id="maintainer-account-dialog-title">{account.username}</h2></div>
          <button className="lobby-button" type="button" onClick={() => select(null)} aria-label="Close account details">×</button>
        </header>
        <div className="maintainer-account-dialog-content">
          {onGenerateResetLink && <section className="maintainer-account-dialog-section" aria-labelledby="account-recovery-title">
            <h3 id="account-recovery-title">{WORDS.linkTitle}</h3>
            <p>{WORDS.linkText}</p>
            <button className="lobby-button primary" type="button" disabled={busy !== null} onClick={() => void makeLink(account.username)}>{busy === "link" ? WORDS.makingLink : WORDS.makeLink}</button>
            {resetUrl && <div className="invite-link-box account-reset-link maintainer-account-reset-link"><code>{resetUrl}</code><button className="lobby-button" type="button" onClick={() => copyLink(resetUrl)}>{WORDS.copyLink}</button></div>}
          </section>}
          {feedback && <p className={`maintainer-account-feedback${feedback.problem ? " is-error" : ""}`} role={feedback.problem ? "alert" : "status"}>{feedback.text}</p>}
          <section className="maintainer-account-dialog-section" aria-labelledby="account-overview-title">
            <h3 id="account-overview-title">Overview</h3>
            <dl className="maintainer-account-details">
              <div><dt>Email</dt><dd>{account.email || "No email"}</dd></div>
              {account.googleLinked && <div><dt>Google</dt><dd>Connected {account.googleEmail ?? ""}</dd></div>}
              <div><dt>Rights</dt><dd>{role === "maintainer" ? "Looks after GAMVerse" : "Normal member"}</dd></div>
              <div><dt>Account</dt><dd><span className={`maintainer-account-status${suspendedAt ? " is-suspended" : ""}`}>{suspendedAt ? `Paused since ${formatTimestamp(suspendedAt)}` : "Active"}</span></dd></div>
              <div><dt>Last active</dt><dd>{formatTimestamp(account.lastActiveAt)}</dd></div>
            </dl>
          </section>
          {googleChanges.length > 0 && <section className="maintainer-account-dialog-section" aria-labelledby="account-google-title">
            <h3 id="account-google-title">Google and email</h3>
            {askFor(googleChanges)}
          </section>}
          <section className="maintainer-account-dialog-section" aria-labelledby="account-access-title">
            <h3 id="account-access-title">{WORDS.rights}</h3>
            {askFor(accessChanges(account))}
            {isSelf && <small className="maintainer-account-note">{WORDS.ownAccount}</small>}
          </section>
        </div>
      </WorkspaceDialog>;
    })()}
  </section>;
}
