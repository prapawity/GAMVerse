import { countMeetingRoomSeatsFromConfig, isCreateMeetingReservation, readRoomLayout, type CreateMeetingReservation } from "@gammyverse/shared";
import type { PoolClient } from "pg";
import { database } from "../infra/db.js";
import { getOfficeRole } from "./repository.js";

/** A booking that was given back can be taken again this long. The page offers it for 10 seconds; the rest is for a slow line. */
const RESTORE_WITHIN_S = 60;
const RESERVATION_CONFLICT_LABEL = "That meeting room is already reserved for this time.";
const OFFICE_ACCESS_LABEL = "Office not found or access denied.";
const ROOM_CAPACITY_LABEL = "The requested attendee count exceeds this room's configured seating capacity.";

export class MeetingReservationConflict extends Error {
  constructor() { super(RESERVATION_CONFLICT_LABEL); this.name = "MeetingReservationConflict"; }
}
export class MeetingReservationCapacityExceeded extends Error {
  constructor() { super(ROOM_CAPACITY_LABEL); this.name = "MeetingReservationCapacityExceeded"; }
}

export type MeetingReservation = {
  id: string;
  officeId: string;
  zoneId: string;
  zoneName: string;
  title: string;
  attendeeCount: number;
  createdBy: string;
  /** The shown name of the person who booked. */
  createdByName: string;
  startsAt: string;
  endsAt: string;
};

type ReservationRow = {
  id: string | number | bigint;
  office_id: string;
  zone_id: string;
  zone_name: string;
  title: string;
  attendee_count: number;
  created_by: string;
  created_by_name: string | null;
  starts_at: Date;
  ends_at: Date;
};

const RESERVATION_COLUMNS = `id, office_id, zone_id, zone_name, title, attendee_count, created_by, starts_at, ends_at,
  (SELECT COALESCE(NULLIF(btrim(nickname), ''), username) FROM app_users WHERE username = created_by) AS created_by_name`;

function mapReservation(row: ReservationRow): MeetingReservation {
  return {
    id: String(row.id), officeId: row.office_id, zoneId: row.zone_id, zoneName: row.zone_name,
    title: row.title, attendeeCount: Number(row.attendee_count), createdBy: row.created_by, createdByName: row.created_by_name ?? row.created_by, startsAt: row.starts_at.toISOString(), endsAt: row.ends_at.toISOString(),
  };
}

async function officeRoleWithinTransaction(client: PoolClient, username: string, officeId: string, isMaintainer: boolean) {
  const office = await client.query<{ owner_username: string }>("SELECT owner_username FROM app_offices WHERE id = $1 AND archived_at IS NULL FOR UPDATE", [officeId]);
  const owner = office.rows[0]?.owner_username;
  if (!owner) return null;
  if (isMaintainer) return "maintainer";
  if (owner === username) return "owner";
  const member = await client.query<{ role: "admin" | "user" }>("SELECT role FROM app_office_memberships WHERE office_id = $1 AND username = $2 FOR KEY SHARE", [officeId, username]);
  return member.rows[0]?.role ?? null;
}

export async function listMeetingReservations(username: string, officeId: string, isMaintainer = false) {
  if (!database) throw new Error("Meeting reservations require PostgreSQL.");
  if (!await getOfficeRole(username, officeId, isMaintainer)) throw new Error(OFFICE_ACCESS_LABEL);
  const result = await database.query<ReservationRow>(
    `SELECT ${RESERVATION_COLUMNS}
    FROM app_office_meeting_reservations
    WHERE office_id = $1 AND cancelled_at IS NULL
      AND ends_at >= now() - interval '4 hours'
      AND starts_at <= now() + interval '90 days'
    ORDER BY starts_at ASC, id ASC`, [officeId],
  );
  return { reservations: result.rows.map(mapReservation) };
}

async function lockBookingGeometry(client: PoolClient, officeId: string) {
  await client.query("SELECT 1 FROM app_office_map_layouts WHERE office_id = $1 FOR SHARE", [officeId]);
  await client.query("SELECT 1 FROM app_office_props WHERE office_id = $1 FOR SHARE", [officeId]);
}
async function requireBookingRoom(client: PoolClient, officeId: string, zoneId: string, attendeeCount: number) {
  const map = await client.query<{ config: unknown }>("SELECT config FROM app_office_map_layouts WHERE office_id = $1 FOR SHARE", [officeId]);
  const zone = readRoomLayout(map.rows[0]?.config).zones.find(candidate => candidate.id === zoneId && candidate.kind === "meeting");
  if (!zone) throw new Error("That meeting room is no longer available.");
  const officeProps = await client.query<{ props: unknown }>("SELECT props FROM app_office_props WHERE office_id = $1 FOR SHARE", [officeId]);
  const capacity = countMeetingRoomSeatsFromConfig([zone], officeProps.rows[0]?.props)[zone.id] ?? 0;
  if (capacity > 0 && attendeeCount > capacity) throw new MeetingReservationCapacityExceeded();
  return zone;
}

