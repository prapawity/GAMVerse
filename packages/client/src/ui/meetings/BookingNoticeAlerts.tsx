import { useEffect, useMemo, useSyncExternalStore } from "react";
import type { Room } from "@colyseus/sdk";
import { BOOKING_NOTICES_EVENT } from "@gammyverse/shared";
import { FeatherIcon } from "../FeatherIcon";
import { BookingNotices, BOOKING_NOTICE_WORDS, noticeTime } from "./bookingNotices";

/** Stays until the person has closed it. It makes no sound, and it is shown to busy people too: their meeting has no room any more. */
export function BookingNoticeAlerts({ endpoint, officeId, username, room, onBookAgain }: { endpoint: string; officeId: string; username: string; /** The connected room, or null while there is no line. */ room: Room | null; onBookAgain(): void }) {
  const notices = useMemo(() => new BookingNotices(`${endpoint}/offices/${officeId}/booking-notices`), [endpoint, officeId, username]);
  const shown = useSyncExternalStore(notices.subscribe, notices.read);
  useEffect(() => {
    if (!room) return;
    void notices.load();
    return room.onMessage(BOOKING_NOTICES_EVENT, () => { void notices.load(); });
  }, [room, notices]);
  return shown.map((notice) => <div className="social-alert booking-alert" key={notice.id} role="status">
    <span className="social-alert-copy"><strong>{BOOKING_NOTICE_WORDS.title(notice.givenBackBy, notice.title)}</strong><small>{BOOKING_NOTICE_WORDS.text(notice.zoneName, noticeTime(notice))}</small></span>
    <button type="button" className="social-alert-action" onClick={onBookAgain}>{BOOKING_NOTICE_WORDS.bookAgain}</button>
    <button type="button" className="social-alert-close" aria-label={BOOKING_NOTICE_WORDS.close} title={BOOKING_NOTICE_WORDS.close} onClick={() => void notices.close(notice.id)}><FeatherIcon name="close" size={16} /></button>
  </div>);
}
