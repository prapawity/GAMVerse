import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ActivityEntry } from "../frame/ActivitiesPanel";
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

test("the activity log includes my own actions and ignores unknown or invalid events", () => {
 const activities = [entry("mine", "office.join", 0, {actorUsername: "me"}), entry("peer", "meeting.enter", 1, {locationName:"Room A"}), entry("bad", "meeting.enter", 2, {occurredAt:"invalid"}), entry("unknown", "unknown", 3)];
 const list = missedOf(activities, [], "me", name=>name, ()=>null, said=>speak(en,said), true);
 assert.deepEqual(list.map(item=>item.id), ["activity peer", "activity mine"]);
});

test("historical activity without an action renders as a static row", () => {
 Object.assign(globalThis, {React});
 const entry={id:"old",atMs:NOW,text:"Historical event"};
 const staticRow=renderToStaticMarkup(React.createElement(ActivityEntry,{entry}));
 assert.match(staticRow, /<article/);
 assert.doesNotMatch(staticRow, /<button/);
 const actionable=renderToStaticMarkup(React.createElement(ActivityEntry,{entry,onPress:()=>{}}));
 assert.match(actionable, /<button/);
});
