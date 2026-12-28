import { useState, type ReactNode } from "react";
import { EntryProblem } from "../entry/EntryPage";
import { WAIT_TEXT } from "../entry/waitText";
import { Button, Icon, SearchField, StateNote } from "../kit";
import { useWords } from "../words/useWords";
import { IconButton } from "../kit/IconButton";
import type { OfficeInvite } from "./acceptInvitation";
import { DeletedOffices } from "./DeletedOffices";
import { guideWasSeen, rememberGuideSeen } from "./guideSeen";
import { LobbyGuide } from "./LobbyGuide";
import { mayRunOffice, officeNumbers, pageCount, showsSearch, type OfficeRole } from "./lobbyRules";
import { useLobbyCollection } from "./useLobbyCollection";

type Office = { id: string; name: string; ownerUsername: string; role: OfficeRole };
interface OfficeLobbyProps {
  endpoint: string; username: string; officesRevision: unknown; invitesRevision: unknown; busy: boolean; error: string | null; /** Null: not known yet. */ creation: boolean | null;
  /** The guide is asked for by its button on top. */
  guide: boolean; onGuideClosed(): void;
  /** What stands above everything: a notice. */
  children?: ReactNode;
  onEnter(office: Office): void; onManage(office: Office): void; onShareOffice(office: Office): void; onOfficesChanged(): void; onAccept(invite: OfficeInvite): void; onCreate(): void;
}
type Collection<T = unknown> = Omit<ReturnType<typeof useLobbyCollection<T>>, "setItems">;

/** The offices of a person and the invitations that wait for an answer. */
export function OfficeLobby(props: OfficeLobbyProps) {
  const offices = useLobbyCollection<Office>(props.endpoint, "/offices", "offices", props.officesRevision);
  const invites = useLobbyCollection<OfficeInvite>(props.endpoint, "/office-invites", "invites", props.invitesRevision);
  return <LobbyPage {...props} offices={offices} invites={invites} />;
}

export function LobbyPage(props: OfficeLobbyProps & { offices: Collection<Office>; invites: Collection<OfficeInvite> }) {
  const say = useWords(), [seen, setSeen] = useState(() => guideWasSeen(props.username));
  const { offices, invites } = props;
  const empty = offices.total === 0 && !offices.search && invites.total === 0;
  const whyNot = props.creation === false ? say("lobby.creationOff") : props.creation === null ? say("lobby.creationUnknown") : undefined, numbers = officeNumbers(offices.items);
  const closeGuide = () => { rememberGuideSeen(props.username); setSeen(true); props.onGuideClosed(); };
  return <div className="e-lobby office-lobby">
    {props.children}
    {props.guide && <LobbyGuide canEnter={offices.items.length > 0} canCreate={props.creation === true} onClose={closeGuide} />}
    {props.error && <EntryProblem text={props.error} />}
    <Invitations invites={invites} busy={props.busy} onAccept={props.onAccept} />
    <section className="e-list" aria-labelledby="offices-title">
      <div className="e-list-head"><div className="office-lobby-heading"><h1 id="offices-title">{say("lobby.title")}</h1>{offices.known && <span className="office-lobby-count">{offices.total}</span>}</div>
        {showsSearch(offices.total, offices.search) && <div className="office-lobby-search"><SearchField label={say("lobby.search")} value={offices.search} onChange={offices.setSearch} /></div>}
        <Button kind={empty ? "main" : "quiet"} icon="plus" word={say("entry.newOffice")} why={whyNot} busy={props.busy} onPress={props.onCreate} />
      </div>

      <ListState list={offices} />
      {offices.total === 0 && (offices.search ? <StateNote state="empty" title={say("lobby.nothingFound")} text={say("lobby.nothingFoundHelp")} /> : <StateNote state="empty" title={say("lobby.none")} text={empty ? say("lobby.noneHelp") : undefined} />)}
      {offices.items.length > 0 && <ul className="office-lobby-cards">{offices.items.map((office) => <li key={office.id} className="office-lobby-card">
        <div className="office-lobby-card-head"><span className="office-lobby-emblem"><Icon name="office" size="m" /></span><div><h2>{office.name}</h2><p>{say(`manage.role.${office.role}`)}{office.role !== "owner" && ` · ${say("manage.owner", { name: office.ownerUsername })}`}{numbers.has(office.id) && ` · ${say("lobby.number", { id: numbers.get(office.id)! })}`}</p></div></div>
        <div className="office-lobby-card-actions">
          <Button kind="main" word={say("lobby.enter")} label={say("lobby.enterName", { office: office.name })} busy={props.busy} onPress={() => props.onEnter(office)} />
          {mayRunOffice(office.role) && <div className="office-lobby-tools"><IconButton icon="link" word={`${say("lobby.invite")} · ${office.name}`} busy={props.busy} onPress={() => props.onShareOffice(office)} /><IconButton icon="settings" word={`${say("office.run")} · ${office.name}`} busy={props.busy} onPress={() => props.onManage(office)} /></div>}
        </div>
      </li>)}</ul>}
      <Turner list={offices} />
    </section>
    {!seen && !props.guide && <details className="guide-intro">
      <summary>{say("guide.title")}</summary>
      <LobbyGuide canEnter={offices.items.length > 0} canCreate={props.creation === true} onClose={closeGuide} />
    </details>}
    <DeletedOffices endpoint={props.endpoint} revision={props.officesRevision} onRestored={() => { offices.retry(); props.onOfficesChanged(); }} />
  </div>;
}


