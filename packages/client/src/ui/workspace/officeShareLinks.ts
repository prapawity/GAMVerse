import { isEntryLink, isOfficeLinkKind, type OfficeLinkKind } from "@gammyverse/shared";

export type ShareOffice = { id: string; name: string; role: string };
export type LinkKind = OfficeLinkKind;
export type OfficeShareLink = { kind: LinkKind; id: string; createdAt: string; expiresAt: string };
type ManualCopy = { id: string; url: string };
export type Invite = Readonly<{
  kind: LinkKind; links: readonly OfficeShareLink[];
  busy: "loading" | "creating" | "copying" | "revoking" | null;
  error: "share.notLoaded" | "share.notClosed" | "share.oneNotMade" | "share.notMade" | "invite.ended" | "state.noRight" | "invite.wait" | null;
  manual: ManualCopy | null; copiedId: string | null; closed: boolean;
}>;
export type OfficeShareSnapshot = Invite & { office: ShareOffice | null };
export interface InviteActions {
  chooseLink(kind: LinkKind): void; makeLink(): void; copyLink(): void; refreshLinks(): void; revokeLink(id: string, kind: LinkKind): void;
}
export type OfficeShareRequest = (url: string, init: RequestInit) => Promise<Response>;
export const EMPTY_INVITE: Invite = { kind: "once", links: [], manual: null, busy: null, error: null, copiedId: null, closed: false };
const CLOSED_SNAPSHOT: OfficeShareSnapshot = { ...EMPTY_INVITE, office: null };

export function canManageOfficeShareLinks(role: string): boolean {
  return role === "owner" || role === "admin" || role === "maintainer";
}
function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function isShareLink(value: unknown): value is OfficeShareLink {
  return record(value) && isOfficeLinkKind(value.kind) && typeof value.id === "string" && value.id.length > 0 &&
    typeof value.createdAt === "string" && Number.isFinite(Date.parse(value.createdAt)) &&
    typeof value.expiresAt === "string" && Number.isFinite(Date.parse(value.expiresAt));
}
const active = (link: OfficeShareLink) => Date.parse(link.expiresAt) > Date.now();
const metadata = ({ kind, id, createdAt, expiresAt }: OfficeShareLink): OfficeShareLink => ({ kind, id, createdAt, expiresAt });

/** Ids are local to a link kind. Closing a different row leaves the current copy intact. */
export function withoutLink(invite: Invite, id: string, kind: LinkKind): Invite {
  return {
    ...invite, links: invite.links.filter(link => link.id !== id || link.kind !== kind),
    manual: invite.kind === kind && invite.manual?.id === id ? null : invite.manual,
    copiedId: invite.kind === kind && invite.copiedId === id ? null : invite.copiedId,
    busy: null, closed: true, error: null,
  };
}

/** Only a refused clipboard write leaves a URL on screen. Lists never supply URLs.
 * Closing, changing office or changing account invalidates even an in-flight write. */
