import { useState } from "react";
import type { OfficeConnection } from "../../connection/officeConnection";
import { Button, Icon, SearchField, StateNote } from "../kit";
import { useWords } from "../words/useWords";
import { CalmDialog } from "./CalmDialog";
import { useDeskManager } from "./useDeskManager";
import type { DeskManagerContext } from "./deskManager";
import { deskManagerMembers, deskManagerRows, deskOwnerDisplayName, vacantDeskIntent, type DeskManagerIntent } from "./deskManagerState";

export interface DeskManagerDialogProps { context: DeskManagerContext; officeName: string; room?: OfficeConnection | null; onClose(): void; onChanged?(): void }
/** Who has which desk. A desk with an owner is never taken over: it has to be given back first. */
export function DeskManagerDialog({ context, officeName, room, onClose, onChanged }: DeskManagerDialogProps) {
  const say = useWords(), manager = useDeskManager(context, room), { snapshot } = manager, [findDesk, setFindDesk] = useState(""), [findPerson, setFindPerson] = useState(""), [username, setUsername] = useState("");
  const members = snapshot ? deskManagerMembers(snapshot, findPerson) : [], chosen = members.find((member) => member.username === username)?.username ?? null, desks = snapshot ? deskManagerRows(snapshot, findDesk) : [];
  const waiting = manager.loading || manager.pendingDeskId !== null, stopped = waiting || manager.needsReload;
  const submit = async (intent: DeskManagerIntent) => { if (await manager.submit(intent)) onChanged?.(); };
  const state = manager.saved ? say(manager.saved.realtimeSync === "pending" ? "desks.savedPending" : "desks.saved") : snapshot?.realtimeSync === "pending" ? say("desks.pending") : null;
  return <CalmDialog title={say("desks.title")} sub={officeName} onClose={onClose}>
    <p>{say("desks.help")}</p>
    {manager.error && <p className="k-problem" role="alert"><Icon name="warn" />{manager.error}</p>}
    {state && <p role="status">{state}</p>}
    {manager.needsReload && <p>{say("desks.changed")}</p>}
    {(manager.needsReload || manager.error || state) && <Button icon="turn" word={say("desks.reload")} stopped={waiting} onPress={() => void manager.refresh()} />}
    {!snapshot ? manager.loading && <StateNote state="loading" title={say("desks.loading")} /> : <>
      <SearchField label={say("desks.findPerson")} value={findPerson} onChange={setFindPerson} />
      <label className="editor-pick"><span>{say("desks.person")}</span><select disabled={stopped} value={chosen ?? ""} onChange={(event) => setUsername(event.target.value)}>
        <option value="">{say("desks.choosePerson")}</option>{members.map((member) => <option key={member.username} value={member.username}>{snapshot.desks.some((desk) => desk.ownerUsername === member.username) ? say("desks.hasOne", { name: member.displayName }) : member.displayName}</option>)}</select></label>
      <SearchField label={say("desks.findDesk")} value={findDesk} onChange={setFindDesk} />
      {desks.length === 0 ? <p>{say(snapshot.desks.length === 0 ? "desks.none" : "desks.notFound")}</p> : <ul className="calm-list">{desks.map((desk) => {
        const intent = chosen ? vacantDeskIntent(snapshot, desk.id, chosen) : null, busy = manager.pendingDeskId === desk.id;
        return <li key={desk.id} className="calm-line" aria-busy={busy}><span>{desk.name}<small>{deskOwnerDisplayName(snapshot, desk) ?? say("desks.free")}</small></span>
          {desk.ownerUsername !== null ? <Button kind="danger" icon="undo" word={say("desks.takeBack")} busy={busy} stopped={stopped} onPress={() => void submit({ action: "unassign", deskId: desk.id })} />
            : <Button icon="desk" word={say(intent?.action === "move" ? "desks.move" : "desks.give")} busy={busy} stopped={stopped || !intent} onPress={() => { if (intent) void submit(intent); }} />}</li>;
      })}</ul>}
    </>}
  </CalmDialog>;
}
