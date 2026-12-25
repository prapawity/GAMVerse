import assert from "node:assert/strict";
import test from "node:test";
import type { RemoteTrack, Room } from "livekit-client";
import { remoteMediaTiles, screenCameraTile, RemoteMediaViewerState, SCREEN_SIZE_KEPT_MS } from "./remoteMediaState";

function selection(viewer: RemoteMediaViewerState) { return viewer.snapshot.selected; }
function publication(source: string, sid = source) {
  // isDesired/setSubscribed: the viewer now manages subscriptions itself (7c523044), so stubs record the requests.
  const pub = {
    source, trackSid: sid, isSubscribed: true, isDesired: true, isMuted: false, track: { kind: "video" } as RemoteTrack | undefined,
    subscribeRequests: [] as boolean[],
    setSubscribed(value: boolean) { pub.subscribeRequests.push(value); pub.isDesired = value; },
  };
  return pub;
}
function fixture(...publications: ReturnType<typeof publication>[]) {
  const participant = { identity: "alice-0123456789abcdef", name: "Alice", videoTrackPublications: new Map(publications.map(pub => [pub.trackSid, pub])) };
  const transport = { state: "connected", remoteParticipants: new Map([[participant.identity, participant]]) };
  return { room: transport as unknown as Room, transport, participant };
}

test("viewer includes subscribed unmuted remote video only, with screens before cameras", () => {
  const camera = publication("camera");
  const screen = publication("screen_share");
  const muted = { ...publication("camera", "muted"), isMuted: true };
  const pending = { ...publication("camera", "pending"), isSubscribed: false };
  const missing = { ...publication("camera", "missing"), track: undefined };
  const audio = { ...publication("screen_share_audio"), track: { kind: "audio" } as RemoteTrack };
  const { room, transport } = fixture(camera, muted, pending, missing, audio, screen);
  assert.deepEqual(remoteMediaTiles(room).map(tile => tile.source), ["screen_share", "camera"]);
  assert.equal(remoteMediaTiles(room)[0].username, "alice");
  transport.state = "disconnected";
  assert.deepEqual(remoteMediaTiles(room), []);
});

test("screen shares take focus automatically and the selected publication survives refreshes", () => {
  const camera = publication("camera");
  const { room, participant } = fixture(camera);
  const viewer = new RemoteMediaViewerState();
  viewer.setRoom(room);
  viewer.refresh(room);
  assert.equal(selection(viewer)?.track, camera.track);
  const screen = publication("screen_share");
  participant.videoTrackPublications.set(screen.trackSid, screen);
  viewer.refresh(room);
  assert.deepEqual(camera.subscribeRequests, [], "the camera stays desired next to the screen share");
  assert.equal(selection(viewer)?.track, screen.track, "screen share should take focus automatically");
  assert.equal(viewer.snapshot.minimized, true, "screen sharing opens minimized in the bottom corner");
  const screenKey = viewer.snapshot.tiles.find(tile => tile.source === "screen_share")!.key;
  viewer.open(screenKey);
  viewer.refresh(room);
  assert.equal(selection(viewer)?.track, screen.track);
  screen.track = { kind: "video" } as RemoteTrack;
  viewer.refresh(room);
  assert.equal(selection(viewer)?.track, screen.track, "same selected publication can replace its SDK track");
});

test("an initial screen share opens minimized without a source picker", () => {
  const screen = publication("screen_share");
  const { room } = fixture(screen);
  const viewer = new RemoteMediaViewerState();
  viewer.setRoom(room);
  viewer.refresh(room);
  assert.equal(selection(viewer)?.track, screen.track);
  assert.equal(viewer.snapshot.minimized, true);
});

test("first incoming stream opens whenever no streams are currently selected", () => {
  const { room, participant } = fixture();
  const viewer = new RemoteMediaViewerState();
  viewer.setRoom(room);
  viewer.refresh(room);
  assert.equal(selection(viewer), null);
  const camera = publication("camera");
  participant.videoTrackPublications.set(camera.trackSid, camera);
  viewer.refresh(room);
  assert.equal(selection(viewer)?.track, camera.track);
  participant.videoTrackPublications.clear();
  viewer.refresh(room);
  assert.deepEqual(viewer.snapshot, { tiles: [], selected: null, minimized: false, grid: [], hiddenCameraCount: 0 });
  const screen = publication("screen_share");
  participant.videoTrackPublications.set(screen.trackSid, screen);
  viewer.refresh(room);
  assert.equal(selection(viewer)?.track, screen.track);
});

