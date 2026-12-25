import type { ConversationListeningMode } from "@gammyverse/shared";
import { Button, Choice, Icon, Switch } from "../kit";
import { useWords } from "../words/useWords";
import { CalmDialog } from "../workspace/CalmDialog";
import { RoomDoors } from "./RoomDoors";
import type { OfficeConversationsModel } from "./useOfficeConversations";

interface TalksDialogProps { model: OfficeConversationsModel; connected: boolean; onApproach(conversationId: string): void; onClose(): void }

/** Everything about talks and doors in one window: how I take part, the talks near me, and the door of every room. */
export function TalksDialog({ model, connected, onApproach, onClose }: TalksDialogProps) {
  const say = useWords(), { listening, publicConversations: near } = model, talk = model.conversation?.conversation?.id ?? null, busy = model.statusVoice === "off", mode = listening.effectiveMode;
  const why = !talk ? say("talks.nobody") : busy ? say("talks.busy") : undefined;
  return <CalmDialog title={say("talks.title")} onClose={onClose}>
    <section className="calm-part is-first"><h3>{say("talks.mine")}</h3>
      {talk && connected && !busy && <Choice<ConversationListeningMode> look="short" name={say("talks.mine")} value={mode} answers={[{ value: "listen", word: say("talks.listen") }, { value: "join", word: say("talks.join") }, { value: "off", word: say("talks.off") }]} onChoose={listening.setMode} />}
      <p role="status">{why ?? say(mode === "listen" ? "talks.listenHelp" : mode === "join" ? "talks.joinHelp" : "talks.offHelp")}</p>
      <Switch word={say("talks.auto")} on={listening.autoListen} onChange={listening.setAutoListen} />
    </section>
    <section className="calm-part"><h3>{say("talks.near")}</h3>
      {near.conversations.length === 0 ? <p>{say("talks.noneNear")}</p> : <ul className="calm-list">{near.conversations.map((one) => <li key={one.id} className="calm-line"><span>{one.name}<small>{one.participantNames.join(", ")}</small></span>
        {one.id === talk ? <strong>{say("talks.here")}</strong> : <Button icon="walk" word={say("talks.go")} stopped={!connected || near.pending} onPress={() => onApproach(one.id)} />}</li>)}</ul>}
      {near.error && <p className="k-problem" role="alert"><Icon name="warn" />{near.error}</p>}
    </section>
    <RoomDoors access={model.privateAccess} connected={connected} />
  </CalmDialog>;
}
