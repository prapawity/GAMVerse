import { useState, type ReactNode } from "react";
import type { EntryLink, InvitationView } from "@gammyverse/shared";
import { Button } from "../kit";
import { useWords } from "../words/useWords";
import { EntryCard } from "./EntryPage";
import { EntryWait } from "./EntryWait";
import { invitationSentence, readInvitationView } from "./invitation";
import { usePatientLoad } from "./usePatientLoad";

type Props = { endpoint: string; link: EntryLink; onSignIn(): void; children(sentence: string): ReactNode };

/** Asks about the link before anybody signs in or registers. A dead one says so at once. */
export function InvitationGate({ endpoint, link, onSignIn, children }: Props) {
  const say = useWords(), [invitation, setInvitation] = useState<InvitationView | null>(null);
  const looking = usePatientLoad(`${link.kind}/${link.token}`, (signal) => readInvitationView(endpoint, link, { signal }), setInvitation, say("invited.notChecked"));
  if (looking.state.phase !== "done" || !invitation) return <EntryWait label={say("invited.looking")} state={looking.state} onTryNow={looking.tryNow} />;
  return <InvitationAnswer invitation={invitation} onSignIn={onSignIn}>{children}</InvitationAnswer>;
}

/** A dead link gets no form, so that nobody makes an account for it. */
export function InvitationAnswer({ invitation, onSignIn, children }: Pick<Props, "onSignIn" | "children"> & { invitation: InvitationView }) {
  const say = useWords();
  if (invitation.valid) return children(invitationSentence(invitation));
  return <EntryCard title={say("invited.deadTitle")}><p role="alert">{say("invited.dead")}</p><Button wide kind="main" word={say("entry.signIn")} onPress={onSignIn} /></EntryCard>;
}