test("unsubscribing the selected share falls back to the remaining camera and clears when muted", () => {
  const camera = publication("camera");
  const screen = publication("screen_share");
  const { room, participant } = fixture(camera, screen);
  const viewer = new RemoteMediaViewerState();
  viewer.setRoom(room);
  viewer.refresh(room);
  assert.equal(selection(viewer)?.track, screen.track);
  participant.videoTrackPublications.delete(screen.trackSid);
  viewer.refresh(room);
  assert.equal(selection(viewer)?.track, camera.track);
  camera.isMuted = true;
  viewer.refresh(room);
  assert.equal(selection(viewer), null);
});

test("room changes clear video immediately and stale room callbacks cannot restore it", () => {
  const old = fixture(publication("camera"));
  const next = fixture(publication("screen_share"));
  const viewer = new RemoteMediaViewerState();
  viewer.setRoom(old.room);
  viewer.refresh(old.room);
  viewer.setRoom(null);
  assert.deepEqual(viewer.snapshot, { tiles: [], selected: null, minimized: false, grid: [], hiddenCameraCount: 0 });
  assert.equal(viewer.refresh(old.room), false);
  viewer.setRoom(next.room);
  viewer.refresh(next.room);
  const snapshot = viewer.snapshot;
  assert.equal(viewer.refresh(old.room), false);
  assert.equal(viewer.snapshot, snapshot);
  assert.equal(selection(viewer)?.source, "screen_share");
  viewer.setRoom(old.room);
  viewer.refresh(old.room);
  assert.ok(selection(viewer), "a new room lifecycle selects available media");
});

test("minimize and restore preserve the playing source, fallback stays minimized, and new calls expand", () => {
  const camera = publication("camera");
  const { room, participant } = fixture(camera);
  const viewer = new RemoteMediaViewerState();
  viewer.setRoom(room);
  viewer.refresh(room);
  assert.equal(viewer.snapshot.minimized, false);
  viewer.toggleSize();
  assert.equal(viewer.snapshot.minimized, true);
  assert.equal(selection(viewer)?.track, camera.track);
  const screen = publication("screen_share");
  participant.videoTrackPublications.set(screen.trackSid, screen);
  viewer.refresh(room);
  assert.equal(viewer.snapshot.minimized, true);
  assert.equal(selection(viewer)?.track, screen.track);
  viewer.open(viewer.snapshot.tiles.find(tile => tile.source === "screen_share")!.key);
  assert.equal(viewer.snapshot.minimized, true);
  participant.videoTrackPublications.delete(screen.trackSid);
  viewer.refresh(room);
  assert.equal(selection(viewer)?.track, camera.track);
  assert.equal(viewer.snapshot.minimized, true);
  viewer.toggleSize();
  assert.equal(viewer.snapshot.minimized, false);
  assert.equal(selection(viewer)?.track, camera.track);
  viewer.toggleSize();
  participant.videoTrackPublications.clear();
  viewer.refresh(room);
  assert.equal(viewer.snapshot.minimized, false);
  viewer.toggleSize();
  assert.equal(viewer.snapshot.minimized, false, "stale controls cannot minimize an empty viewer");
  participant.videoTrackPublications.set(screen.trackSid, screen);
  viewer.refresh(room);
  assert.equal(selection(viewer)?.track, screen.track);
  assert.equal(viewer.snapshot.minimized, true, "a new screen share opens minimized in the bottom corner");
});

test("screen camera PiP selects only the screen publisher's subscribed camera", () => {
  const camera = publication("camera");
  const screen = publication("screen_share");
  const { room, participant, transport } = fixture(camera, screen);
  transport.remoteParticipants.set("bob", { identity: "bob", name: "Bob", videoTrackPublications: new Map([["bob-camera", publication("camera", "bob-camera")]]) });
  const tiles = remoteMediaTiles(room);
  const selected = tiles.find(tile => tile.source === "screen_share")!;
  assert.equal(screenCameraTile(tiles, selected)?.track, camera.track);
  const replacementSessionCamera = { ...tiles.find(tile => tile.source === "camera")!, identity: "alice-new-session", key: "alice-new-session:camera2" };
  assert.equal(screenCameraTile([...tiles, replacementSessionCamera], selected)?.track, camera.track);
  assert.equal(screenCameraTile([selected, replacementSessionCamera], selected), undefined, "same username from another LiveKit identity is not the PiP");
  assert.equal(screenCameraTile(tiles, tiles.find(tile => tile.source === "camera")!), undefined);
  camera.isMuted = true;
  const withoutCamera = remoteMediaTiles(room);
  assert.equal(screenCameraTile(withoutCamera, selected), undefined);
  participant.videoTrackPublications.delete(camera.trackSid);
  assert.equal(screenCameraTile(remoteMediaTiles(room), selected), undefined);
  assert.equal(screenCameraTile(tiles, null), undefined);
});

