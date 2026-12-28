import assert from "node:assert/strict";
import type { ConversationSnapshot, PublicConversationsSnapshot, PrivateZoneAccessSnapshot, PrivateZoneResult } from "@gammyverse/shared";
import { observe, type Office } from "./connection.js";

type Scenario = (name: string, run: (office: Office) => Promise<void>) => void;
type Approach = { requestId: string; status: string; message?: string };

export function discoveryScenarios(scenario: Scenario) {
  scenario("discovery offers a public conversation and approach reports the walk and rejects stale ids", async office => {
    const visitor = await office.join("approaching", { x: -12, z: -14 });
    await office.join("speaking_here", { x: -14, z: 10 });
    await office.join("listening_here", { x: -12, z: 10 });
    visitor.send("public-conversations-request", {});
    const discovery = await visitor.message<PublicConversationsSnapshot>("public-conversations",
      state => state.conversations.some(c => c.participantNames.includes("speaking_here")));
    const group = discovery.conversations.find(c => c.participantNames.includes("speaking_here"))!;
    assert.equal(group.participantCount, 2);
    assert.equal(group.kind, "proximity");
    assert.equal("members" in group, false);
    visitor.send("approach-conversation", { conversationId: group.id, requestId: "approach" });
    const started = await visitor.message<Approach>("approach-conversation-result", v => v.requestId === "approach");
    assert.equal(started.status, "started");
    await visitor.message<Approach>("auto-move-status", v => v.requestId === "approach" && v.status === "arrived");
    await visitor.message<ConversationSnapshot>("conversation-snapshot", state => state.conversation?.members.length === 3);
    visitor.send("approach-conversation", { conversationId: "gone", requestId: "stale" });
    const failed = await visitor.message<Approach>("approach-conversation-result", v => v.requestId === "stale");
    assert.deepEqual(failed, { requestId: "stale", status: "unreachable", message: "This conversation is no longer available to approach." });
    assert.deepEqual(await visitor.message<Approach>("auto-move-status", v => v.requestId === "stale"), failed);
  });

  scenario("media activity updates all three state fields on the other line", async office => {
    const speaker = await office.join("speaker_state", { x: -12, z: 5 });
    const peer = await office.join("peer_state", { x: -9, z: 5 });
    for (const [microphone, camera, screenShare] of [[true, false, true], [false, true, false], [false, false, false]]) {
      speaker.send("media-activity", { microphone, camera, screenShare });
      await observe("remote media activity", () => {
        const p = peer.person(speaker.id);
        return p && p.microphoneEnabled === microphone && p.cameraEnabled === camera && p.screenShareEnabled === screenShare || undefined;
      });
    }
  });

  scenario("a private desk admits only its current listener and keeps its voice room on a short return", async office => {
    const owner = await office.join("desk_speaker", { x: 24, z: -24 });
    const visitor = await office.join("desk_visitor", { x: 17, z: -24 });
    owner.send("zone-lock", { zoneId: "desk", locked: true });
    const result = await owner.message<PrivateZoneResult>("private-zone-result");
    assert.equal(result.ok, true, result.error);
    visitor.send("private-zone-access-request", { zoneId: "desk", requestId: "desk-read" });
    const outside = await visitor.message<PrivateZoneAccessSnapshot>("private-zone-access");
    assert.equal(outside.access, "blocked");
    assert.deepEqual(outside.revocableGuests, []);
    const request = { zoneId: "desk", mode: "listen" };
    const first = await office.media("private-token", owner.id, request);
    assert.equal(first.status, 200);
    assert.equal((await office.media("private-token", visitor.id, request)).status, 403);
    const { roomName, token } = first.body as { roomName: string; token: string };
    const claims = JSON.parse(Buffer.from(token.split(".")[1]!, "base64url").toString());
    assert.equal(claims.video.room, roomName);
    assert.equal(claims.video.canPublish, false);
    assert.equal(claims.exp - claims.nbf, 60);
    await owner.dropAndReturn();
    const returned = await office.media("private-token", owner.id, request);
    assert.equal(returned.status, 200);
    assert.equal((returned.body as { roomName: string }).roomName, roomName);
    await office.removeMember("desk_speaker");
    await owner.closed();
    assert.equal((await office.media("private-token", owner.id, request)).status, 403);
  });
}
