import type { BookingNotice } from "@gammyverse/shared";

export const BOOKING_NOTICE_WORDS = {
  title: (person: string, title: string) => `${person} gave back your booking: ${title}`,
  text: (room: string, when: string) => `${room}, ${when}. The room is free for others now.`,
  bookAgain: "Book a room",
  close: "Close",
};

type Request = (url: string, init: RequestInit) => Promise<Response>;
const browserRequest: Request = (url, init) => fetch(url, init);
const TEXTS = ["id", "title", "zoneName", "startsAt", "endsAt", "givenBackBy"] as const;
const isNotice = (value: unknown): value is BookingNotice => typeof value === "object" && value !== null && TEXTS.every((field) => typeof (value as Record<string, unknown>)[field] === "string");

/** "26 Dec 2025, 10:00 – 11:00", in the time of this computer. */
export const noticeTime = (notice: Pick<BookingNotice, "startsAt" | "endsAt">, language?: string) =>
  new Intl.DateTimeFormat(language, { dateStyle: "medium", timeStyle: "short" }).formatRange(new Date(notice.startsAt), new Date(notice.endsAt));

/**
 * Bookings of mine that somebody else gave back. The server keeps each one until I close it, so it also reaches a person
 * who was not here. A lost line changes nothing: what is shown stays, and the rest comes with the next connection.
 */
export class BookingNotices {
  private notices: readonly BookingNotice[] = [];
  private readonly closed = new Set<string>();
  private readonly listeners = new Set<() => void>();
  private asked = 0;
  constructor(private readonly officeUrl: string, private readonly request: Request = browserRequest) {}

  readonly read = () => this.notices;
  readonly subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };

  readonly load = async () => {
    const question = ++this.asked;
    const answer = await this.request(this.officeUrl, { credentials: "include", cache: "no-store" }).then((response) => (response.ok ? response.json() : null)).catch(() => null) as { notices?: unknown } | null;
    if (question !== this.asked || !Array.isArray(answer?.notices)) return;
    this.show(answer.notices.filter(isNotice).filter((notice) => !this.closed.has(notice.id)));
  };
  readonly close = async (id: string) => {
    this.closed.add(id);
    this.show(this.notices.filter((notice) => notice.id !== id));
    // Without an answer the server still counts it as unread, and it is shown once more at the next visit.
    await this.request(`${this.officeUrl}/${id}/close`, { method: "POST", credentials: "include" }).catch(() => null);
  };
  private show(notices: readonly BookingNotice[]) { this.notices = notices; for (const listener of this.listeners) listener(); }
}