test("everybody's camera is subscribed and shown side by side; one can be opened alone and closed again", () => {
  const { room, transport } = fixture(publication("camera"));
  const cameras = ["bob", "carol"].map(name => {
    const camera = publication("camera", `${name}-camera`); camera.isDesired = false;
    transport.remoteParticipants.set(name, { identity: name, name, videoTrackPublications: new Map([[camera.trackSid, camera]]) });
    return camera;
  });
  const viewer = new RemoteMediaViewerState();
  viewer.setRoom(room); viewer.refresh(room);
  assert.deepEqual(viewer.snapshot.grid.map(tile => tile.username), ["alice", "bob", "carol"]);
  assert.deepEqual(cameras.map(camera => camera.isDesired), [true, true]);
  viewer.open("bob:bob-camera"); viewer.refresh(room);
  assert.equal(selection(viewer)?.username, "bob"); assert.deepEqual(viewer.snapshot.grid, []);
  viewer.showAll();
  assert.equal(viewer.snapshot.grid.length, 3);
  transport.remoteParticipants.delete("bob"); transport.remoteParticipants.delete("carol"); viewer.refresh(room);
  assert.deepEqual(viewer.snapshot.grid, [], "a single camera keeps the whole stage");
});

test("a screen share takes the stage while the visible cameras stay subscribed for the people list", () => {
  const camera = publication("camera"); const screen = publication("screen_share");
  const { room, transport } = fixture(camera);
  const other = publication("camera", "bob-camera"); other.isDesired = false;
  transport.remoteParticipants.set("bob", { identity: "bob", name: "Bob", videoTrackPublications: new Map([["bob-camera", other], [screen.trackSid, screen]]) });
  const viewer = new RemoteMediaViewerState();
  viewer.setRoom(room); viewer.refresh(room);
  assert.equal(selection(viewer)?.source, "screen_share"); assert.deepEqual(viewer.snapshot.grid, []);
  assert.deepEqual([camera.isDesired, other.isDesired], [true, true]);
});

test("a shared screen that was watched large is large again after an interruption, for two minutes and only that person's", () => {
  let nowMs = 0; const viewer = new RemoteMediaViewerState(() => nowMs); const first = fixture(publication("screen_share", "one")); viewer.setRoom(first.room); viewer.refresh(first.room); assert.equal(viewer.snapshot.minimized, true);
  viewer.toggleSize(); first.participant.videoTrackPublications.clear(); viewer.refresh(first.room); nowMs += 40_000; viewer.refresh(first.room);
  first.participant.videoTrackPublications.set("two", publication("screen_share", "two")); viewer.refresh(first.room); assert.equal(viewer.snapshot.minimized, false, "the presenter was away");
  viewer.setRoom(null); nowMs += 40_000; const second = fixture(publication("screen_share", "three")); viewer.setRoom(second.room); viewer.refresh(second.room); assert.equal(viewer.snapshot.minimized, false, "the viewer was away");
  viewer.toggleSize(); viewer.setRoom(null); viewer.setRoom(second.room); viewer.refresh(second.room); assert.equal(viewer.snapshot.minimized, true, "small stays small");
  viewer.toggleSize(); viewer.setRoom(null); nowMs += SCREEN_SIZE_KEPT_MS + 1; viewer.setRoom(second.room); viewer.refresh(second.room); assert.equal(viewer.snapshot.minimized, true, "much later it is a new share");
});

test("who is in the voice room is known, told only when it changes, and forgotten with the room", () => {
  const { room, transport, participant } = fixture(), viewer = new RemoteMediaViewerState();
  viewer.setRoom(room); viewer.refresh(room);
  const before = viewer.present; assert.deepEqual([...before], [participant.identity]);
  viewer.refresh(room); assert.equal(viewer.present, before);
  transport.remoteParticipants.delete(participant.identity); viewer.refresh(room); assert.equal(viewer.present.size, 0, "who has left the talk hears nothing");
  viewer.setRoom(null); assert.equal(viewer.present.size, 0);
});

test("the camera that is looked at large keeps its place among many and takes no shared screen away", () => {
  const people = Array.from({ length: 20 }, (_, at) => ({ identity: `p${at}-0123456789abcdef`, name: `P${at}`, lastSpokeAt: new Date(1000 - at), videoTrackPublications: new Map([["c", publication("camera", `c${at}`)]]) }));
  people[0].videoTrackPublications.set("s", publication("screen_share", "s"));
  const room = { state: "connected", remoteParticipants: new Map(people.map((one) => [one.identity, one])) } as unknown as Room, viewer = new RemoteMediaViewerState(), wanted = () => people[19].videoTrackPublications.get("c")!.isDesired;
  viewer.setRoom(room); viewer.refresh(room); assert.equal(wanted(), false);
  assert.equal(viewer.pin("p19"), true); assert.equal(viewer.pin("p19"), false, "the same face again must not draw the office again"); assert.equal(wanted(), true); assert.equal(selection(viewer)?.source, "screen_share");
  viewer.pin(null); assert.equal(viewer.snapshot.selected?.source, "screen_share");
});
