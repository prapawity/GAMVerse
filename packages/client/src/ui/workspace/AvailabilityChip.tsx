import type { ConversationKind, UserStatus } from "@gammyverse/shared";
import { AVAILABILITY_OPTIONS, availabilityEffectLabel } from "./AvailabilityPresentation";

/** Says above the dock that a status is on and what it does; the office stays usable. */
export function AvailabilityChip({ status, conversation, disabled, onBack }: { status: UserStatus; conversation: ConversationKind | null; disabled: boolean; onBack(): void }) {
  const option = AVAILABILITY_OPTIONS.find(item => item.value === status);
  return <div className="availability-chip" role="status">
    <span className={`user-status-dot status-${status}`} aria-hidden="true">{option?.icon}</span>
    <span><strong>{option?.label}</strong> · {availabilityEffectLabel(status, conversation)}</span>
    <button type="button" disabled={disabled} onClick={onBack}>Back to Available</button>
  </div>;
}
