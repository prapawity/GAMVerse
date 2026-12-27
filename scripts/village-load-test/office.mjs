import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { setTimeout as wait } from "node:timers/promises";
import {
  campusWorldFromConfig,
  generateVillage,
  isPositionWalkable,
  OfficeState,
  roomPropDefinition,
  roomPropSeatAnchors,
  roomPropSeatReference,
  villageVariantForOffice,
} from "../../packages/shared/src/index.ts";
import { makeWalkGrid, walkGridLineFree } from "../../packages/shared/src/walkGrid.ts";
import { MEMBERS, PEOPLE, TEAMS, TrialError, inZone, requireTrial } from "./checks.mjs";

const client = createRequire(new URL("../../packages/client/package.json", import.meta.url));
const { Client } = await import(client.resolve("@colyseus/sdk"));
const API = "https://localhost:12567";
const ORIGIN = "https://localhost:15173";
const REQUEST_TIMEOUT_MS = 30000;
const MAP_SEED = 7;
const LANE_HALF_WIDTH_M = 1.05;
const SQUARE_EDGE_MARGIN_M = 2;
const JOIN_BATCH_SIZE = 5;
const READY_POLL_MS = 50;

export function village() {
  const teamNames = Array.from({ length: TEAMS }, (_, i) => "Team " + (i + 1));
  const { layout, issues } = generateVillage({
    teamCount: TEAMS,
    peoplePerTeam: MEMBERS,
    teamNames,
    seed: MAP_SEED,
    variant: villageVariantForOffice(PEOPLE, TEAMS),
  });
  requireTrial(!issues.length, "Invalid test village");
  const seats = teamNames.flatMap((_, i) => {
    const zone = layout.zones.find((z) => z.id === "team-" + (i + 1) + "-table");
    requireTrial(zone?.kind === "meeting", "Missing meeting room");
    const places = layout.props.flatMap((prop) => {
      const def = roomPropDefinition(prop.asset);
      if (def?.interaction !== "sit") return [];
      return roomPropSeatAnchors(prop, def)
        .filter((s) => inZone(s, zone))
        .map((s) => ({ id: roomPropSeatReference(prop.id, s.index), zone: zone.id }));
    });
    requireTrial(places.length === MEMBERS, "Expected fourteen meeting seats per team");
    return places;
  });
  const square = layout.zones.find((z) => z.id === "square-1");
  const world = campusWorldFromConfig({ version: 1, layout });
  const grid = makeWalkGrid(world);
  const lanes = [];
  for (let z = square.z - square.depth / 2 + 1; z <= square.z + square.depth / 2 - 1; z++)
    for (
      let x = square.x - square.width / 2 + SQUARE_EDGE_MARGIN_M;
      x <= square.x + square.width / 2 - SQUARE_EDGE_MARGIN_M;
      x++
    )
      if (
        isPositionWalkable({ x, z }, world) &&
        walkGridLineFree(grid, { x: x - LANE_HALF_WIDTH_M, z }, { x: x + LANE_HALF_WIDTH_M, z })
      )
        lanes.push({ x, z });
  requireTrial(lanes.length >= PEOPLE && new Set(seats.map((s) => s.id)).size === PEOPLE, "Insufficient space");
  return { layout, square, lanes, seats };
}

export async function until(ready, timeoutMs, label) {
  const deadline = performance.now() + timeoutMs;
  while (performance.now() < deadline) {
    if (await ready()) return;
    await wait(READY_POLL_MS);
  }
  throw new TrialError("Timeout waiting for " + label);
}

async function account(username, index) {
  let cookie;
  async function request(path, data, method = "POST") {
    const response = await fetch(API + path, {
      method,
      redirect: "error",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      headers: { origin: ORIGIN, ...(cookie ? { cookie } : {}), "content-type": "application/json" },
      body: JSON.stringify(data),
    });
    requireTrial(response.ok, method + " " + path.split("/").at(-1) + " returned HTTP " + response.status);
    if (path === "/auth/register") {
      cookie = response.headers
        .getSetCookie()
        .map((x) => x.split(";")[0])
        .find((x) => x.startsWith("gv_session="));
      requireTrial(cookie, "No test account session");
    }
    return response.json();
  }
  await request("/auth/register", { username, displayName: "Member " + (index + 1), password: randomUUID() });
  await request("/auth/character", { characterId: "character-female-a" }, "PATCH");
  return {
    request,
    join: (officeId) =>
      new Client(API, { headers: { origin: ORIGIN, cookie } }).joinOrCreate(
        "office",
        { officeId, tab: randomUUID(), mapByHttp: true },
        OfficeState,
      ),
  };
}

async function join(member, officeId, seat) {
  const room = await member.join(officeId);
  const c = {
    room,
    seat,
    seq: 0,
    interrupted: false,
    zoneId: "",
    travel: "",
    self: () => room.state.players?.get(room.sessionId),
    grant: () => member.request("/media/meeting-token", { officeId, roomKey: seat.zone }),
  };
  const interrupt = () => {
    c.interrupted = true;
  };
  room.onDrop(interrupt);
  room.onReconnect(interrupt);
  room.onLeave(interrupt);
  room.onError(interrupt);
  room.onMessage("*", (type, payload) => {
    if (type === "media-zone") c.zoneId = payload?.zoneId ?? "";
    if (type === "auto-move-status") c.travel = payload.status;
  });
  return c;
}

export async function fillOffice({ layout, seats }, clients) {
  const prefix = "trial" + randomUUID().slice(0, 8);
  const owner = await account(prefix + "p0", 0);
  const { office } = await owner.request("/offices", { name: "Village trial " + prefix });
  const base = "/offices/" + office.id;
  const map = await owner.request(base + "/map", { layoutKind: "original", version: 1, configVersion: 1, layout }, "PUT");
  const saved = await owner.request(
    base + "/props",
    { layoutKind: "original", configVersion: 1, props: layout.props },
    "PUT",
  );
  requireTrial(map.config && saved.props.length === layout.props.length, "Could not save the whole village");
  // Use normal registrations and one-time invites. Nothing is inserted by SQL.
  for (let first = 0; first < PEOPLE; first += JOIN_BATCH_SIZE) {
    const results = await Promise.allSettled(
      seats.slice(first, first + JOIN_BATCH_SIZE).map(async (seat, j) => {
        const index = first + j;
        const username = prefix + "p" + index;
        const member = index === 0 ? owner : await account(username, index);
        if (index !== 0) {
          const { invite } = await owner.request(base + "/invites", { role: "member", username });
          await member.request("/office-invites/accept", { token: invite.token });
        }
        clients[index] = await join(member, office.id, seat);
      }),
    );
    const error = results.find((r) => r.status === "rejected");
    if (error) throw error.reason;
    if (clients.length % 35 === 0) console.log("Joined", clients.length);
  }
  await until(
    () => clients.every((c) => c.self() && c.room.state.players.size === PEOPLE),
    REQUEST_TIMEOUT_MS,
    "all rosters",
  );
}
