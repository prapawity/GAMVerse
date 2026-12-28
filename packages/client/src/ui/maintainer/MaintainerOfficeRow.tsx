import { mayRunOffice } from "../lobby/lobbyRules";
import { OfficeIdChip } from "../lobby/OfficeIdChip";
import { useWords } from "../words/useWords";
import { IconButton } from "../kit/IconButton";
import { roleWord } from "./maintainerView";

export type MaintainerOffice = { id: string; name: string; ownerUsername: string; role: "owner" | "admin" | "user" | "maintainer" };
type Props = { office: MaintainerOffice; busy: boolean; onEnter(office: MaintainerOffice): void; onManage(office: MaintainerOffice): void; onShareOffice(office: MaintainerOffice): void };

/** Administrative tools stay secondary to the name and the action to enter. */
export function MaintainerOfficeRow({ office, busy, onEnter, onManage, onShareOffice }: Props) {
  const say = useWords();
  return <li className="mw-office-row">
    <div className="mw-office-identity"><h3>{office.name}</h3><p>{say("maint.owner", { name: office.ownerUsername })} · {roleWord(say, office.role)}</p><OfficeIdChip officeId={office.id} compact /></div>
    <div className="mw-actions">
      <IconButton icon="right" word={say("lobby.enterName", { office: office.name })} busy={busy} onPress={() => onEnter(office)} />
      {mayRunOffice(office.role) && <>
        <IconButton icon="link" word={`${say("maint.invite")} · ${office.name}`} busy={busy} onPress={() => onShareOffice(office)} />
        <IconButton icon="settings" word={`${say("maint.manage")} · ${office.name}`} busy={busy} onPress={() => onManage(office)} />
      </>}
    </div>
  </li>;
}