export class OfficeShareLinks implements InviteActions {
  private state = CLOSED_SNAPSHOT;
  private generation = 0;
  private readonly listeners = new Set<() => void>();
  constructor(private readonly endpoint: string, private readonly origin: string,
    private readonly request: OfficeShareRequest = (url, init) => fetch(url, init),
    private readonly write: (url: string) => Promise<void> = url => navigator.clipboard.writeText(url)) {}
  get snapshot(): OfficeShareSnapshot { return this.state; }
  readonly read = (): OfficeShareSnapshot => this.state;
  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener); return () => { this.listeners.delete(listener); };
  };
  private update(change: Partial<OfficeShareSnapshot>) {
    this.state = { ...this.state, ...change };
    for (const listener of this.listeners) listener();
  }
  readonly close = () => { this.generation++; this.update(CLOSED_SNAPSHOT); };
  async open(office: ShareOffice, kind: LinkKind = "once") {
    this.close();
    if (!canManageOfficeShareLinks(office.role)) return;
    this.update({ office, kind });
    await this.refreshLinks();
  }
  readonly chooseLink = (kind: LinkKind) => {
    if (!this.state.busy && this.state.error !== "state.noRight" && this.state.kind !== kind)
      this.update({ kind, manual: null, copiedId: null, closed: false, error: null });
  };
  private async api(path: string, init: RequestInit) {
    const base = this.endpoint + "/offices/" + encodeURIComponent(this.state.office!.id);
    try {
      const response = await this.request(base + path, { credentials: "include", ...init });
      if (!response.ok) return { status: response.status, data: null };
      const data: unknown = response.status === 204 ? {} : await response.json();
      return { status: response.status, data: record(data) ? data : null };
    } catch { return { status: 0, data: null }; }
  }
  private fail(status: number, error: Invite["error"]) {
    if (status === 403 || status === 401) this.update({ ...EMPTY_INVITE, error: "state.noRight" });
    else this.update({ busy: null, error: status === 429 ? "invite.wait" : error });
  }
  private replaceLinks(links: readonly OfficeShareLink[]) {
    const { manual, copiedId, kind } = this.state;
    const id = manual?.id ?? copiedId;
    const ended = id && !links.some(link => link.kind === kind && link.id === id);
    if (ended) this.update({ links, manual: null, copiedId: null, error: "invite.ended" });
    else this.update({ links });
  }
  readonly expire = () => this.replaceLinks(this.state.links.filter(active));
  /** A background refresh must not erase a retry message or interrupt typing. */
  readonly refreshLinks = async (quiet = false) => {
    if (!this.state.office || this.state.busy) return;
    const generation = this.generation, before = this.state;
    if (!quiet) this.update({ busy: "loading", error: null });
    const { status, data } = await this.api("/share-links", { method: "GET" });
    if (generation !== this.generation || (quiet && before !== this.state)) return;
    const links = data?.links;
    if (!Array.isArray(links) || !links.every(isShareLink)) {
      this.update({ links: [], manual: null, copiedId: null });
      this.fail(status, "share.notLoaded"); return;
    }
    this.replaceLinks(links.filter(active).map(metadata));
    this.update({ busy: null, ...(this.state.error === "share.notLoaded" ? { error: null } : {}) });
  };
  readonly makeLink = async () => {
    const { office, busy, kind } = this.state;
    if (!office || busy || this.state.error === "state.noRight") return;
    const generation = this.generation, once = kind === "once";
    this.update({ busy: "creating", manual: null, error: null, copiedId: null, closed: false });
    const { status, data } = once
      ? await this.api("/invites", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ role: "user" }) })
      : await this.api("/share-links", { method: "POST" });
    if (generation !== this.generation) return;
    const result = once ? data?.invite : data?.link;
    const link = record(result) && { ...result, kind, createdAt: once ? new Date().toISOString() : result.createdAt };
    const address = { kind: once ? "join" : "share", token: record(result) && result.token };
    if (!isShareLink(link) || !active(link) || !isEntryLink(address)) {
      this.fail(status, once ? "share.oneNotMade" : "share.notMade"); return;
    }
    this.update({ links: [metadata(link), ...this.state.links.filter(active)] });
    const url = new URL("/" + address.kind + "/" + address.token, this.origin).href;
    await this.sendToClipboard({ id: link.id, url }, generation);
  };
  private async sendToClipboard(manual: ManualCopy, generation: number) {
    let copied = false;
    try { await this.write(manual.url); copied = true; } catch { /* The selected address lets the person copy by hand. */ }
    if (generation !== this.generation) return;
    const valid = this.state.links.some(link => link.kind === this.state.kind && link.id === manual.id && active(link));
    this.update({ busy: null, copiedId: valid && copied ? manual.id : null, manual: valid && !copied ? manual : null, error: valid ? null : "invite.ended" });
  }
  readonly copyLink = async () => {
    const { manual, busy } = this.state;
    if (!manual || busy) return;
    const generation = this.generation;
    // The first recipient might already have used the manually copied address.
    await this.refreshLinks();
    if (generation !== this.generation || this.state.manual !== manual) return;
    this.update({ busy: "copying" });
    await this.sendToClipboard(manual, generation);
  };
  readonly revokeLink = async (id: string, kind: LinkKind) => {
    if (this.state.busy || !this.state.links.some(link => link.kind === kind && link.id === id)) return;
    const generation = this.generation;
    this.update({ busy: "revoking", error: null, closed: false });
    const { status, data } = await this.api("/share-links/" + encodeURIComponent(id) + "?kind=" + kind, { method: "DELETE" });
    if (generation !== this.generation) return;
    if (!data) { this.fail(status, "share.notClosed"); return; }
    this.update(withoutLink(this.state, id, kind));
  };
}
