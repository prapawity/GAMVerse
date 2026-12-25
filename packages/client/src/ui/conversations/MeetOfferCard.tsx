import type { MeetActionCommand, MeetOffer, UserStatus } from "@gammyverse/shared";
import { meetOfferActions, meetOfferText } from "./meetOfferState";

const MILLISECONDS_PER_SECOND = 1_000;
const LOCALLY_EXPIRED_LABEL = "Invitation expired. Waiting for server confirmation.";
export interface MeetOfferCardProps {
  offer: MeetOffer;
  localSessionId: string;
  status: UserStatus;
  nowMs: number;
  pending: boolean;
  onAction(offerId: string, action: MeetActionCommand["action"]): void;
}
export function MeetOfferCard(props: MeetOfferCardProps) {
  const { offer } = props;
  const { heading, state } = meetOfferText(offer, props.localSessionId);
  const expired = props.nowMs >= offer.expiresAtMs;
  const actions = meetOfferActions(offer, props.localSessionId, props.status, props.nowMs, props.pending);
  const blockedReason = actions.find(action => action.disabledReason)?.disabledReason;
  return <article className="meet-offer-card" aria-label={heading}>
    <h3>{heading}</h3>
    <p>{offer.state === "pending" && expired ? LOCALLY_EXPIRED_LABEL : state}</p>
    {offer.state === "pending" && !expired && <small>{Math.ceil((offer.expiresAtMs - props.nowMs) / MILLISECONDS_PER_SECOND)} seconds remaining</small>}
    {offer.state === "pending" && <div className="meet-offer-actions">{actions.map(action => <button type="button" key={action.action} disabled={action.disabled} title={action.disabledReason ?? undefined} onClick={() => props.onAction(offer.id, action.action)}>{action.label}</button>)}</div>}
    {offer.state === "pending" && blockedReason && <p className="conversation-explanation">{blockedReason}</p>}
  </article>;
}
