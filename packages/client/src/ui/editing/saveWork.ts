import { serverText } from "../words/serverText";
import { readOfficeLayoutKind, readRoomLayout, samePropContent, withExplicitGround, type OfficeLayoutKind, type RoomLayout, type RoomLayoutProp } from "@gammyverse/shared";
import { diffProps } from "../../world/props/incrementalProps";
import { PLAIN_WORDS } from "../entry/plainRequest";
import { EDITOR_WORDS } from "./editorWords";
import { propName, sameContent, sameRooms } from "./mapMerge";

/** The server takes this many changes in one request (packages/server/src/offices/propOps.ts). */
const CHANGES_PER_REQUEST = 500;
const SIGNED_OUT = 401, CONFLICT = 409, SWITCHED_OFF = 423, TOO_FAST = 429, SERVER_FAULT = 500;

export type SaveRequest = (url: string, init: RequestInit) => Promise<Response>;
/** retry: nothing is wrong with the work itself, so the same save can work a moment later. */
export type SaveProblem = { text: string; retry: boolean; switchedOff?: boolean; layoutChanged?: boolean };
type Office = { layoutKind?: OfficeLayoutKind; url: string; request?: SaveRequest; online?: () => boolean };
type Answer = { status: number; body: Record<string, unknown> };

const browserRequest: SaveRequest = (url, init) => fetch(url, init);
const browserOnline = () => typeof navigator === "undefined" || navigator.onLine !== false;

async function send({ url, request = browserRequest, online = browserOnline, layoutKind = "original" }: Office, path: string, method: string, body: unknown): Promise<Answer | SaveProblem> {
  let response: Response;
  try { response = await request(`${url}${path}`, { method, credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...(body as Record<string, unknown>), layoutKind }) }); }
  catch { return { text: online() ? EDITOR_WORDS.noAnswer : `${EDITOR_WORDS.offline} ${EDITOR_WORDS.offlineAgain}`, retry: true }; }
  const answer = await response.json().catch(() => null) as Record<string, unknown> | null;
  if (response.status === CONFLICT && answer?.code === "layout-changed") return { text: EDITOR_WORDS.layoutChanged, retry: false, layoutChanged: true };
  if (response.ok && answer || response.status === CONFLICT && answer && ("config" in answer || Array.isArray(answer.conflicts))) return { status: response.status, body: answer };
  if (response.status === SIGNED_OUT) return { text: PLAIN_WORDS.signedOut, retry: false };
  if (response.status === TOO_FAST) return { text: EDITOR_WORDS.tooFast, retry: true };
  if (typeof answer?.error !== "string" || response.status >= SERVER_FAULT) return { text: EDITOR_WORDS.noAnswer, retry: true };
  return { text: EDITOR_WORDS.refused(serverText(answer.error)), retry: false, switchedOff: response.status === SWITCHED_OFF };
}
const failed = (answer: Answer | SaveProblem): answer is SaveProblem => "retry" in answer;

type Change = ({ op: "upsert"; prop: RoomLayoutProp } | { op: "remove"; id: string }) & { base?: RoomLayoutProp };
export type FurnitureSaved = { props: RoomLayoutProp[]; version: number | null; newestKept: string[]; /** Shown names of those who changed these things, when the server knows all of them. */ keptFrom: string[] };

/**
 * Sends only what this person changed, each thing with the copy it started from, so the work of others on other things
 * stays. Where somebody else changed the same thing the newest stays and is named. Sending twice does no harm.
 * `unanswered`: earlier saves without an answer. A thing that stands as one of them left it is mine, not somebody else's.
 */
