import { useState, type ReactNode } from "react";
import { EntryProblem } from "../entry/EntryPage";
import { WAIT_TEXT } from "../entry/waitText";
import { Button, SearchField, StateNote } from "../kit";
import { useWords } from "../words/useWords";
import { DeletedOffices } from "./DeletedOffices";
import { guideWasSeen, rememberGuideSeen } from "./guideSeen";
import { LobbyGuide } from "./LobbyGuide";
import { mayRunOffice, officeNumbers, pageCount, showsSearch, type OfficeRole } from "./lobbyRules";
import { useLobbyCollection } from "./useLobbyCollection";

type Office = { id: string; name: string; ownerUsername: string; role: OfficeRole };
type Invite = { id: string; officeId: string; officeName: string; inviter: string; role: "admin" | "user" };
interface OfficeLobbyProps {
  endpoint: string; username: string; officesRevision: unknown; invitesRevision: unknown; busy: boolean; error: string | null; /** Null: not known yet. */ creation: boolean | null;
  /** The guide is asked for by its button on top. */
  guide: boolean; onGuideClosed(): void;
  /** What stands above everything: a notice. */
  children?: ReactNode;
  onEnter(office: Office): void; onManage(office: Office): void; onShareOffice(office: Office): void; onOfficesChanged(): void; onAccept(inviteId: string): void; onCreate(): void;
}
type Collection = ReturnType<typeof useLobbyCollection>;

/** The offices of a person and the invitations that wait for an answer. */
export function OfficeLobby(props: OfficeLobbyProps) {
  const say = useWords(), [seen, setSeen] = useState(() => guideWasSeen(props.username)), offices = useLobbyCollection<Office>(props.endpoint, "/offices", "offices", props.officesRevision);
  const whyNot = props.creation === false ? say("lobby.creationOff") : props.creation === null ? say("lobby.creationUnknown") : undefined, numbers = officeNumbers(offices.items);
  const closeGuide = () => { rememberGuideSeen(props.username); setSeen(true); props.onGuideClosed(); };
  return <div className="e-lobby">
    {props.children}
    {(props.guide || !seen) && <LobbyGuide onClose={closeGuide} />}
    {props.error && <EntryProblem text={props.error} />}
    <Invitations {...props} />
    <section className="e-list" aria-labelledby="offices-title">
      <div className="e-list-head"><h1 id="offices-title">{say("lobby.title")}</h1><Button icon="plus" word={say("entry.newOffice")} why={whyNot} busy={props.busy} onPress={props.onCreate} /></div>
      {showsSearch(offices.total, offices.search) && <SearchField label={say("lobby.search")} value={offices.search} onChange={offices.setSearch} />}
      <ListState list={offices} />
      {offices.known && offices.items.length === 0 && (offices.search ? <StateNote state="empty" title={say("lobby.nothingFound")} text={say("lobby.nothingFoundHelp")} /> : <StateNote state="empty" title={say("lobby.none")} text={say("lobby.noneHelp")} />)}
      {offices.items.length > 0 && <ul className="e-rows">{offices.items.map((office) => <li key={office.id} className="e-row">
        <div><strong>{office.name}</strong><small>{say(`manage.role.${office.role}`)}{office.role !== "owner" && ` · ${say("manage.owner", { name: office.ownerUsername })}`}{numbers.has(office.id) && ` · ${say("lobby.number", { id: numbers.get(office.id)! })}`}</small></div>
        <div className="e-row-buttons">
          {mayRunOffice(office.role) && <><Button icon="people" word={say("lobby.invite")} busy={props.busy} onPress={() => props.onShareOffice(office)} /><Button icon="settings" word={say("office.run")} busy={props.busy} onPress={() => props.onManage(office)} /></>}
          <Button kind="main" icon="office" word={say("lobby.enter")} label={say("lobby.enterName", { office: office.name })} busy={props.busy} onPress={() => props.onEnter(office)} />
        </div>
      </li>)}</ul>}
      <Turner list={offices} />
    </section>
    <DeletedOffices endpoint={props.endpoint} revision={props.officesRevision} onRestored={() => { offices.retry(); props.onOfficesChanged(); }} />
  </div>;
}

/** Above the offices, because somebody waits for the answer. Without invitations there is nothing. */
function Invitations({ endpoint, invitesRevision, busy, onAccept }: OfficeLobbyProps) {
  const say = useWords(), invites = useLobbyCollection<Invite>(endpoint, "/office-invites", "invites", invitesRevision);
  if (invites.items.length === 0 && !invites.error) return null;
  return <section className="e-list" aria-labelledby="invites-title"><h2 id="invites-title">{say("lobby.invitations")}</h2>
    <ListState list={invites} />
    <ul className="e-rows">{invites.items.map((invite) => <li key={invite.id} className="e-row is-new"><div><strong>{invite.officeName}</strong><small>{say("lobby.invitedBy", { name: invite.inviter })}</small></div>
      <div className="e-row-buttons"><Button kind="main" icon="tick" word={say("lobby.accept")} label={say("lobby.acceptName", { office: invite.officeName })} busy={busy} onPress={() => onAccept(invite.id)} /></div></li>)}</ul>
    <Turner list={invites} />
  </section>;
}

/** Loading, or that it failed. What is known stays on the page below it. */
function ListState({ list }: { list: Pick<Collection, "loading" | "error" | "known" | "retry"> }) {
  const say = useWords();
  if (list.error) return <div className="e-turner"><EntryProblem text={[list.error, say(list.known ? "lobby.older" : "lobby.nothingLost"), WAIT_TEXT.again].join(" ")} /><Button icon="turn" word={say("tryAgain")} onPress={list.retry} /></div>;
  return list.loading && !list.known ? <StateNote state="loading" /> : null;
}

function Turner({ list }: { list: Pick<Collection, "page" | "setPage" | "total" | "loading"> }) {
  const say = useWords(), pages = pageCount(list.total);
  if (pages === 1) return null;
  return <nav className="e-turner"><Button icon="left" word={say("pages.previous")} stopped={list.loading || list.page <= 1} onPress={() => list.setPage(list.page - 1)} /><p role="status">{say("pages.page", { page: list.page, all: pages })}</p>
    <Button icon="right" word={say("pages.next")} stopped={list.loading || list.page >= pages} onPress={() => list.setPage(list.page + 1)} /></nav>;
}
