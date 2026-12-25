import assert from "node:assert/strict";
import test from "node:test";
import { speak } from "../frame/said";
import { missedOf } from "./activity";
import { en, NOW } from "./testOffice";

const entry = (id: string, activityType: string, minute: number, part: object = {}) => ({ id, actorUsername: "ann", activityType, locationName: null, occurredAt: new Date(NOW + minute * 60_000).toISOString(), ...part });
const missed = (activities: ReturnType<typeof entry>[], waves: { senderUsername: string; senderName: string; at: number }[] = []) => missedOf(activities, waves, "me", (user) => user, () => null, (said) => speak(en, said));

test("the newest stands first, waves between what the office saw", () => {
  const list = missed([entry("1", "office.join", 0), entry("2", "office.leave", 9)], [{ senderUsername: "bob", senderName: "Bob", at: NOW + 60_000 }]);
  assert.deepEqual(list.map((one) => one.person), ["ann", "bob", "ann"]);
});

test("neither my own steps nor technical names are shown", () => {
  assert.deepEqual(missed([entry("1", "office.join", 0, { actorUsername: "me" }), entry("2", "quantum.leap", 1)]), []);
  assert.equal(missed([entry("1", "vehicle.enter", 0, { locationName: "campus-car-12" })])[0].sub, undefined);
  assert.equal(missed([entry("1", "meeting.enter", 0, { locationName: "Room 1" })])[0].sub, "Room 1");
});