export async function createMeetingReservation(username: string, isMaintainer: boolean, officeId: string, value: unknown, nowMs = Date.now()) {
  if (!database) throw new Error("Meeting reservations require PostgreSQL.");
  if (!isCreateMeetingReservation(value, nowMs)) throw new Error("Meeting reservation details are invalid.");
  const input: CreateMeetingReservation = value;
  const startsAt = new Date(input.startsAt).toISOString();
  const endsAt = new Date(input.endsAt).toISOString();
  const client = await database.connect();
  try {
    await client.query("BEGIN");
    // Map and furniture before the office, in the order in which a save locks them. The other way round both would block each other.
    await lockBookingGeometry(client, officeId);
    const role = await officeRoleWithinTransaction(client, username, officeId, isMaintainer);
    if (!role) throw new Error(OFFICE_ACCESS_LABEL);
    const attendeeCount = input.attendeeCount ?? 1;
    const zone = await requireBookingRoom(client, officeId, input.zoneId, attendeeCount);
    const conflict = await client.query<{ id: string }>(
      `SELECT id FROM app_office_meeting_reservations
      WHERE office_id = $1 AND zone_id = $2 AND cancelled_at IS NULL
        AND starts_at < $4::timestamptz AND ends_at > $3::timestamptz
      LIMIT 1`, [officeId, zone.id, startsAt, endsAt],
    );
    if (conflict.rowCount) throw new MeetingReservationConflict();
    const inserted = await client.query<ReservationRow>(
      `INSERT INTO app_office_meeting_reservations(office_id, zone_id, zone_name, title, attendee_count, created_by, starts_at, ends_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING ${RESERVATION_COLUMNS}`,
      [officeId, zone.id, zone.name, input.title.trim(), attendeeCount, username, startsAt, endsAt],
    );
    await client.query("COMMIT");
    return { reservation: mapReservation(inserted.rows[0]!) };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally { client.release(); }
}

export async function cancelMeetingReservation(username: string, isMaintainer: boolean, officeId: string, reservationId: string) {
  if (!database) throw new Error("Meeting reservations require PostgreSQL.");
  if (!/^[1-9]\d{0,18}$/.test(reservationId)) throw new Error("Meeting reservation ID is invalid.");
  const client = await database.connect();
  try {
    await client.query("BEGIN");
    const role = await officeRoleWithinTransaction(client, username, officeId, isMaintainer);
    if (!role) throw new Error(OFFICE_ACCESS_LABEL);
    const result = await client.query<{ created_by: string }>(
      `UPDATE app_office_meeting_reservations SET cancelled_at = now(), cancelled_by = $3, cancel_seen_at = NULL
      WHERE id = $1 AND office_id = $2 AND cancelled_at IS NULL
        AND (created_by = $3 OR $4::boolean) RETURNING created_by`,
      [reservationId, officeId, username, ["owner", "admin", "maintainer"].includes(role)],
    );
    if (!result.rowCount) throw new Error("Meeting reservation not found or you cannot cancel it.");
    await client.query("COMMIT");
    // The person who booked is told (bookingNotices.ts); the caller passes it on to the office.
    return { cancelled: true, bookedBy: result.rows[0]!.created_by };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally { client.release(); }
}

/** Takes back a cancellation of a moment ago, if nobody has booked the room for that time since. */
export async function restoreMeetingReservation(username: string, isMaintainer: boolean, officeId: string, reservationId: string) {
  if (!database) throw new Error("Meeting reservations require PostgreSQL.");
  if (!/^[1-9]\d{0,18}$/.test(reservationId)) throw new Error("Meeting reservation ID is invalid.");
  const client = await database.connect();
  try {
    await client.query("BEGIN");
    await lockBookingGeometry(client, officeId);
    // The lock on the office keeps a new booking out until this is done.
    const role = await officeRoleWithinTransaction(client, username, officeId, isMaintainer);
    if (!role) throw new Error(OFFICE_ACCESS_LABEL);
    const cancelled = await client.query<ReservationRow>(
      `SELECT ${RESERVATION_COLUMNS} FROM app_office_meeting_reservations
      WHERE id = $1 AND office_id = $2 AND cancelled_at >= now() - make_interval(secs => $3)
        AND (created_by = $4 OR $5::boolean) FOR UPDATE`,
      [reservationId, officeId, RESTORE_WITHIN_S, username, ["owner", "admin", "maintainer"].includes(role)],
    );
    const row = cancelled.rows[0];
    if (!row) throw new Error("Meeting reservation not found or it was given back too long ago.");
    await requireBookingRoom(client, officeId, row.zone_id, row.attendee_count);
    const taken = await client.query(
      `SELECT 1 FROM app_office_meeting_reservations
      WHERE office_id = $1 AND zone_id = $2 AND cancelled_at IS NULL AND starts_at < $4 AND ends_at > $3 LIMIT 1`, [officeId, row.zone_id, row.starts_at, row.ends_at],
    );
    if (taken.rowCount) throw new MeetingReservationConflict();
    await client.query("UPDATE app_office_meeting_reservations SET cancelled_at = NULL, cancelled_by = NULL, cancel_seen_at = NULL WHERE id = $1", [reservationId]);
    await client.query("COMMIT");
    return { reservation: mapReservation(row) };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally { client.release(); }
}
