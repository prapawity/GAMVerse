import { useState, type ReactNode } from "react";
import {
  MaintainerAccountSafety,
  type MaintainerAccount,
} from "../MaintainerAccountSafety";
import { MaintainerAuditPanel } from "../MaintainerAuditPanel";
import { Button, Choice } from "../kit";
import { roleWord } from "../maintainer/maintainerView";
import { useWords } from "../words/useWords";
import { MaintainerOfficeRow, type MaintainerOffice } from "../maintainer/MaintainerOfficeRow";
import {
  CountChip,
  LobbyCollectionFeedback,
  LobbyCollectionPagination,
  LobbyCollectionSearch,
} from "./LobbyCollectionControls";
import { DeletedOffices } from "./DeletedOffices";
import { OfficeIdChip } from "./OfficeIdChip";
import { useLobbyCollection } from "./useLobbyCollection";
import type { OfficeInvite } from "./acceptInvitation";

type Office = MaintainerOffice;
export type LobbyDirectoryProps = {
  createAction?: ReactNode;
  endpoint: string;
  username: string;
  maintainer: boolean;
  officesRevision: unknown;
  invitesRevision: unknown;
  busy: boolean;
  inviteToken: string | null;
  onEnter(office: Office): void;
  onManage(office: Office): void;
  onOfficesChanged(): void;
  onShareOffice(office: Office): void;
  onAccept(invite: OfficeInvite): void;
};
function OfficesPanel({ props }: { props: LobbyDirectoryProps }) {
  const say = useWords(),
    collection = useLobbyCollection<Office>(
      props.endpoint,
      "/offices",
      "offices",
      props.officesRevision,
    );
  return (
    <section className="mw-directory-content" aria-labelledby="offices-title">
      <div className="mw-collection-toolbar"><div className="mw-heading"><h2 id="offices-title">{say("maint.offices")}</h2><CountChip total={collection.total} /></div>
        <LobbyCollectionSearch label={say("maint.offices")} {...collection} />
        {props.createAction}
      </div>
      <LobbyCollectionFeedback {...collection} />
      {collection.known &&
        (collection.items.length === 0 ? (
          <p>
            {say(collection.search ? "maint.noResults" : "maint.emptyOffices")}
          </p>
        ) : (
          <ul className="mw-list">{collection.items.map((office) => <MaintainerOfficeRow key={office.id} office={office} busy={props.busy} onEnter={props.onEnter} onManage={props.onManage} onShareOffice={props.onShareOffice} />)}</ul>
        ))}
      <LobbyCollectionPagination label={say("maint.offices")} {...collection} />
      <DeletedOffices
        endpoint={props.endpoint}
        revision={props.officesRevision}
        onRestored={() => {
          collection.retry();
          props.onOfficesChanged();
        }}
      />
    </section>
  );
}
function InvitationsPanel({ props }: { props: LobbyDirectoryProps }) {
  const say = useWords(),
    collection = useLobbyCollection<OfficeInvite>(
      props.endpoint,
      "/office-invites",
      "invites",
      props.invitesRevision,
    );
  return (
    <section className="mw-directory-content" aria-labelledby="invites-title">
      <div className="mw-collection-toolbar"><div className="mw-heading">
        <h2 id="invites-title">{say("maint.invitations")}</h2>
        <CountChip total={collection.total} />
      </div>
      <LobbyCollectionSearch label={say("maint.invitations")} {...collection} />
      </div>
      <LobbyCollectionFeedback {...collection} />
      {collection.known &&
        (collection.items.length === 0 ? (
          <p>
            {say(collection.search ? "maint.noResults" : "maint.emptyInvites")}
          </p>
        ) : (
          <ul className="mw-list">
            {collection.items.map((invite) => (
              <li className="mw-office-row" key={invite.id}>
                <div className="mw-office-identity"><h3>{invite.officeName}</h3>
                <p>
                  {say("maint.invitedBy", {
                    name: invite.inviter,
                    role: roleWord(say, invite.role),
                  })}
                </p>
                <OfficeIdChip officeId={invite.officeId} compact /></div>
                <Button
                  icon="right"
                  word={say("lobby.accept")}
                  label={say("lobby.acceptName", { office: invite.officeName })}
                  busy={props.busy}
                  onPress={() => props.onAccept(invite)}
                />
              </li>
            ))}
          </ul>
        ))}
      {props.inviteToken && (
        <p role="status">{say("maint.processingInvite")}</p>
      )}
      <LobbyCollectionPagination
        label={say("maint.invitations")}
        {...collection}
      />
    </section>
  );
}
function AccountsPanel({ props }: { props: LobbyDirectoryProps }) {
  const say = useWords(),
    collection = useLobbyCollection<MaintainerAccount>(
      props.endpoint,
      "/api/maintainer/users",
      "users",
    );
  return (
    <MaintainerAccountSafety
      accounts={collection.items}
      total={collection.total}
      loading={collection.loading && !collection.known}
      loadError={collection.error}
      onRetry={collection.retry}
      collectionControls={
        <LobbyCollectionSearch label={say("maint.accounts")} {...collection} />
      }
      pagination={
        <LobbyCollectionPagination
          label={say("maint.accounts")}
          {...collection}
        />
      }
      endpoint={props.endpoint}
      currentUsername={props.username}
      onAccountUpdated={(updated) => {
        collection.setItems((current) =>
          current.map((account) =>
            account.username === updated.username ? updated : account,
          ),
        );
        collection.retry();
      }}
    />
  );
}
export function LobbyDirectory(props: LobbyDirectoryProps) {
  const say = useWords(),
    [tab, setTab] = useState<"offices" | "invitations" | "accounts" | "audit">(
      "offices",
    );
  const tabs = props.maintainer
    ? (["offices", "invitations", "accounts", "audit"] as const)
    : (["offices", "invitations"] as const);
  return (
    <div className="mw-directory mw-panel">
      <div className="mw-tabs">
        <Choice<"offices" | "invitations" | "accounts" | "audit">
          look="tabs"
          name={say("maint.directoryTabs")}
          value={tab}
          onChoose={setTab}
          answers={tabs.map((value) => ({
            value,
            word: value === "audit" ? say("maint.historyTab") : say(`maint.${value}`),
          }))}
        />
      </div>
      {tab === "offices" && <OfficesPanel props={props} />}
      {tab === "invitations" && <InvitationsPanel props={props} />}
      {props.maintainer && tab === "accounts" && (
        <AccountsPanel props={props} />
      )}
      {props.maintainer && tab === "audit" && (
        <MaintainerAuditPanel endpoint={props.endpoint} />
      )}
    </div>
  );
}
