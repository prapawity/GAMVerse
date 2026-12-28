import type { Room } from "livekit-client";

type Config = { iceServers?: RTCIceServer[] };
type ConfigMaker = { makeRTCConfiguration(answer?: unknown): Config };

/** Relays stay. A server that only tells a browser its own address goes: the voice server nearly always sees that address by itself. */
export function relaysOnly(servers: readonly RTCIceServer[]): RTCIceServer[] {
  return servers
    .map(server => ({ ...server, urls: [server.urls].flat().filter(url => !/^stuns?:/i.test(url)) }))
    .filter(server => server.urls.length > 0);
}

/**
 * LiveKit names three public STUN servers when none is configured. Each socket of the browser then talks to several
 * addresses, and on a Mac with a network filter closing such a socket takes a second. Chrome closes them one after
 * the other, so leaving a talk stopped every connection of the browser for seconds.
 * Only a voice server behind a strict router needs them, so a session whose way did not open once uses them again
 * (`VoiceTries.needsEveryServer`).
 * The library has no setting that drops them and keeps the relays, so this wraps the place that reads them.
 */
export function askNoPublicStun(room: Room): void {
  const engine = room.engine as unknown as ConfigMaker, make = engine.makeRTCConfiguration;
  if (typeof make !== "function") return;
  engine.makeRTCConfiguration = function (answer) {
    const config = make.call(this, answer);
    return config.iceServers ? { ...config, iceServers: relaysOnly(config.iceServers) } : config;
  };
}
