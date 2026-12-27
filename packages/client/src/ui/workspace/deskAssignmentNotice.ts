import { OFFICE_DESKS_CHANGED_EVENT, isOfficeDesksChanged, isOfficeDeskSnapshot, type OfficeDesk } from "@gammyverse/shared";
import type { ConversationTransport } from "../media/conversationState";

const ASSIGNMENT_CHANGED_LABEL = "Your desk assignment changed. The latest assignment is loaded.";
export type DeskAssignmentNoticeContext = { officeId: string; username: string; sessionKey: string };

/** A background tab reading a desk does not acknowledge it. Only an explicit
 * dismissal counts, and a late dismissal cannot hide a newer assignment. */
export function deskDismissals({ officeId, username }: DeskAssignmentNoticeContext, storage: () => Pick<Storage, "getItem" | "setItem"> = () => globalThis.localStorage) {
  const key = `gamverse.desk.seen.${officeId}.${username}`;
  let seen = 0;
  const read = () => {
    try {
      const version = Number(storage().getItem(key));
      if (Number.isSafeInteger(version)) seen = Math.max(seen, version);
    } catch { /* Keep the dismissal for this visit if storage is blocked. */ }
    return seen;
  };
  return { read, save(version: number) {
    if (version <= read()) return;
    seen = version;
    try { storage().setItem(key, String(version)); } catch { /* In memory only. */ }
  } };
}

export class DeskAssignmentNoticeState {
  notice: string | null = null;
  private observedVersion = 0;
  private lastEventVersion = 0;
  private pendingChange = false;
  givenVersion: number | null | undefined;
  constructor(readonly context: DeskAssignmentNoticeContext, private readonly dismissed = deskDismissals(context)) {}
  observe(desks: readonly OfficeDesk[], configVersion: number): void {
    if (!isOfficeDeskSnapshot({ desks, configVersion }) || desks.some(desk => desk.officeId !== this.context.officeId) || configVersion <= this.observedVersion) return;
    this.observedVersion = configVersion;
    const mine = desks.find(desk => desk.ownerUsername === this.context.username);
    if (this.givenVersion !== mine?.givenVersion) this.notice = null;
    this.givenVersion = mine?.givenVersion;
    this.confirmNotice();
  }
  receiveEvent(payload: unknown): boolean {
    if (!isOfficeDesksChanged(payload) || payload.officeId !== this.context.officeId || payload.configVersion <= this.lastEventVersion) return false;
    this.lastEventVersion = payload.configVersion;
    this.pendingChange = this.observedVersion > 0;
    this.confirmNotice();
    return true;
  }
  dismiss(shown?: AcceptedNotice): void {
    if (shown && (shown.owner !== this || shown.givenVersion !== this.givenVersion)) return;
    if (this.notice && this.givenVersion) this.dismissed.save(this.givenVersion);
    this.notice = null;
  }
  private confirmNotice(): void {
    if (this.observedVersion < this.lastEventVersion) return;
    // A refresh can cover several events or arrive before the claim response.
    // The current assignment also survives a missed event while away.
    if (this.givenVersion !== undefined) {
      this.notice = this.givenVersion !== null && this.givenVersion > this.dismissed.read() ? ASSIGNMENT_CHANGED_LABEL : null;
    } else if (this.pendingChange) {
      // Losing a desk and snapshots from an older server still use the targeted event.
      this.notice = ASSIGNMENT_CHANGED_LABEL;
    }
    this.pendingChange = false;
  }
}
export interface DeskAssignmentNoticeListener { changed(): void; refresh(): void }
export function observeDeskAssignmentChanges(state: DeskAssignmentNoticeState, room: ConversationTransport, listener: DeskAssignmentNoticeListener): () => void {
  let active = true;
  const dispose = room.onMessage(OFFICE_DESKS_CHANGED_EVENT, payload => {
    if (!active || !state.receiveEvent(payload)) return;
    listener.changed();
    listener.refresh();
  });
  return () => { active = false; dispose(); };
}

export interface AcceptedNotice { readonly owner: DeskAssignmentNoticeState; readonly notice: string | null; readonly givenVersion?: number | null }
/** The same object while nothing is new, so that looking at the desks again never draws the office again. */
export function acceptNotice(now: AcceptedNotice | null, owner: DeskAssignmentNoticeState): AcceptedNotice {
  const { notice, givenVersion } = owner;
  return now?.owner === owner && now.notice === notice && now.givenVersion === givenVersion ? now : { owner, notice, givenVersion };
}

/** A new desk can render before the effect processes the new snapshot. */
export function currentNotice(accepted: AcceptedNotice | null, owner: DeskAssignmentNoticeState | null, desks: readonly OfficeDesk[]) {
  if (!owner || accepted?.owner !== owner || !accepted.notice) return null;
  const mine = desks.find(desk => desk.ownerUsername === owner.context.username);
  return accepted.givenVersion === mine?.givenVersion ? accepted : null;
}
