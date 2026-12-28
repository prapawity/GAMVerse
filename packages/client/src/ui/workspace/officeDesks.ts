import { serverText } from "../words/serverText";
import { isOfficeDeskChangeResult, isOfficeDeskSnapshot, type OfficeDeskChangeResult, type OfficeDeskSnapshot } from "@gammyverse/shared";
import { plainText } from "../entry/plainRequest";

export type DeskFetch = (url: string, init: RequestInit) => Promise<Response>;
export type OfficeDesksContext = { endpoint: string; officeId: string | null; username: string | null; sessionKey: string | null; configVersion: number };
export type OfficeDesksState = OfficeDeskSnapshot & { pendingDeskId: string | null; loading: boolean; error: string | null };
export type DeskChoice = "mine" | "taken" | "failed";
const INITIAL_CONFIG_VERSION = 0;
export const QUIET_RETRY_FIRST_MS = 2_000;
export const QUIET_RETRY_LONGEST_MS = 30_000;
const INVALID_RESPONSE_LABEL = "The desk service returned an invalid response.";
const UNAVAILABLE_LABEL = "Desk management is temporarily unavailable. Please try again.";
const STALE_DESKS_LABEL = "Desk information is updating. Refresh and try again.";
const MISSING_DESK_LABEL = "This desk no longer exists. Refresh the office and try again.";
const emptyState = (): OfficeDesksState => ({ desks: [], configVersion: INITIAL_CONFIG_VERSION, pendingDeskId: null, loading: false, error: null });
type ActiveOfficeDesksContext = OfficeDesksContext & { officeId: string; username: string; sessionKey: string };
type RequestContext = { epoch: number; sequence: number; quiet?: boolean; context: ActiveOfficeDesksContext };

const NO_DESKS: OfficeDesksState["desks"] = [];
/** Desks of an older map are not shown. The empty list is always the same one: whoever watches the list must not see a change with every draw. */
export const desksForMap = (state: OfficeDesksState, mapVersion: number): OfficeDesksState => state.configVersion < mapVersion ? { ...state, desks: NO_DESKS } : state;

