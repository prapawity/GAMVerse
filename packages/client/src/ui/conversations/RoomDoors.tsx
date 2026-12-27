import { useState } from "react";
import { speak } from "../frame/said";
import { Button, Icon, TextField } from "../kit";
import { useWords } from "../words/useWords";
import { admittedTransportNotice, DOOR_POLICY, KNOCK_STATE, remainingAccessTime } from "./conversationAccessPresentation";
import { privateActionEnabled, type PrivateZoneAction } from "./conversationAccessState";
import type { ConversationAccessModel } from "./useConversationAccess";

const NOTE_LETTERS = 160;
interface RoomDoorsProps { access: ConversationAccessModel; connected: boolean }

/** The door of any room: lock and unlock it, knock, let people in and end their visit. */
export function RoomDoors({ access, connected }: RoomDoorsProps) {
  const say = useWords(), { snapshot } = access;
  return <section className="calm-part" aria-busy={access.pending}><h3>{say("door.title")}</h3>
    <label className="editor-pick"><span>{say("door.room")}</span><select value={access.zoneId ?? ""} disabled={!connected} onChange={(event) => access.selectZone(event.target.value)}>
      <option value="">{say("door.choose")}</option>{access.zones.map((zone) => <option key={zone.id} value={zone.id}>{zone.name}</option>)}</select></label>
    {access.error && <p className="k-problem" role="alert"><Icon name="warn" />{access.error}</p>}
    {access.zoneId && !snapshot && !access.error && <p role="status">{say("door.loading")}</p>}
    {snapshot && <><Lock access={access} connected={connected} /><MyKnock access={access} connected={connected} /><Guests access={access} connected={connected} /></>}
    {access.zoneId && <Button icon="turn" word={say("door.again")} stopped={!connected || access.pending} onPress={access.sync} />}
    <p>{speak(say, DOOR_POLICY)}</p>
  </section>;
}

function Lock({ access, connected }: RoomDoorsProps) {
  const say = useWords(), [note, setNote] = useState(""), snapshot = access.snapshot!, { capabilities, locked } = snapshot, action: PrivateZoneAction = locked ? { action: "unlock" } : { action: "lock", ...(note.trim() ? { reason: note.trim() } : {}) };
  const press = () => { access.command(action); if (!locked) setNote(""); };
  return <>
    <p>{say(locked ? "door.locked" : "door.open")}{locked && snapshot.lockReason && ` · ${say("door.note", { text: snapshot.lockReason })}`}</p>
    {snapshot.transportState !== "ready" && <p role="status">{say(snapshot.transportState === "rotating" ? "door.soundRenews" : "door.soundGone")}</p>}
    {capabilities.lock && !locked && <TextField label={say("door.noteField")} value={note} maxLength={NOTE_LETTERS} onChange={setNote} />}
    {(capabilities.lock || capabilities.unlock) && <Button icon="lock" off={locked} word={say(locked ? "door.unlock" : "door.lock")} stopped={!connected || !privateActionEnabled(snapshot, action, access.pending, access.nowMs)} onPress={press} />}
    {capabilities.retryMedia && <Button icon="turn" word={say("door.soundAgain")} stopped={!connected || access.pending} onPress={() => access.command({ action: "retry-media" })} />}
  </>;
}

function MyKnock({ access, connected }: RoomDoorsProps) {
  const say = useWords(), snapshot = access.snapshot!, { ownKnock: own, leaseExpiresAtMs: visit, capabilities } = snapshot, over = own?.state === "pending" && own.expiresAtMs <= access.nowMs, notice = admittedTransportNotice(snapshot.access, snapshot.transportState);
  return <>
    {snapshot.access === "blocked" && <p>{say("door.blocked")}</p>}
    {own && <p role="status">{speak(say, KNOCK_STATE[over ? "expired" : own.state])}{own.state === "pending" && !over && ` · ${speak(say, remainingAccessTime(own.expiresAtMs, access.nowMs, "knock"))}`}</p>}
    {visit !== null && <p role="status">{visit <= access.nowMs ? speak(say, KNOCK_STATE.expired) : speak(say, remainingAccessTime(visit, access.nowMs, "guest"))}</p>}
    {notice && <p role="status">{speak(say, notice)}</p>}
    {capabilities.knock && <Button icon="hand" word={say("door.knock")} stopped={!connected || access.pending} onPress={() => access.command({ action: "knock" })} />}
    {capabilities.cancelKnock && <Button icon="close" word={say("door.stopKnock")} stopped={!connected || !privateActionEnabled(snapshot, { action: "cancel-knock" }, access.pending, access.nowMs)} onPress={() => access.command({ action: "cancel-knock" })} />}
  </>;
}

function Guests({ access, connected }: RoomDoorsProps) {
  const say = useWords(), snapshot = access.snapshot!, can = (action: PrivateZoneAction) => connected && privateActionEnabled(snapshot, action, access.pending, access.nowMs);
  const tool = (word: string, action: PrivateZoneAction, main = false) => <Button kind={action.action === "revoke" ? "danger" : main ? "main" : "quiet"} word={word} stopped={!can(action)} onPress={() => access.command(action)} />;
  return <>
    {snapshot.capabilities.admit && <><h3>{say("door.asking")}</h3>{snapshot.pendingKnocks.length === 0 ? <p>{say("door.noneAsking")}</p> : <ul className="calm-list">{snapshot.pendingKnocks.map((knock) => <li key={knock.id} className="calm-line">
      <span>{knock.displayName}<small>{speak(say, remainingAccessTime(knock.expiresAtMs, access.nowMs, "knock"))}</small></span>{tool(say("door.letIn"), { action: "admit", knockId: knock.id }, true)}{tool(say("door.notNow"), { action: "decline", knockId: knock.id })}</li>)}</ul>}</>}
    {snapshot.capabilities.revoke && snapshot.revocableGuests.length > 0 && <><h3>{say("door.guests")}</h3><ul className="calm-list">{snapshot.revocableGuests.map((guest) => <li key={guest.sessionId} className="calm-line">
      <span>{guest.displayName}<small>{speak(say, remainingAccessTime(guest.expiresAtMs, access.nowMs, "guest"))}</small></span>{tool(say("door.out"), { action: "revoke", targetSessionId: guest.sessionId })}</li>)}</ul></>}
  </>;
}