export async function saveFurniture(office: Office, base: readonly RoomLayoutProp[], draft: readonly RoomLayoutProp[], unanswered: readonly (readonly RoomLayoutProp[])[] = []): Promise<FurnitureSaved | SaveProblem> {
  const before = new Map(base.map((prop) => [prop.id, prop])), diff = diffProps(base, draft);
  let ops: Change[] = [
    ...diff.added.map((prop) => ({ op: "upsert" as const, prop })),
    ...diff.changed.map((prop) => ({ op: "upsert" as const, prop, base: before.get(prop.id) })),
    ...diff.removed.map((id) => ({ op: "remove" as const, id, base: before.get(id) })),
  ];
  const current = new Map<string, RoomLayoutProp | null>(), people = new Map<string, string | null>();
  let version: number | null = null;
  const sentBefore = new Set(unanswered.flat());
  // The second round is only for my own earlier save that arrived without an answer.
  for (let round = 0; round < 2 && ops.length > 0; round += 1) {
    const again: Change[] = [];
    for (let from = 0; from < ops.length; from += CHANGES_PER_REQUEST) {
      const part = ops.slice(from, from + CHANGES_PER_REQUEST), answer = await send(office, "/props/ops", "POST", { ops: part });
      if (failed(answer)) return answer;
      if (typeof answer.body.configVersion === "number") version = answer.body.configVersion;
      for (const conflict of (answer.body.conflicts ?? []) as { id: string; current: RoomLayoutProp | null; changedBy?: string | null }[]) {
        const newest = conflict.current ?? null, change = part.find((item) => (item.op === "remove" ? item.id : item.prop.id) === conflict.id);
        if (round === 0 && newest && change && [...sentBefore].some((prop) => prop.id === conflict.id && samePropContent(prop, newest))) again.push({ ...change, base: newest });
        else { current.set(conflict.id, newest); people.set(conflict.id, conflict.changedBy ?? null); }
      }
    }
    ops = again;
  }
  const mine = new Map(draft.map((prop) => [prop.id, prop]));
  const props = draft.flatMap((prop) => (current.has(prop.id) ? current.get(prop.id) ?? [] : prop));
  const broughtBack = [...current].flatMap(([id, prop]) => (prop && !mine.has(id) ? [prop] : []));
  return { props: [...props, ...broughtBack], version, newestKept: [...current].map(([id, prop]) => propName((mine.get(id) ?? before.get(id) ?? prop)!)), keptFrom: [...people.values()].includes(null) ? [] : [...new Set(people.values())] as string[] };
}

/** The server reads every map the same way before it saves it. */
const asSaved = (layout: RoomLayout) => readRoomLayout({ layout });
export type MapConflict = { newest: RoomLayout; version: number; person: string | null };
export type MapSaveOutcome =
  | { kind: "saved"; layout: RoomLayout; version: number; desksVersion: number | null; furnitureVersion: number | null; newestKept: string[]; keptFrom: string[] }
  | ({ kind: "conflict" } & MapConflict)
  /** Rooms are saved before furniture, because furniture is checked against the saved rooms. `base` is what the server has by now. */
  | { kind: "problem"; problem: SaveProblem; base: RoomLayout; version: number };

/** `unanswered`: earlier saves without an answer. When the newest map is one of them, nobody was faster than this person. */
export async function saveMap(office: Office, base: RoomLayout, draft: RoomLayout, version: number, unanswered: readonly RoomLayout[] = []): Promise<MapSaveOutcome> {
  let saved = base, savedVersion = version, desksVersion: number | null = null;
  const put = (expected: number) => send(office, "/map", "PUT", { version: 1, configVersion: expected, layout: withExplicitGround(draft) });
  if (!sameRooms(base, draft)) {
    let answer = await put(version);
    for (let again = false; ; again = true) {
      if (failed(answer)) return { kind: "problem", problem: answer, base, version };
      const { config, configVersion } = answer.body;
      if (typeof configVersion !== "number" || !config) return { kind: "problem", problem: { text: EDITOR_WORDS.noAnswer, retry: true }, base, version };
      if (readOfficeLayoutKind(config) !== (office.layoutKind ?? "original")) return { kind: "problem", problem: { text: EDITOR_WORDS.layoutChanged, retry: false, layoutChanged: true }, base, version };
      const newest = readRoomLayout(config);
      if (answer.status === CONFLICT && !sameRooms(newest, asSaved(draft))) {
        if (!again && unanswered.some((earlier) => sameRooms(newest, asSaved(earlier)))) { answer = await put(configVersion); continue; }
        return { kind: "conflict", newest, version: configVersion, person: typeof answer.body.changedBy === "string" ? answer.body.changedBy : null };
      }
      saved = { ...newest, props: base.props };
      savedVersion = configVersion;
      if (typeof answer.body.desksVersion === "number") desksVersion = answer.body.desksVersion;
      break;
    }
  }
  const furniture = sameContent(base.props, draft.props) ? { props: draft.props, version: null, newestKept: [], keptFrom: [] } : await saveFurniture(office, base.props, draft.props);
  if ("retry" in furniture) return { kind: "problem", problem: furniture, base: saved, version: savedVersion };
  return { kind: "saved", layout: { ...saved, props: furniture.props }, version: savedVersion, desksVersion, furnitureVersion: furniture.version, newestKept: furniture.newestKept, keptFrom: furniture.keptFrom };
}

/** Puts the unsaved map, and its furniture when that changed too, beside the earlier versions of the office. True when the server has all of it. */
export async function keepAside(office: Office, base: RoomLayout, mine: RoomLayout): Promise<boolean> {
  const map = await send(office, "/versions/kept/map", "POST", { layout: withExplicitGround({ ...mine, props: [] }) });
  if (failed(map)) return false;
  if (sameContent(base.props, mine.props)) return true;
  return !failed(await send(office, "/versions/kept/props", "POST", { layout: { props: mine.props } }));
}
