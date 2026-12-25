import { useEffect, useState, type FormEvent } from "react";
import { DELETE_OFFICE_TEXT, memberActions, officeRequest, removalNotice, type ManagedMember, type ManagedOffice, type Stored } from "./officeManagement";
import { OfficeVersions } from "./OfficeVersions";
import "./ManageOffice.css";

interface ManageOfficeDialogProps {
  endpoint: string;
  office: ManagedOffice;
  username: string;
  onClose(): void;
  /** Name, owner or the person's own role changed. */
  onChange(office: ManagedOffice): void;
  /** The warning says that the office is deleted but people inside did not hear about it. */
  onDeleted(officeId: string, warning?: string): void;
  onInvited(): void;
}

/** Name, invitations, members, earlier versions and deletion of one office. The server checks every right itself. */
export function ManageOfficeDialog({ endpoint, office, username, onClose, onChange, onDeleted, onInvited }: ManageOfficeDialogProps) {
  const [name, setName] = useState(office.name);
  const [members, setMembers] = useState<ManagedMember[]>([]);
  const [invitee, setInvitee] = useState("");
  const [inviteRole, setInviteRole] = useState<"admin" | "user">("user");
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);
  const [newOwner, setNewOwner] = useState<string | null>(null);
  const [versionsOpen, setVersionsOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteName, setDeleteName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const base = `${endpoint}/offices/${office.id}`, leads = office.role === "owner" || office.role === "maintainer";
  const memberUrl = (member: ManagedMember) => `${base}/members/${encodeURIComponent(member.username)}`;

  useEffect(() => {
    let active = true;
    officeRequest<{ members?: ManagedMember[] }>(base, { failure: "Could not load office members." })
      .then((result) => { if (active) setMembers(result.members ?? []); }, (cause: Error) => { if (active) setError(cause.message); });
    return () => { active = false; };
  }, [base, office.ownerUsername]);

  const run = async (action: () => Promise<void>) => {
    setBusy(true); setError(null); setNotice(null);
    try { await action(); } catch (cause) { setError((cause as Error).message); }
    finally { setBusy(false); }
  };
  /** What happened, and that the open office did not hear about it, if so. */
  const tell = (text: string | null, { warning }: Stored) => setNotice([text, warning].filter(Boolean).join(" ") || null);
  const submit = (action: () => Promise<void>) => (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); void run(action); };
  const rename = async () => {
    const result = await officeRequest<{ name: string }>(base, { method: "PATCH", body: { name }, failure: "Could not update office." });
    onChange({ ...office, name: result.name });
  };
  const invite = async () => {
    const person = invitee.trim();
    const result = await officeRequest<{ invite: { token: string } }>(`${base}/invites`, { method: "POST", body: { username: person || undefined, role: inviteRole }, failure: "Could not create invite." });
    setInviteUrl(person ? null : `${window.location.origin}/join/${result.invite.token}`);
    if (person) { setNotice(`${person} is invited and sees it in the lobby.`); onInvited(); }
    setInvitee("");
  };
  const changeRole = async (member: ManagedMember, role: "admin" | "user") => {
    const result = await officeRequest<Stored>(memberUrl(member), { method: "PATCH", body: { role }, failure: "Could not update role." });
    setMembers((current) => current.map((item) => item.username === member.username ? { ...item, role } : item));
    tell(null, result);
  };
  const remove = async (member: ManagedMember) => {
    const result = await officeRequest<Stored & { revokedLinks: number }>(memberUrl(member), { method: "DELETE", failure: "Could not remove member." });
    setMembers((current) => current.filter((item) => item.username !== member.username));
    tell(removalNotice(member.username, result.revokedLinks), result);
  };
  const handOver = async (member: ManagedMember) => {
    const result = await officeRequest<Stored>(`${base}/owner`, { method: "POST", body: { username: member.username }, failure: "Could not change the owner." });
    setNewOwner(null);
    tell(`${member.username} owns this office now.`, result);
    onChange({ ...office, ownerUsername: member.username, role: office.role === "maintainer" ? "maintainer" : "admin" });
  };
  const deleteOffice = async () => {
    const { warning } = await officeRequest<Stored>(base, { method: "DELETE", failure: "Could not delete office." });
    onDeleted(office.id, warning);
  };

  return <div className="manager-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="manager-dialog" role="dialog" aria-modal="true" aria-labelledby="manager-title">
      <button className="manager-close" aria-label="Close" onClick={onClose}>×</button>
      <span className="eyebrow">OFFICE MANAGEMENT · {office.role.toUpperCase()}</span>
      <h2 id="manager-title">{office.name}</h2>
      <p className="manager-owner">Owner: {office.ownerUsername}</p>
      {leads && <form className="manager-name-form" onSubmit={submit(rename)}><input aria-label="Office name" value={name} onChange={(event) => setName(event.target.value)} minLength={2} maxLength={64} /><button className="lobby-button" type="submit" disabled={busy}>Save name</button></form>}
      <form className="manager-invite-form" onSubmit={submit(invite)}>
        <label><span className="eyebrow">INVITE BY USERNAME OR CREATE LINK</span><input value={invitee} onChange={(event) => setInvitee(event.target.value)} placeholder="Username (leave blank for one-time link)" maxLength={24} /></label>
        <select aria-label="Invited office role" value={inviteRole} onChange={(event) => setInviteRole(event.target.value as "admin" | "user")} disabled={!leads}>
          <option value="user">User</option><option value="admin">Admin</option>
        </select>
        <button className="lobby-button primary" type="submit" disabled={busy}>{invitee.trim() ? "Send invite" : "Create link"}</button>
      </form>
      {inviteUrl && <div className="invite-link-box"><code>{inviteUrl}</code><button className="lobby-button" onClick={() => void navigator.clipboard.writeText(inviteUrl)}>Copy link</button><small>One use · expires in 7 days</small></div>}
      {error && <p className="auth-error" role="alert">{error}</p>}
      {notice && <p className="manager-notice" role="status">{notice}</p>}
      <div className="manager-members-heading"><strong>Members</strong><span>{members.length}</span></div>
      <ul className="manager-member-list">{members.map((member) => {
        const can = memberActions(office.role, member);
        return <li key={member.username}><div><strong>{member.username}</strong><small>{member.role}</small></div>
          {newOwner === member.username ? <div className="manager-member-confirm">
            <p>Make {member.username} the owner? {office.ownerUsername === username ? "You become an admin, and" : `${office.ownerUsername} becomes an admin, and`} only the new owner or a maintainer can change this again.</p>
            <button className="lobby-button" disabled={busy} onClick={() => setNewOwner(null)}>Cancel</button><button className="lobby-button primary" disabled={busy} onClick={() => void run(() => handOver(member))}>Make owner</button>
          </div> : (can.changeRole || can.remove) && <div className="member-actions">
            {can.handOver && <button className="lobby-button" disabled={busy} onClick={() => setNewOwner(member.username)}>Make owner</button>}
            {can.changeRole && <button className="lobby-button" disabled={busy} onClick={() => void run(() => changeRole(member, member.role === "admin" ? "user" : "admin"))}>{member.role === "admin" ? "Make user" : "Make admin"}</button>}
            {can.remove && <button className="lobby-button danger" disabled={busy} onClick={() => void run(() => remove(member))}>Remove</button>}
          </div>}</li>;
      })}</ul>
      {versionsOpen ? <OfficeVersions endpoint={endpoint} officeId={office.id} /> : <section className="office-versions">
        <strong>Earlier versions</strong><p>Bring back furniture or a map that somebody changed or removed.</p>
        <div><button className="lobby-button" onClick={() => setVersionsOpen(true)}>Show earlier versions</button></div>
      </section>}
      {leads && <section className="office-delete-section">
        <div><strong>Delete office</strong><p>{DELETE_OFFICE_TEXT}</p></div>
        {!deleteOpen ? <button className="lobby-button danger" disabled={busy} onClick={() => { setDeleteName(""); setDeleteOpen(true); }}>Delete office</button> : <div className="office-delete-confirm">
          <p>Everybody inside has to leave. Type <strong>{office.name}</strong> to confirm.</p>
          <input aria-label="Type office name to confirm deletion" value={deleteName} onChange={(event) => setDeleteName(event.target.value)} autoComplete="off" />
          <div><button className="lobby-button" disabled={busy} onClick={() => setDeleteOpen(false)}>Cancel</button><button className="lobby-button danger office-delete-submit" disabled={busy || deleteName.trim() !== office.name} onClick={() => void run(deleteOffice)}>{busy ? "Deleting…" : "Delete office"}</button></div>
        </div>}
      </section>}
    </section>
  </div>;
}
