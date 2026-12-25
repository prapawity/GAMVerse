import assert from "node:assert/strict";
import test, { mock } from "node:test";
import { PlayerState } from "@gammyverse/shared";
import { proximityRoomName } from "../media/service.js";
import { OfficeRoom } from "./OfficeRoom.js";
import type { PrivateConversations } from "./privateConversations.js";
import type { ProximityGroups } from "./proximityGroups.js";
import type { SessionSecurity } from "./sessionSecurity.js";
import type { Spotlight } from "./spotlight.js";

const OFFICE_ID = "00000000-0000-4000-8000-000000000009";
type Internals = {
  applyMapConfig(config: unknown, version: number): void; updateMeetingMembership(): void; updateProximity(): void;
  sessionSecurity: SessionSecurity; privacy: PrivateConversations; proximityGroups: ProximityGroups; spotlight: Spotlight;
  mediaZoneBySessionId: Map<string, { id: string }>; mediaIdentityBySessionId: Map<string, string>; usernamesBySessionId: Map<string, string>;
};

test("each voice room admits exactly the people the ticket rules admit", async () => {
  const room = new OfficeRoom();
  mock.method(room, "setMetadata", async () => {}); mock.method(room, "setFixedTimestep", () => {});
  mock.method(room, "onMessage", () => () => {}); mock.method(console, "info", () => {}); mock.method(console, "warn", () => {});
  await room.onCreate({ officeId: OFFICE_ID });
  const internal = room as unknown as Internals;
  internal.applyMapConfig({ version: 1, layout: { version: 1, dimensions: { width: 50, depth: 50 }, props: [], walls: [], doors: [], zones: [{ id: "room", kind: "meeting", name: "Meeting", x: 15, z: 15, width: 4, depth: 4, color: "#ffffff" }] } }, 2);
  for (const id of ["alice", "bob", "carol"]) {
    const player = new PlayerState(); player.presence = "online"; player.username = id; player.x = 0; player.z = 0;
    room.state.players.set(id, player); internal.sessionSecurity.activate(id, id);
    internal.usernamesBySessionId.set(id, id); internal.mediaIdentityBySessionId.set(id, `${id}-media`);
  }
  const refresh = () => { internal.updateMeetingMembership(); internal.updateProximity(); };
  const admitted = (roomName: string) => [...OfficeRoom.mediaAudiences().get(roomName) ?? []].sort();
  try {
    refresh();
    const group = proximityRoomName(OFFICE_ID, internal.proximityGroups.get("alice")!);
    assert.deepEqual(admitted(group), ["alice-media", "bob-media", "carol-media"]);
    const carol = room.state.players.get("carol")!; carol.x = 15; carol.z = 15; refresh();
    const meeting = internal.privacy.descriptor("room").roomName;
    assert.deepEqual(admitted(group), ["alice-media", "bob-media"]);
    assert.deepEqual(admitted(meeting), ["carol-media"]);
    carol.x = 0; carol.z = 0; refresh();
    assert.deepEqual(admitted(meeting), [], "walking out ends the access even though the room itself stays");
    assert.deepEqual(admitted(internal.spotlight.grant("alice", false)!.roomName), ["alice-media", "bob-media", "carol-media"]);
    internal.privacy.access.lockForMeeting("room", ["alice", "bob"], Date.now());
    for (const id of ["alice", "carol"]) Object.assign(room.state.players.get(id)!, { x: 15, z: 15 });
    refresh();
    assert.equal(internal.mediaZoneBySessionId.get("carol")?.id, "room", "carol stands in the locked room");
    assert.deepEqual(admitted(internal.privacy.descriptor("room").roomName), ["alice-media"], "but was not let in");
    internal.sessionSecurity.revoke("bob");
    for (const identities of OfficeRoom.mediaAudiences().values()) assert.equal(identities.has("bob-media"), false);
  } finally { room.onDispose(); room.clock.stop(); mock.restoreAll(); }
});
