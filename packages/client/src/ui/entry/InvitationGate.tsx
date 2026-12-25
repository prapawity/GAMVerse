import { useState, type ReactNode } from "react";
import type { InvitationView } from "@gammyverse/shared";
import { BrandMark } from "../BrandMark";
import { EntryWait } from "./EntryWait";
import type { EntryLink } from "./entryNotice";
import { INVITATION_WORDS as WORDS, invitationSentence, readInvitationView } from "./invitation";
import { usePatientLoad } from "./usePatientLoad";

type Props = { endpoint: string; link: EntryLink; onSignIn(): void; children(sentence: string): ReactNode };

/** Asks about the link before anybody signs in or registers. A dead one says so at once. */
export function InvitationGate({ endpoint, link, onSignIn, children }: Props) {
  const [invitation, setInvitation] = useState<InvitationView | null>(null);
  const looking = usePatientLoad(`${link.kind}/${link.token}`, (signal) => readInvitationView(endpoint, link, { signal }), setInvitation, WORDS.notChecked);
  if (looking.state.phase !== "done" || !invitation) return <EntryWait label={WORDS.looking} state={looking.state} onTryNow={looking.tryNow} />;
  if (invitation.valid) return children(invitationSentence(invitation));
  return <section className="auth-card"><BrandMark /><h1>{WORDS.deadTitle}</h1><p role="alert">{WORDS.dead}</p>
    <button type="button" className="auth-submit" autoFocus onClick={onSignIn}>{WORDS.signIn}</button></section>;
}
