import { MEETING_RESERVATION_MAX_TITLE_CHARS } from "@gammyverse/shared";
import type { Language } from "../../settings/personSettings";
import { clock } from "../frame/clock";
import type { Appointment } from "../frame/frameState";
import { plainWords, sayer } from "../words/words";
import { createMeetingRoomUrl } from "./meetingRoute";

const DATE_LOCALES: Readonly<Record<Language, string>> = { th: "th-TH-u-nu-latn", en: "en-GB" };
type InvitationBooking = Pick<Appointment, "room" | "title" | "place" | "fromMs" | "toMs">;

/** A booking link names its booked room and carries no invitation secret or access grant. */
export function invitationText(booking: InvitationBooking, language: Language, origin: string, officeId: string): string {
  const say = sayer(language);
  const day = new Intl.DateTimeFormat(DATE_LOCALES[language], { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(booking.fromMs);
  return [
    booking.title,
    `${day} ${plainWords(say("rooms.fromTo", { from: clock(booking.fromMs), to: clock(booking.toMs) }))}`,
    booking.place,
    createMeetingRoomUrl(origin, officeId, booking.room),
    plainWords(say("rooms.membersOnly")),
  ].join("\n");
}

/** The server counts UTF-16 units. Reserve the translated words before shortening a long name. */
export function defaultMeetingTitle(name: string, language: Language): string {
  const say = sayer(language), remainingChars = MEETING_RESERVATION_MAX_TITLE_CHARS - say("rooms.defaultTitle", { name: "" }).length;
  if (name.trim().length <= remainingChars) return say("rooms.defaultTitle", { name: name.trim() }).trim();
  let shortened = "";
  for (const { segment } of new Intl.Segmenter(language, { granularity: "grapheme" }).segment(name.trim())) {
    if (shortened.length + segment.length > remainingChars) break;
    shortened += segment;
  }
  return say("rooms.defaultTitle", { name: shortened.trimEnd() }).trim();
}

/** Refusal leaves the invitation available for the selected-text fallback in the panel. */
export async function copyInvitation(text: string, write?: (text: string) => Promise<void>): Promise<"copied" | "refused"> {
  try {
    await (write ?? ((value) => navigator.clipboard.writeText(value)))(text);
    return "copied";
  } catch {
    return "refused";
  }
}

export interface RoomLinkTarget { booking?: InvitationBooking; here?: string }

/** Only a plain room link depends on where I am. An invitation always follows the saved booking. */
export async function copyMeetingRoom({ booking, here }: RoomLinkTarget, language: Language, origin: string, officeId: string,
  copyLink: (url: string) => void, write?: (text: string) => Promise<void>): Promise<string | null> {
  if (!booking) {
    if (here) copyLink(createMeetingRoomUrl(origin, officeId, here));
    return null;
  }
  const text = invitationText(booking, language, origin, officeId);
  return await copyInvitation(text, write) === "copied" ? null : text;
}
