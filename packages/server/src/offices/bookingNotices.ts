import type { BookingNotice } from "@gammyverse/shared";
import { database } from "../infra/db.js";
import { getOfficeRole } from "./repository.js";

/** A notice about a meeting that is over still waits this long, for somebody who comes back from holidays. */
const KEPT_AFTER_END_DAYS = 7;
const NOTICES_SHOWN = 20;
const OFFICE_ACCESS_LABEL = "Office not found or access denied.";

/** Bookings of this person that somebody else gave back and that they have not closed yet. */
export async function listBookingNotices(username: string, officeId: string, isMaintainer = false): Promise<{ notices: BookingNotice[] }> {
  if (!database) throw new Error("Meeting reservations require PostgreSQL.");
  if (!await getOfficeRole(username, officeId, isMaintainer)) throw new Error(OFFICE_ACCESS_LABEL);
  const found = await database.query<{ id: string; title: string; zone_name: string; starts_at: Date; ends_at: Date; given_back_by: string }>(
    `SELECT bookings.id::text, title, zone_name, starts_at, ends_at,
       COALESCE((SELECT COALESCE(NULLIF(btrim(nickname), ''), username) FROM app_users WHERE username = cancelled_by), cancelled_by) AS given_back_by
     FROM app_office_meeting_reservations bookings
     WHERE office_id = $1 AND created_by = $2 AND cancelled_by <> created_by AND cancel_seen_at IS NULL
       AND ends_at > now() - make_interval(days => $3)
     ORDER BY starts_at, bookings.id LIMIT $4`, [officeId, username, KEPT_AFTER_END_DAYS, NOTICES_SHOWN]);
  return { notices: found.rows.map((row) => ({ id: row.id, title: row.title, zoneName: row.zone_name, startsAt: row.starts_at.toISOString(), endsAt: row.ends_at.toISOString(), givenBackBy: row.given_back_by })) };
}

/** Only the person who booked can close it. Closing it twice is no mistake. */
export async function closeBookingNotice(username: string, officeId: string, reservationId: string) {
  if (!database) throw new Error("Meeting reservations require PostgreSQL.");
  if (!/^[1-9]\d{0,18}$/.test(reservationId)) throw new Error("Meeting reservation ID is invalid.");
  await database.query(
    `UPDATE app_office_meeting_reservations SET cancel_seen_at = now()
     WHERE id = $1 AND office_id = $2 AND created_by = $3 AND cancelled_by IS NOT NULL AND cancel_seen_at IS NULL`, [reservationId, officeId, username]);
  return { closed: true };
}
