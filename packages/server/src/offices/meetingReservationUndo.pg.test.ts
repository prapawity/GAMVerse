import assert from "node:assert/strict";
import test, { after } from "node:test";
import { createTestDatabase, SKIP_WITHOUT_DATABASE } from "../infra/testDatabase.js";

const skip = SKIP_WITHOUT_DATABASE;
const testDatabase = skip ? null : await createTestDatabase();
const { closeDatabase, database, initializeDatabase } = await import("../infra/db.js");
const { createOffice } = await import("./repository.js");
const { cancelMeetingReservation, listMeetingReservations, restoreMeetingReservation } = await import("./meetingReservations.js");
after(async () => { await closeDatabase(); await testDatabase?.remove(); });
let office = "";

async function book(by: string, zone = "room", fromHours = 1) {
  const row = await database!.query<{ id: string }>(
    `INSERT INTO app_office_meeting_reservations(office_id, zone_id, zone_name, title, created_by, starts_at, ends_at)
     VALUES ($1, $2, 'Room', 'Weekly sync', $3, now() + make_interval(hours => $4), now() + make_interval(hours => $4 + 1)) RETURNING id`, [office, zone, by, fromHours]);
  return String(row.rows[0]!.id);
}
const booked = async () => (await listMeetingReservations("ann", office)).reservations.map((item) => item.id);

test("setup", { skip }, async () => {
  await initializeDatabase();
  await database!.query("INSERT INTO app_users(username, nickname, password_salt, password_hash) VALUES ('owner', NULL, 'x', 'x'), ('ann', 'Ann K.', 'x', 'x'), ('ben', NULL, 'x', 'x')");
  office = (await createOffice("owner", "Rooms")).id;
  await database!.query("INSERT INTO app_office_memberships(office_id, username, role) VALUES ($1, 'ann', 'user'), ($1, 'ben', 'user')", [office]);
});

test("a room given back by mistake is booked again with one press, with everything it had", { skip }, async () => {
  const id = await book("ann");
  await cancelMeetingReservation("ann", false, office, id);
  assert.deepEqual(await booked(), []);
  const { reservation } = await restoreMeetingReservation("ann", false, office, id);
  assert.deepEqual([reservation.id, reservation.title, reservation.createdBy, reservation.createdByName], [id, "Weekly sync", "ann", "Ann K."]);
  assert.deepEqual(await booked(), [id]);
  await cancelMeetingReservation("owner", false, office, id);
  await restoreMeetingReservation("owner", false, office, id);
  assert.equal((await listMeetingReservations("ann", office)).reservations[0]!.createdBy, "ann", "an admin gives it back to the person who had it");
  await assert.rejects(restoreMeetingReservation("ann", false, office, id), /not found/, "nothing to undo while it is booked");
});

test("nobody loses a room to an undo, and strangers cannot use it", { skip }, async () => {
  const id = await book("ann", "other");
  await cancelMeetingReservation("ann", false, office, id);
  await assert.rejects(restoreMeetingReservation("ben", false, office, id), /not found/);
  await assert.rejects(restoreMeetingReservation("stranger", false, office, id), /access denied/);
  const newer = await book("ben", "other");
  await assert.rejects(restoreMeetingReservation("ann", false, office, id), /already reserved/);
  await cancelMeetingReservation("ben", false, office, newer);
  await database!.query("UPDATE app_office_meeting_reservations SET cancelled_at = now() - interval '5 minutes' WHERE id = $1", [id]);
  await assert.rejects(restoreMeetingReservation("ann", false, office, id), /too long ago/);
});
