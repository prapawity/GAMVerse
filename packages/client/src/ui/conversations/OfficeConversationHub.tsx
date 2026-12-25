import { type MeetActionCommand, type UserStatus } from "@gammyverse/shared";
import { ConversationControls } from "./ConversationControls";
import { PublicConversationDialog } from "./PublicConversationDialog";
import { MeetOfferTray } from "./MeetOfferTray";
import { ConversationAccessPanel } from "./ConversationAccessPanel";
import type { OfficeConversationsModel } from "./useOfficeConversations";

const AVAILABLE_TO_LISTEN_LABEL = "Set your availability to Available before listening or joining.";
export interface OfficeConversationControlsProps {
  model: OfficeConversationsModel;
  connected: boolean;
}
export function OfficeConversationControls({ model, connected }: OfficeConversationControlsProps) {
  const { conversation, listening } = model;
  return <ConversationControls conversationId={conversation?.conversation?.id ?? null}
    mode={listening.mode} effectiveMode={listening.effectiveMode} autoListen={listening.autoListen}
    connected={connected} disabledReason={model.statusVoice === "off" ? AVAILABLE_TO_LISTEN_LABEL : null}
    onModeChange={listening.setMode} onAutoListenChange={listening.setAutoListen} />;
}
export interface OfficeConversationHubProps extends OfficeConversationControlsProps {
  userStatus: UserStatus;
  open: boolean;
  localSessionId: string | null;
  onClose(): void;
  onApproach(conversationId: string): void;
  onOfferAction(offerId: string, action: MeetActionCommand["action"]): void;
}
export function OfficeConversationHub(props: OfficeConversationHubProps) {
  const { model, connected, userStatus, localSessionId } = props;
  const { conversation, publicConversations, meetOffers } = model;
  return <>
    {props.open && <PublicConversationDialog conversations={publicConversations.conversations}
      currentConversationId={conversation?.conversation?.id ?? null} pending={publicConversations.pending}
      error={publicConversations.error} disabled={!connected} onClose={props.onClose} onApproach={props.onApproach}
      controls={<><OfficeConversationControls model={model} connected={connected} />
        <ConversationAccessPanel access={model.privateAccess} connected={connected} />
        <MeetOfferTray offers={meetOffers.offers.filter(offer => offer.from.sessionId === localSessionId)} localSessionId={localSessionId ?? ""}
          status={userStatus} nowMs={meetOffers.nowMs} pending={meetOffers.pending} error={meetOffers.error}
          onAction={props.onOfferAction} /></>} />}
  </>;
}