/** Above the offices, because somebody waits for the answer. Without invitations there is nothing. */
function Invitations({ invites, busy, onAccept }: Pick<OfficeLobbyProps, "busy" | "onAccept"> & { invites: Collection<OfficeInvite> }) {
  const say = useWords();
  if (invites.items.length === 0 && !invites.error) return null;
  return <section className="e-list lobby-invitations" aria-labelledby="invites-title"><div className="office-lobby-heading"><h2 id="invites-title">{say("lobby.invitations")}</h2>{invites.known && <span className="office-lobby-count">{invites.total}</span>}</div>
    <ListState list={invites} automatic />
    <ul className="e-rows">{invites.items.map((invite) => <li key={invite.id} className="e-row is-new"><div><strong>{invite.officeName}</strong><small>{say("maint.invitedBy", { name: invite.inviter, role: say(`manage.role.${invite.role}`) })}</small></div>
      <div className="e-row-buttons"><Button kind="main" icon="tick" word={say("lobby.accept")} label={say("lobby.acceptName", { office: invite.officeName })} busy={busy} onPress={() => onAccept(invite)} /></div></li>)}</ul>
    <Turner list={invites} />
  </section>;
}

/** Loading, or that it failed. What is known stays on the page below it. */
function ListState({ list, automatic }: { list: Pick<Collection, "loading" | "error" | "known" | "retry">; automatic?: boolean }) {
  const say = useWords();
  if (list.error) {
    const text = [list.error, say(list.known ? "lobby.older" : "lobby.nothingLost"), WAIT_TEXT.again].join(" ");
    // Background refresh must not scroll the person away from a search field.
    return <div className="e-turner">
      {automatic ? <p className="k-problem e-problem" role="status"><Icon name="warn" />{text}</p> : <EntryProblem text={text} />}
      <Button icon="turn" word={say("tryAgain")} onPress={list.retry} />
    </div>;
  }
  return list.loading && !list.known ? <StateNote state="loading" /> : null;
}

function Turner({ list }: { list: Pick<Collection, "page" | "setPage" | "total" | "loading"> }) {
  const say = useWords(), pages = pageCount(list.total);
  if (pages === 1) return null;
  return <nav className="e-turner"><IconButton icon="left" word={say("pages.previous")} stopped={list.loading || list.page <= 1} onPress={() => list.setPage(list.page - 1)} /><p role="status">{say("pages.page", { page: list.page, all: pages })}</p>
    <IconButton icon="right" word={say("pages.next")} stopped={list.loading || list.page >= pages} onPress={() => list.setPage(list.page + 1)} /></nav>;
}
