import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { ConversationSnapshot, JourneyStatus, MapPropsPatch, PublicConversationsSnapshot } from "@gammyverse/shared";
import { observe, type Office } from "./connection.js";

type Scenario = (name: string, run: (office: Office) => Promise<void>) => void;
type LockResult = { granted: boolean; error?: string; editorUsername?: string | null };
type MapMessage = { configVersion: number; desksVersion: number; revision: number; config: { layout: { props: { id: string }[]; zones: { id: string; ownerUsername?: string }[] } } };

export function deskMapScenarios(scenario: Scenario) {
  scenario("the first person receives the first requested public conversation list", async office => {
    const first = await office.join("first_public_reader");
    first.send("public-conversations-request", {});
    const snapshot = await first.message<PublicConversationsSnapshot>("public-conversations");
    assert.ok(snapshot.officeId);
    assert.ok(snapshot.roomIncarnationId);
    assert.equal(snapshot.revision, 1);
    assert.deepEqual(snapshot.conversations, []);
  });

  scenario("return-to-desk checks ownership and reaches the current desk", async office => {
    const owner = await office.join("desk_speaker", { x: 17, z: -24 });
    const visitor = await office.join("desk_return_visitor", { x: 17, z: -20 });
    const deskId = await office.deskId();
    visitor.send("return-to-desk", { deskId, requestId: "not-owned" });
    assert.deepEqual(await visitor.message<JourneyStatus>("auto-move-status", m => m.requestId === "not-owned"), {
      status: "unreachable", message: "Claim this desk before returning to it.", requestId: "not-owned",
    });
    owner.send("return-to-desk", { deskId, requestId: "my-desk" });
    const arrived = await owner.message<JourneyStatus>("auto-move-status", m => m.requestId === "my-desk" && m.status !== "started");
    assert.equal(arrived.status, "arrived");
    assert.equal(arrived.aim, "desk");
    await observe("owner reaches desk", () => { const p = owner.person(); return p && Math.abs(p.x - 24) < 3 && Math.abs(p.z + 24) < 3 || undefined; });
  });

  scenario("a missing desk answers with the reference refusal", async office => {
    const person = await office.join("missing_desk_reader");
    person.send("return-to-desk", { deskId: "00000000-0000-4000-8000-000000000099", requestId: "missing" });
    assert.deepEqual(await person.message("auto-move-status"), {
      status: "unreachable", message: "This desk no longer exists.", requestId: "missing",
    });
  });

  scenario("desk ownership changes deliver the map before notices to both owners", async office => {
    const owner = await office.join("desk_speaker", { x: 17, z: -24 });
    const next = await office.join("desk_new_owner", { x: 17, z: -20 });
    const bystander = await office.join("desk_bystander", { x: 16, z: -16 });
    await bystander.message<MapMessage>("office-map");
    const bystanderStart = bystander.receivedEvents().length;
    await owner.message<MapMessage>("office-map");
    await next.message<MapMessage>("office-map");
    const starts = new Map([owner, next].map(person => [person.id, person.receivedEvents().length]));
    await office.assignDesk("desk_new_owner");
    for (const person of [owner, next]) {
      const map = await person.message<MapMessage>("office-map", value => value.desksVersion === 2);
      assert.equal(map.configVersion, 1);
      assert.equal(map.config.layout.zones.find(z => z.id === "desk")?.ownerUsername, "desk_new_owner");
      const notice = await person.message<{ officeId: string; configVersion: number }>("office-desks-changed");
      assert.ok(notice.officeId);
      assert.equal(notice.configVersion, 2);
      const events = person.receivedEvents().slice(starts.get(person.id));
      assert.ok(events.indexOf("office-map") < events.indexOf("office-desks-changed"), events.join(", "));
    }
    await bystander.message<MapMessage>("office-map", value => value.desksVersion === 2);
    assert.equal(bystander.receivedEvents().slice(bystanderStart).includes("office-desks-changed"), false);
    const deskId = await office.deskId();
    owner.send("return-to-desk", { deskId, requestId: "former-owner" });
    assert.equal((await owner.message<JourneyStatus>("auto-move-status", m => m.requestId === "former-owner")).message, "Claim this desk before returning to it.");
  });

  scenario("map edit locking checks current role and releases on demotion and takeover", async office => {
    const first = await office.join("lock_first");
    const other = await office.join("lock_other");
    first.send("map-edit-lock", { active: true });
    assert.deepEqual(await first.message<LockResult>("map-edit-lock-result"), {
      granted: false, error: "Only the office owner, an admin, or a maintainer can edit the map.",
    });
    await office.setRole("lock_first", "admin");
    await office.setRole("lock_other", "admin");
    first.send("map-edit-lock", { active: true });
    assert.deepEqual(await first.message("map-edit-lock-result"), { granted: true });
    await other.message<{ editorUsername: string | null }>("map-edit-lock", m => m.editorUsername === "lock_first");
    other.send("map-edit-lock", { active: true });
    assert.deepEqual(await other.message("map-edit-lock-result"), { granted: false, editorUsername: "lock_first" });
    await office.setRole("lock_first", "user");
    other.send("map-edit-lock", { active: true });
    assert.deepEqual(await other.message("map-edit-lock-result"), { granted: true });
    await office.join("lock_other");
    assert.equal((await other.closed()).code, 4011);
    await office.setRole("lock_first", "admin");
    first.send("map-edit-lock", { active: true });
    assert.deepEqual(await first.message("map-edit-lock-result"), { granted: true });
    first.send("map-edit-lock", { active: false });
    first.send("request-spatial-state", {});
    assert.deepEqual(await first.message<{ editorUsername: string | null }>("map-edit-lock", m => m.editorUsername === null), { editorUsername: null });
  });

  scenario("map edit locking survives a short return and releases after membership removal", async office => {
    const editor = await office.join("returning_editor");
    const peer = await office.join("waiting_editor");
    await office.setRole("returning_editor", "admin");
    await office.setRole("waiting_editor", "admin");
    editor.send("map-edit-lock", { active: true });
    assert.deepEqual(await editor.message("map-edit-lock-result"), { granted: true });
    await editor.dropAndReturn();
    peer.send("map-edit-lock", { active: true });
    assert.deepEqual(await peer.message("map-edit-lock-result"), { granted: false, editorUsername: "returning_editor" });
    await office.removeMember("returning_editor");
    assert.equal((await editor.closed()).code, 4012);
    peer.send("map-edit-lock", { active: true });
    assert.deepEqual(await peer.message("map-edit-lock-result"), { granted: true });
  });

  scenario("desk assignment fences are idempotent, report status and reject a cancelled late prepare", async office => {
    await office.join("fence_observer");
    const fence = { operationId: randomUUID(), expectedConfigVersion: 1, newConfigVersion: 2,
      zoneIds: ["unmapped-desk"], deadlineAtMs: Date.now() + 9_000 };
    assert.equal((await office.deskFence({ action: "prepare", ...fence })).status, 204);
    assert.equal((await office.deskFence({ action: "prepare", ...fence })).status, 204);
    const prepared = await office.deskFence({ action: "status" });
    assert.equal(prepared.status, 200);
    const state = prepared.body as { operation: typeof fence & { officeId: string }; appliedConfigVersion: number };
    assert.equal(state.appliedConfigVersion, 1);
    assert.deepEqual(state.operation, { ...fence, officeId: state.operation.officeId, action: "prepare" });
    const conflict = await office.deskFence({ action: "prepare", ...fence, operationId: randomUUID() });
    assert.equal(conflict.status, 409);
    assert.deepEqual(conflict.body, { error: "Another desk change is awaiting live office refresh. Reload before trying again." });
    assert.equal((await office.deskFence({ action: "rollback", ...fence })).status, 204);
    assert.deepEqual((await office.deskFence({ action: "status" })).body, { operation: null, appliedConfigVersion: 1 });
    assert.equal((await office.deskFence({ action: "prepare", ...fence })).status, 409);
    await office.join("desk_speaker", { x: 17, z: -24 });
    const applied = { ...fence, operationId: randomUUID(), deadlineAtMs: Date.now() + 9_000 };
    assert.equal((await office.deskFence({ action: "prepare", ...applied })).status, 204);
    await office.assignDesk("fence_observer");
    assert.deepEqual((await office.deskFence({ action: "status" })).body, { operation: null, appliedConfigVersion: 2 });
  });

  scenario("moving an occupied meeting delivers map and voice transitions in reference order", async office => {
    const occupant = await office.join("moving_meeting_occupant", { x: 12, z: 0 });
    await occupant.message<ConversationSnapshot>("conversation-snapshot", m => m.conversation?.kind === "meeting");
    const start = occupant.receivedEvents().length;
    await office.moveMeeting();
    await occupant.message<MapMessage>("office-map", m => m.configVersion === 2);
    await occupant.message<{ zoneId: string | null }>("media-zone", m => m.zoneId === null);
    await occupant.message<ConversationSnapshot>("conversation-snapshot", m => m.conversation === null);
    const events = occupant.receivedEvents().slice(start).filter(name => ["office-map", "media-zone", "conversation-snapshot"].includes(name));
    assert.deepEqual(events, ["media-zone", "conversation-snapshot", "office-map"]);
    assert.equal(occupant.person()!.x, 12);
    assert.equal(occupant.person()!.z, 0);
  });

  scenario("the current map editor cannot approach until editing rights release the lock", async office => {
    const visitor = await office.join("approaching_editor", { x: -12, z: -10 });
    await office.join("approach_role_speaker", { x: -14, z: 10 });
    await office.join("approach_role_listener", { x: -12, z: 10 });
    await office.setRole("approaching_editor", "admin");
    visitor.send("map-edit-lock", { active: true });
    assert.deepEqual(await visitor.message("map-edit-lock-result"), { granted: true });
    visitor.send("public-conversations-request", {});
    const discovery = await visitor.message<PublicConversationsSnapshot>("public-conversations", m => m.conversations.some(c => c.participantNames.includes("approach_role_speaker")));
    const group = discovery.conversations.find(c => c.participantNames.includes("approach_role_speaker"))!;
    await visitor.message<MapMessage>("office-map");
    const start = visitor.receivedEvents().length;
    visitor.send("approach-conversation", { conversationId: group.id, requestId: "ignored-editor" });
    visitor.send("request-office-map", {});
    await visitor.message<MapMessage>("office-map");
    assert.equal(visitor.receivedEvents().slice(start).includes("approach-conversation-result"), false);
    await office.setRole("approaching_editor", "user");
    visitor.send("approach-conversation", { conversationId: group.id, requestId: "role-approach" });
    assert.equal((await visitor.message<{ status: string }>("approach-conversation-result")).status, "started");
    await office.setRole("approaching_editor", "admin");
    const outcome = await visitor.message<JourneyStatus>("auto-move-status", m => m.requestId === "role-approach" && m.status !== "started");
    assert.equal(outcome.status, "arrived");

    await visitor.message<ConversationSnapshot>("conversation-snapshot", m => m.conversation?.members.length === 3);
  });

  scenario("HTTP map readers receive live revisions and can recover the newest full map", async office => {
    const reader = await office.join("map_http_reader", { x: -10, z: 5 }, false, { mapByHttp: true });
    const initial = await reader.message<{ revision: number }>("map-revision");
    await office.addWall();
    const next = await reader.message<{ revision: number }>("map-revision", m => m.revision > initial.revision);
    reader.send("request-office-map", {});
    const full = await reader.message<MapMessage>("office-map", m => m.configVersion === 2);
    assert.equal(full.revision, next.revision);
    assert.equal(full.desksVersion, 2);
  });

  scenario("a small props change reaches every map reader as a revisioned patch", async office => {
    const reader = await office.join("props_http_reader", { x: -10, z: 5 }, false, { mapByHttp: true });
    const legacy = await office.join("props_legacy_reader", { x: -10, z: 8 });
    const before = await reader.message<{ revision: number }>("map-revision");
    await office.moveDecoration();
    for (const person of [reader, legacy]) {
      const patch = await person.message<MapPropsPatch>("props-changed");
      assert.equal(patch.baseRevision, before.revision);
      assert.equal(patch.revision, before.revision + 1);
      assert.equal(patch.configVersion, 1);
      assert.deepEqual(patch.removed, []);
      assert.equal((patch.upsert[0] as { id: string }).id, "decoration");
    }
  });
}
