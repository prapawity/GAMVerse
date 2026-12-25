import { useState } from "react";
import { OFFICE_SHARE_LINK_TTL_DAYS } from "@gammyverse/shared";
import { Button, Choice, Icon, StateNote } from "../kit";
import { useWords } from "../words/useWords";
import { useDayWriter } from "../words/useDayWriter";
import type { OfficeShareSnapshot } from "./officeShareLinks";
import { CalmDialog } from "./CalmDialog";

export type ShareOfficeDialogProps = {
  state: OfficeShareSnapshot; onClose(): void; onCreate(): void; onCreateOneTime(): void; onCopy(): void; onCopyOneTime(): void; onRevoke(id: string): void; onRefresh(): void;
};
/** A link for many people or for one, and the links that work now. */
export function ShareOfficeDialog({ state, onClose, onCreate, onCreateOneTime, onCopy, onCopyOneTime, onRevoke, onRefresh }: ShareOfficeDialogProps) {
  const say = useWords(), write = useDayWriter(), [kind, setKind] = useState<"many" | "one">("many"), many = kind === "many", waiting = state.busy !== null, url = many ? state.url : state.oneTimeUrl;
  return <CalmDialog title={say("share.title")} sub={state.office?.name} onClose={onClose}>
    <Choice<"many" | "one"> name={say("share.kind")} value={kind} answers={[{ value: "many", word: say("share.many") }, { value: "one", word: say("share.one") }]} onChoose={setKind} />
    <p>{say(many ? "share.manyText" : "share.oneText", { days: OFFICE_SHARE_LINK_TTL_DAYS })}</p>
    {url && <input className="calm-address" aria-label={say("share.link")} readOnly value={url} onFocus={(event) => event.currentTarget.select()} />}
    {url && <Button wide kind="main" icon="copy" word={say("share.copy")} stopped={waiting} onPress={many ? onCopy : onCopyOneTime} />}
    <Button wide kind={url ? "quiet" : "main"} icon="link" word={say("share.create")} busy={state.busy === (many ? "creating" : "creating-one-time")} stopped={waiting} onPress={many ? onCreate : onCreateOneTime} />
    {state.copyMessage && <p role="status">{state.copyMessage}</p>}
    {state.error && <p className="k-problem" role="alert"><Icon name="warn" />{state.error}<Button icon="turn" word={say("tryAgain")} stopped={waiting} onPress={onRefresh} /></p>}
    <section className="calm-part"><h3>{say("share.open")}</h3>
      {state.busy === "loading" ? <StateNote state="loading" title={say("share.loading")} /> : state.links.length === 0 ? !state.error && <p>{say("share.none")}</p>
        : <ul className="calm-list">{state.links.map((link) => <li key={link.id}><div className="calm-line"><span>{say("share.made", { when: write.time(link.createdAt) })}<small>{say("share.until", { when: write.time(link.expiresAt) })}</small></span>
          <Button icon="close" word={say("share.closeLink")} stopped={waiting} onPress={() => onRevoke(link.id)} /></div></li>)}</ul>}
    </section>
  </CalmDialog>;
}
