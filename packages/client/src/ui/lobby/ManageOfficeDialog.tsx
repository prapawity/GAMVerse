import { OfficeVillagePanel, type VillagePanelHandle } from "../village/OfficeVillagePanel";
import type { VillageStatus } from "@gammyverse/shared";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { plainText } from "../entry/plainRequest";
import { Button, Choice, Icon, TextField } from "../kit";
import { IconButton } from "../kit/IconButton";
import { CalmDialog } from "../workspace/CalmDialog";
import { useWords } from "../words/useWords";
import { confirmsName, deleteOfficeText, insideText, memberActions, memberIdentity, officeRequest, removalNotice, type ManagedMember, type ManagedOffice, type Stored } from "./officeManagement";
import { OfficeVersions } from "./OfficeVersions";

const OFFICE_NAME_FEWEST = 2, OFFICE_NAME_LETTERS = 64, USERNAME_LETTERS = 24;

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
  onMapChanged?(): void;
  onLocate?(point: NonNullable<VillageStatus["placedProp"]>): void;
}

/** Name, invitations, members, earlier versions and deletion of one office. The server checks every right itself. */
export function ManageOfficeDialog({ endpoint, office, username, onClose, onChange, onDeleted, onInvited, onMapChanged, onLocate }: ManageOfficeDialogProps) {
  const say = useWords(), village = useRef<VillagePanelHandle>(null);
  const [name, setName] = useState(office.name);
  const [members, setMembers] = useState<ManagedMember[]>([]);
  const [invitee, setInvitee] = useState("");
  const [inviteRole, setInviteRole] = useState<"admin" | "user">("user");
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);
  /** The one question that waits for an answer. */
  const [question, setQuestion] = useState<{ username: string; about: "owner" | "remove" } | null>(null);
  const [versionsOpen, setVersionsOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteName, setDeleteName] = useState("");
  /** Undefined while it is asked, null when nobody could say it. */
  const [inside, setInside] = useState<string[] | null | undefined>(undefined);
  const deleteRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const base = `${endpoint}/offices/${office.id}`, leads = office.role === "owner" || office.role === "maintainer";
  const memberUrl = (member: ManagedMember) => `${base}/members/${encodeURIComponent(member.username)}`;

  useEffect(() => {
    let active = true;
    officeRequest<{ members?: ManagedMember[] }>(base, { failure: say("manage.notMembers") })
      .then((result) => { if (active) setMembers(result.members ?? []); }, (cause: unknown) => { if (active) setError(plainText(cause, say("manage.notMembers"))); });
    return () => { active = false; };
  }, [base, office.ownerUsername]); // The words of a failure are those of the moment.

  const run = async (action: () => Promise<void>) => {
    setBusy(true); setError(null); setNotice(null);
    try { await action(); } catch (cause) { setError(plainText(cause, say("manage.failed"))); }
    finally { setBusy(false); }
  };
  /** What happened, and that the open office did not hear about it, if so. */
  const tell = (text: string | null, { warning }: Stored) => setNotice([text, warning].filter(Boolean).join(" ") || null);
  const submit = (action: () => Promise<void>) => (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); void run(action); };
  const nameUnchangedOrInvalid = name.trim().length < OFFICE_NAME_FEWEST || name.trim() === office.name;
  const rename = async () => {
    if (nameUnchangedOrInvalid) return;
    const result = await officeRequest<{ name: string }>(base, { method: "PATCH", body: { name }, failure: say("manage.failed") });
    onChange({ ...office, name: result.name });
    setNotice(say("manage.nameSaved"));
  };
  const copyLink = (url: string) => { void Promise.resolve().then(() => navigator.clipboard.writeText(url)).then(() => setNotice(say("manage.linkCopied")), () => setNotice(say("manage.linkNotCopied"))); };
  const openDelete = () => {
    setDeleteName(""); setInside(undefined); setDeleteOpen(true);
    officeRequest<{ names?: string[] }>(`${base}/inside`, { failure: "" }).then(({ names }) => setInside(names ?? null), () => setInside(null));
  };
  useEffect(() => { if (!deleteOpen) return; deleteRef.current?.querySelector("input")?.focus({ preventScroll: true }); deleteRef.current?.scrollIntoView({ block: "end" }); }, [deleteOpen, inside]);
  const invite = async () => {
    const person = invitee.trim();
    const result = await officeRequest<{ invite: { token: string } }>(`${base}/invites`, { method: "POST", body: { username: person || undefined, role: inviteRole }, failure: say("manage.failed") });
    setInviteUrl(person ? null : `${window.location.origin}/join/${result.invite.token}`);
    if (person) { setNotice(say("manage.invited", { name: person })); onInvited(); }
    setInvitee("");
  };
  const changeRole = async (member: ManagedMember, role: "admin" | "user") => {
    const result = await officeRequest<Stored>(memberUrl(member), { method: "PATCH", body: { role }, failure: say("manage.failed") });
    setMembers((current) => current.map((item) => item.username === member.username ? { ...item, role } : item));
    tell(say(role === "admin" ? "manage.nowAdmin" : "manage.nowMember", { name: memberIdentity(member).label }), result);
  };
  const remove = async (member: ManagedMember) => {
    const result = await officeRequest<Stored & { revokedLinks: number }>(memberUrl(member), { method: "DELETE", failure: say("manage.failed") });
    setQuestion(null);
    setMembers((current) => current.filter((item) => item.username !== member.username));
    tell(removalNotice(memberIdentity(member).label, result.revokedLinks), result);
  };
  const handOver = async (member: ManagedMember) => {
    const result = await officeRequest<Stored>(`${base}/owner`, { method: "POST", body: { username: member.username }, failure: say("manage.failed") });
    setQuestion(null);
    tell(say("manage.nowOwner", { name: memberIdentity(member).label }), result);
    onChange({ ...office, ownerUsername: member.username, role: office.role === "maintainer" ? "maintainer" : "admin" });
  };
  const deleteOffice = async () => {
    const { warning } = await officeRequest<Stored>(base, { method: "DELETE", failure: say("manage.failed") });
    onDeleted(office.id, warning);
  };

  const roleWord = (role: ManagedOffice["role"]) => say(`manage.role.${role}`);
  const owner = memberIdentity(members.find(member => member.username === office.ownerUsername) ?? { username: office.ownerUsername }).label;
  return <CalmDialog title={office.name} sub={[office.role !== "owner" && roleWord(office.role), say("manage.owner", { name: owner })].filter(Boolean).join(" · ")} onClose={() => { if (!busy && !village.current?.beforeClose()) onClose(); }}>
    {error && <p className="k-problem" role="alert"><Icon name="warn" />{error}</p>}
    {notice && <p role="status">{notice}</p>}
    {leads && <form className="calm-line is-low" onSubmit={submit(rename)}><TextField label={say("manage.name")} value={name} maxLength={OFFICE_NAME_LETTERS} onChange={setName} /><IconButton submit icon="save" word={say("manage.saveName")} busy={busy} stopped={nameUnchangedOrInvalid} /></form>}
    <form className="calm-part" onSubmit={submit(invite)}><h3>{say("manage.invite")}</h3>
      <TextField label={say("manage.username")} hint={say("manage.usernameHint")} value={invitee} maxLength={USERNAME_LETTERS} autoComplete="off" onChange={setInvitee} />
      {leads && <Choice<"user" | "admin"> nameShown name={say("manage.inviteAs")} value={inviteRole} answers={[{ value: "user", word: roleWord("user") }, { value: "admin", word: roleWord("admin") }]} onChoose={setInviteRole} />}
      <Button submit wide kind="main" icon={invitee.trim() ? "send" : "link"} word={say(invitee.trim() ? "manage.sendInvite" : "manage.makeLink")} stopped={busy} />
      {inviteUrl && <><input className="calm-address" aria-label={say("share.link")} readOnly value={inviteUrl} onFocus={(event) => event.currentTarget.select()} /><div className="calm-line"><span>{say("manage.linkOnce")}</span><IconButton icon="copy" word={say("share.copy")} busy={busy} onPress={() => copyLink(inviteUrl)} /></div></>}
    </form>
    <section className="calm-part"><h3>{say("manage.members")} · {members.length}</h3>
      <ul className="calm-list is-long">{members.map((member) => {
        const can = memberActions(office.role, member), about = question?.username === member.username ? question.about : null, name = memberIdentity(member).label;
        return <li key={member.username}><div className="calm-line"><MemberName member={member} />
          {!about && <>
            {can.handOver && <Button word={say("manage.makeOwner")} stopped={busy} onPress={() => setQuestion({ username: member.username, about: "owner" })} />}
            {can.changeRole && <Button word={say(member.role === "admin" ? "manage.makeMember" : "manage.makeAdmin")} stopped={busy} onPress={() => void run(() => changeRole(member, member.role === "admin" ? "user" : "admin"))} />}
            {can.remove && <IconButton kind="danger" icon="trash" word={say("manage.remove")} busy={busy} onPress={() => setQuestion({ username: member.username, about: "remove" })} />}
          </>}</div>
          {about && <div className="calm-ask">
            <p>{about === "remove" ? say("manage.removeAsk", { name, office: office.name }) : office.ownerUsername === username ? say("manage.ownerAskMine", { name }) : say("manage.ownerAsk", { name, before: owner })}</p>
            <Button wide word={say("cancel")} stopped={busy} onPress={() => setQuestion(null)} />
            {about === "remove" ? <Button wide kind="danger" icon="trash" word={say("manage.remove")} stopped={busy} onPress={() => void run(() => remove(member))} /> : <Button wide kind="main" icon="tick" word={say("manage.makeOwner")} stopped={busy} onPress={() => void run(() => handOver(member))} />}
          </div>}</li>;
      })}</ul>
    </section>
    <OfficeVillagePanel ref={village} endpoint={endpoint} officeId={office.id} ownerUsername={office.ownerUsername} username={username} onChanged={() => onMapChanged?.()} onLocate={onLocate} />
    {versionsOpen ? <OfficeVersions endpoint={endpoint} officeId={office.id} /> : <section className="calm-part"><Button icon="clock" word={say("manage.showVersions")} onPress={() => setVersionsOpen(true)} /></section>}
    {leads && <section className="calm-part"><p>{deleteOfficeText()}</p>
      {!deleteOpen ? <Button kind="danger" icon="trash" word={say("manage.delete")} stopped={busy} onPress={openDelete} /> : <div className="calm-ask" ref={deleteRef}>
        <p role="status">{inside === undefined ? say("manage.lookingInside") : insideText(inside)}</p>
        <TextField label={say("manage.typeName", { name: office.name })} value={deleteName} autoComplete="off" onChange={setDeleteName} />
        <Button wide word={say("cancel")} stopped={busy} onPress={() => setDeleteOpen(false)} />
        <Button wide kind="danger" icon="trash" word={say("manage.deleteNow", { name: office.name })} busy={busy} stopped={!confirmsName(deleteName, office.name)} onPress={() => void run(deleteOffice)} />
      </div>}
    </section>}
  </CalmDialog>;
}

export function MemberName({ member }: { member: ManagedMember }) {
  const say = useWords(), { name, signIn } = memberIdentity(member);
  return <span>
    <strong>{name}</strong>
    {signIn && <small>{say("mine.signInName", { name: signIn })}</small>}
    <small>{say(`manage.role.${member.role}`)}</small>
  </span>;
}