export class OfficeDesksController {
  private context: OfficeDesksContext | null = null;
  private epoch = 0;
  private sequence = 0;
  private acceptedSequence = 0;
  private refreshSequence = 0;
  private mutationSequence = 0;
  private state = emptyState();
  private quietTimer: ReturnType<typeof setTimeout> | undefined;
  private quietFailures = 0;
  private readonly listeners = new Set<() => void>();
  constructor(private readonly fetcher: DeskFetch = (url, init) => fetch(url, init)) {}
  get snapshot() { return this.state; }
  readonly subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };
  matchesContext(context: OfficeDesksContext) {
    return this.context?.endpoint === context.endpoint && this.context.officeId === context.officeId
      && this.context.username === context.username && this.context.sessionKey === context.sessionKey;
  }
  configure(context: OfficeDesksContext) {
    const previous = this.context;
    this.context = context;
    if (!previous || previous.endpoint !== context.endpoint || previous.officeId !== context.officeId || previous.username !== context.username || previous.sessionKey !== context.sessionKey) {
      this.epoch += 1;
      this.acceptedSequence = 0;
      this.quietFailures = 0;
      clearTimeout(this.quietTimer);
      this.publish(emptyState());
    } else if (context.configVersion > this.state.configVersion) {
      this.publish({ ...this.state, desks: [] });
    }
  }
  /** The person asked for it: they read why it did not work. */
  readonly refresh = () => this.read(false);
  /** The app reads by itself. A failure is nothing the person did or can repair, so it is only tried again. */
  readonly refreshQuietly = () => this.read(true);
  private async read(quiet: boolean): Promise<void> {
    const request = this.requestContext();
    if (!request) return;
    clearTimeout(this.quietTimer);
    request.quiet = quiet;
    this.refreshSequence = request.sequence;
    this.publish({ ...this.state, loading: true, ...(quiet ? {} : { error: null }) });
    try {
      const payload = await this.fetchPayload(request, "", "GET");
      if (!this.current(request)) return;
      if (!isOfficeDeskSnapshot(payload) || !this.belongsToOffice(payload, request)) throw new Error(INVALID_RESPONSE_LABEL);
      if (this.accept(payload, request)) this.quietFailures = 0; else this.readAgainLater(request);
    } catch (error) {
      this.fail(request, error, this.refreshSequence);
    } finally {
      if (this.current(request) && request.sequence === this.refreshSequence) this.publish({ ...this.state, loading: false });
    }
  }
  private readAgainLater(request: RequestContext) {
    if (!request.quiet || !this.current(request) || request.sequence !== this.refreshSequence) return;
    clearTimeout(this.quietTimer);
    this.quietTimer = setTimeout(() => void this.refreshQuietly(), Math.min(QUIET_RETRY_LONGEST_MS, QUIET_RETRY_FIRST_MS * 2 ** this.quietFailures));
    this.quietFailures += 1;
  }
  readonly claim = (deskId: string) => this.change(deskId, "claim");
  /** The server may notify the room before the POST finishes. If a newer
   * read won that race, consult its owner before starting a desk journey. */
  readonly choose = async (id: string, apply: (result: OfficeDeskChangeResult) => void): Promise<DeskChoice> => {
    const epoch = this.epoch, username = this.context?.username;
    if (!username || this.state.canClaimDesk === false || this.state.pendingDeskId) return "failed";
    let conflict = false;
    const result = await this.change(id, "claim", () => { conflict = true; });
    if (epoch !== this.epoch) return "failed";
    if (result) apply(result);
    else await this.refresh();
    if (epoch !== this.epoch) return "failed";
    const owner = this.state.desks.find(desk => desk.id === id)?.ownerUsername;
    return owner === username ? "mine" : owner || conflict ? "taken" : "failed";
  };
  readonly unclaim = (deskId: string) => this.change(deskId, "unclaim");
  private publish(state: OfficeDesksState) {
    this.state = state;
    for (const listener of this.listeners) listener();
  }
  private requestContext(): RequestContext | null {
    if (!this.context?.officeId || !this.context.username || !this.context.sessionKey) return null;
    this.sequence += 1;
    const { officeId, username, sessionKey } = this.context;
    return { epoch: this.epoch, sequence: this.sequence, context: { ...this.context, officeId, username, sessionKey } };
  }
  private current(request: RequestContext) { return request.epoch === this.epoch; }
  private belongsToOffice(payload: OfficeDeskSnapshot, request: RequestContext) {
    return payload.desks.every(desk => desk.officeId === request.context.officeId);
  }
  private accept(payload: OfficeDeskSnapshot, request: RequestContext) {
    const minimumVersion = Math.max(this.context?.configVersion ?? INITIAL_CONFIG_VERSION, this.state.configVersion);
    if (payload.configVersion < minimumVersion) {
      if (this.state.configVersion < minimumVersion && !request.quiet) this.publish({ ...this.state, error: STALE_DESKS_LABEL });
      return false;
    }
    if (payload.configVersion === this.state.configVersion && request.sequence < this.acceptedSequence) return false;
    this.acceptedSequence = request.sequence;
    this.publish({ ...this.state, desks: payload.desks, canClaimDesk: payload.canClaimDesk ?? true, configVersion: payload.configVersion, error: null });
    return true;
  }
  private async fetchPayload(request: RequestContext, suffix: string, method: string, onConflict?: () => void): Promise<unknown> {
    const { endpoint, officeId } = request.context;
    const response = await this.fetcher(`${endpoint}/offices/${encodeURIComponent(officeId)}/desks${suffix}`, { method, credentials: "include" });
    const payload: unknown = await response.json().catch((error: unknown) => {
      if (error instanceof SyntaxError) throw new Error(INVALID_RESPONSE_LABEL);
      throw error;
    });
    if (!response.ok) {
      if (response.status === 409) onConflict?.();
      const message = typeof payload === "object" && payload !== null && "error" in payload && typeof payload.error === "string" ? serverText(payload.error) : UNAVAILABLE_LABEL;
      throw new Error(message);
    }
    return payload;
  }
  private fail(request: RequestContext, error: unknown, latestSequence: number) {
    if (!this.current(request) || request.sequence !== latestSequence || request.sequence < this.acceptedSequence) return;
    if (request.quiet) { this.readAgainLater(request); return; }
    this.publish({ ...this.state, error: plainText(error, UNAVAILABLE_LABEL) });
  }
  private async change(deskId: string, action: "claim" | "unclaim", onConflict?: () => void): Promise<OfficeDeskChangeResult | null> {
    if (this.state.pendingDeskId || (action === "claim" && this.state.canClaimDesk === false)) return null;
    const request = this.requestContext();
    if (!request) return null;
    if (!this.state.desks.some(desk => desk.id === deskId)) {
      this.publish({ ...this.state, error: MISSING_DESK_LABEL });
      return null;
    }
    this.mutationSequence = request.sequence;
    this.publish({ ...this.state, pendingDeskId: deskId, error: null });
    try {
      const payload = await this.fetchPayload(request, `/${encodeURIComponent(deskId)}/${action}`, "POST", onConflict);
      if (!this.current(request)) return null;
      if (!isOfficeDeskChangeResult(payload) || !this.belongsToOffice(payload, request)) throw new Error(INVALID_RESPONSE_LABEL);
      return this.accept(payload, request) ? payload : null;
    } catch (error) {
      this.fail(request, error, this.mutationSequence);
      return null;
    } finally {
      if (this.current(request) && request.sequence === this.mutationSequence) this.publish({ ...this.state, pendingDeskId: null });
    }
  }
}
