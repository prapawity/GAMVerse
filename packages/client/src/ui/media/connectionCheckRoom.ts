import type { RemoteAudioTrack, Room } from "livekit-client";
import type { VoiceWay } from "@gammyverse/shared";
import type { CheckEnd, SoundNumbers } from "./connectionCheck";

/** Quiet, and nobody hears it: the room is empty apart from this page. */
const TONE_LOUDNESS = 0.2;
const RELAY_WAYS: Record<string, VoiceWay> = { tls: "443", udp: "turn-udp", tcp: "turn-tcp" };
type Report = Record<string, unknown> & { type: string; id: string };

/** The way is read from the protocol to the relay. The type of the candidate can be "prflx" also when sound takes a detour. */
export function readSoundNumbers(stats: Pick<RTCStatsReport, "forEach">): SoundNumbers | null {
  const all: Report[] = [];
  stats.forEach((report: Report) => all.push(report));
  const chosen = all.find(report => report.type === "transport" && report.selectedCandidatePairId)?.selectedCandidatePairId;
  const pair = all.find(report => report.type === "candidate-pair" && (chosen ? report.id === chosen : report.nominated === true && report.state === "succeeded"));
  const sound = all.find(report => report.type === "inbound-rtp"), local = all.find(report => report.id === pair?.localCandidateId), trip = pair?.currentRoundTripTime;
  if (!sound) return null;
  const number = (value: unknown) => typeof value === "number" ? value : 0, relay = typeof local?.relayProtocol === "string" ? RELAY_WAYS[local.relayProtocol] : undefined;
  return {
    got: number(sound.packetsReceived), lost: number(sound.packetsLost), samples: number(sound.totalSamplesReceived),
    choppy: number(sound.concealedSamples) - number(sound.silentConcealedSamples),
    delayMs: typeof trip === "number" ? Math.round(trip * 1_000) : null,
    way: relay ?? (local?.protocol === "udp" || local?.protocol === "tcp" ? local.protocol : null),
  };
}

const looksLikeWebsite = (server: RTCIceServer): boolean => [server.urls].flat().some(url => url.startsWith("turns:"));

export async function makeCheckEnd(): Promise<CheckEnd> {
  const { Room, RoomEvent, Track } = await import("livekit-client");
  const room: Room = new Room(), leaving: (() => void)[] = [];
  let answered = false, relays: readonly RTCIceServer[] = [], heard: RemoteAudioTrack | null = null, onHeard = () => {};
  room.engine.on("signalConnected" as never, ((answer: { iceServers?: { urls: string[]; username: string; credential: string }[] }) => {
    answered = true;
    relays = (answer.iceServers ?? []).map(({ urls, username, credential }) => ({ urls: urls.filter(url => url.startsWith("turns:")), username, credential })).filter(looksLikeWebsite);
  }) as never);
  room.on(RoomEvent.TrackSubscribed, track => {
    if (track.kind !== Track.Kind.Audio) return;
    heard = track as RemoteAudioTrack;
    // Without a player Chrome decodes nothing, and then there is nothing to measure.
    const player = track.attach();
    player.muted = true;
    leaving.push(() => { track.detach(player); player.remove(); });
    void player.play().catch(() => undefined);
    onHeard();
  });
  return {
    async open(url, ticket, { limitMs, relays: only }) {
      try {
        await room.connect(url, ticket, { autoSubscribe: true, maxRetries: 0, peerConnectionTimeout: limitMs, websocketTimeout: limitMs, ...(only ? { rtcConfig: { iceServers: [...only], iceTransportPolicy: "relay" } } : {}) });
        return "open";
      } catch { return answered ? "shut" : "silent"; }
    },
    strictRelays: () => relays,
    async sendTone() {
      const context = new AudioContext(), tone = context.createOscillator(), loudness = context.createGain(), out = context.createMediaStreamDestination();
      loudness.gain.value = TONE_LOUDNESS;
      tone.connect(loudness).connect(out);
      tone.start();
      leaving.push(() => { tone.stop(); void context.close().catch(() => undefined); });
      void context.resume().catch(() => undefined);
      await room.localParticipant.publishTrack(out.stream.getAudioTracks()[0]!, { source: Track.Source.Microphone, dtx: false });
    },
    hears: limitMs => heard ? Promise.resolve(true) : new Promise(resolve => {
      const timer = setTimeout(() => resolve(false), limitMs);
      onHeard = () => { clearTimeout(timer); resolve(true); };
    }),
    async read() { const stats = await heard?.receiver?.getStats(); return stats ? readSoundNumbers(stats) : null; },
    async leave() { leaving.splice(0).forEach(run => run()); await room.disconnect(); },
  };
}
