import { useLayoutEffect, useRef } from "react";
import { OFFICE_SHARE_LINK_TTL_DAYS } from "@gammyverse/shared";
import { Button, Choice, Icon, Pages, StateNote } from "../kit";
import { IconButton } from "../kit/IconButton";
import { useWords } from "../words/useWords";
import { useDayWriter } from "../words/useDayWriter";
import type { Invite, InviteActions, LinkKind, OfficeShareSnapshot } from "./officeShareLinks";
import { CalmDialog } from "./CalmDialog";

type Props = { state: Invite; actions: InviteActions };

export function MakeLink({ state, actions, main }: Props & { main: boolean }) {
  const say = useWords();
  if (state.error === "state.noRight") return null;
  const retry = state.error === "share.notLoaded" || state.error === "share.notMade" || state.error === "share.oneNotMade" || state.error === "invite.wait";
  const next = state.copiedId || state.manual !== null;
  return <Button wide kind={main ? "main" : "quiet"} icon={retry ? "turn" : "link"}
    word={say(retry ? "tryAgain" : next && state.kind === "once" ? "invite.next" : "invite.make")}
    busy={state.busy === "creating"} stopped={state.busy !== null}
    onPress={() => state.error === "share.notLoaded" ? actions.refreshLinks() : actions.makeLink()} />;
}

/** Same controls in the office panel and the lobby. Only the active list is paged. */
export function InviteContents({ state, actions, paged = false }: Props & { paged?: boolean }) {
  const say = useWords(), write = useDayWriter(), field = useRef<HTMLInputElement>(null);
  const { kind, manual, links, error, busy } = state;
  useLayoutEffect(() => {
    if (manual) { field.current?.focus(); field.current?.select(); }
  }, [manual]);
  if (error === "state.noRight") return <StateNote state="noRight" />;
  const rows = links.map(link => <div key={link.kind + link.id} className={paged ? "f-who f-link-row" : "calm-line"}>
    <span className={paged ? "f-grow" : undefined}><strong>{say(link.kind === "once" ? "share.one" : "share.many")}</strong>
      {!paged && <small>{say("share.made", { when: write.time(link.createdAt) })}</small>}
      <small>{say("share.until", { when: write.time(link.expiresAt) })}</small></span>
    <IconButton kind="danger" icon="close" word={say("share.closeLink")} busy={!!busy} onPress={() => actions.revokeLink(link.id, link.kind)} />
  </div>);
  return <>
    <div className="f-link-kind"><Choice<LinkKind> name={say("invite.who")} value={kind} onChoose={actions.chooseLink}
      answers={[{ value: "once", word: say("share.one") }, { value: "many", word: say("share.many") }]} /></div>
    {error && <p role="alert" className="k-problem"><Icon name="warn" />{say(error)}</p>}
    {manual ? <>
      <p role="status">{say("share.copySelf")}</p>
      <div className="calm-line"><div className="k-field"><input ref={field} data-first-focus className="calm-address" aria-label={say("share.link")} readOnly value={manual.url} onFocus={event => event.currentTarget.select()} /></div>
      <IconButton icon="copy" word={say("share.copy")} busy={busy === "copying"} stopped={!!busy} onPress={() => actions.copyLink()} /></div>
    </> : state.copiedId ? <strong role="status">{kind === "once" ? say("invite.copiedOnce") : say("invite.copiedMany", { days: OFFICE_SHARE_LINK_TTL_DAYS })}</strong>
      : state.closed ? <p role="status">{say("share.closed")}</p>
      : !error && <p>{say(kind === "once" ? "share.oneText" : "share.manyText", { days: OFFICE_SHARE_LINK_TTL_DAYS })}</p>}
    {links.length > 0 && <h3 className="f-heading">{say("share.open")}</h3>}
    {links.length === 0
      ? busy === "loading" ? <p role="status">{say("share.loading")}</p> : !error && <p>{say("share.none")}</p>
      : paged ? <Pages>{rows}</Pages> : <section className="calm-part">{rows}</section>}
  </>;
}

export function ShareOfficeDialog({ state, actions, onClose }: { state: OfficeShareSnapshot; actions: InviteActions; onClose(): void }) {
  const say = useWords();
  return <CalmDialog title={say("share.title")} sub={state.office?.name} onClose={onClose}
    foot={<MakeLink state={state} actions={actions} main />}>
    <InviteContents state={state} actions={actions} />
  </CalmDialog>;
}
