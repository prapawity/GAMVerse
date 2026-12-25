type MeetingParticipant = { sessionId: string; displayName: string };
type RecordingRequest = {
  requestId: string;
  zoneId: string;
  requesterSessionId: string;
  requesterName: string;
  participants: Map<string, string>;
  accepted: Set<string>;
  started: boolean;
  timer: ReturnType<typeof setTimeout>;
};
type Send = (sessionId: string, event: string, payload: unknown) => void;

const CONSENT_TIMEOUT_MS = 60_000;
const REQUEST_COOLDOWN_MS = 3_000;

const ARRIVAL_LABEL = "Somebody new entered, so the recording ended. Ask everyone again to continue.";
const ARRIVAL_BEFORE_START_LABEL = "Somebody new entered. Ask everyone again to record.";

/** Ephemeral, all-participant consent gate for local-only meeting captures. */
export class MeetingRecordingConsent {
  private readonly requests = new Map<string, RecordingRequest>();
  private readonly lastRequestAt = new Map<string, number>();

  constructor(private readonly participants: (zoneId: string) => readonly MeetingParticipant[], private readonly send: Send) {}

  request(sessionId: string, zoneId: string, requestId: string, now = Date.now()) {
    if (now - (this.lastRequestAt.get(sessionId) ?? -Infinity) < REQUEST_COOLDOWN_MS) return false;
    this.lastRequestAt.set(sessionId, now);
    if (this.requests.has(zoneId)) return false;
    const members = this.participants(zoneId);
    const requester = members.find(member => member.sessionId === sessionId);
    if (!requester || members.length === 0) return false;
    const participants = new Map(members.map(member => [member.sessionId, member.displayName]));
    const request: RecordingRequest = {
      requestId, zoneId, requesterSessionId: sessionId, requesterName: requester.displayName, participants,
      accepted: new Set([sessionId]), started: false,
      timer: setTimeout(() => this.finish(zoneId, "expired"), CONSENT_TIMEOUT_MS),
    };
    this.requests.set(zoneId, request);
    for (const member of members) {
      if (member.sessionId === sessionId) continue;
      this.send(member.sessionId, "meeting-recording-consent-request", { zoneId, requestId, requesterName: requester.displayName });
    }
    this.send(sessionId, "meeting-recording-state", { zoneId, requestId, status: members.length === 1 ? "approved" : "awaiting-consent", requesterName: requester.displayName, participantCount: members.length });
    if (members.length === 1) clearTimeout(request.timer);
    return true;
  }

  consent(sessionId: string, zoneId: string, requestId: string, accepted: boolean) {
    const request = this.requests.get(zoneId);
    if (!request || request.requestId !== requestId || request.started || !request.participants.has(sessionId) || request.accepted.has(sessionId)) return false;
    if (!accepted) {
      this.finish(zoneId, "declined", request.participants.get(sessionId));
      return true;
    }
    request.accepted.add(sessionId);
    this.reportConsent(request);
    return true;
  }

  /** Approves once everybody who is still in the room has agreed. */
  private reportConsent(request: RecordingRequest) {
    const participants = [...request.participants.keys()];
    const acceptedCount = participants.filter(id => request.accepted.has(id)).length;
    if (acceptedCount === participants.length) {
      clearTimeout(request.timer);
      this.broadcast(request, { status: "approved", requesterName: request.requesterName, participantCount: participants.length });
    } else {
      this.send(request.requesterSessionId, "meeting-recording-state", { zoneId: request.zoneId, requestId: request.requestId, status: "consent-progress", acceptedCount, participantCount: participants.length });
    }
  }

  started(sessionId: string, zoneId: string, requestId: string) {
    const request = this.requests.get(zoneId);
    if (!request || request.requestId !== requestId || request.requesterSessionId !== sessionId || request.started || [...request.participants.keys()].some(id => !request.accepted.has(id))) return false;
    request.started = true;
    clearTimeout(request.timer);
    this.broadcast(request, { status: "recording", requesterName: request.requesterName, participantCount: request.participants.size });
    return true;
  }

  stop(sessionId: string, zoneId: string, requestId: string) {
    const request = this.requests.get(zoneId);
    if (!request || request.requestId !== requestId || request.requesterSessionId !== sessionId) return false;
    this.finish(zoneId, "stopped");
    return true;
  }

  /**
   * Tells one person how things stand, for example after a lost connection. Messages may have been missed meanwhile, so
   * a request the person still believes in is called off, and a question that is still open is asked again.
   */
  report(sessionId: string, zoneId: string, askedRequestId: string) {
    const running = this.requests.get(zoneId);
    const request = running?.participants.has(sessionId) ? running : undefined;
    if (request?.requestId !== askedRequestId) this.send(sessionId, "meeting-recording-state", { zoneId, requestId: askedRequestId, status: "none" });
    if (!request) return;
    if (!request.started) {
      if (sessionId === request.requesterSessionId) this.reportConsent(request);
      else if (!request.accepted.has(sessionId)) this.send(sessionId, "meeting-recording-consent-request", { zoneId, requestId: request.requestId, requesterName: request.requesterName });
      return;
    }
    this.send(sessionId, "meeting-recording-state", this.payload(request, { status: "recording", requesterName: request.requesterName, participantCount: request.participants.size }));
  }

  /** Everybody who stays has agreed already, so only the person who records can end it by leaving. */
  left(sessionId: string, zoneId: string) {
    const request = this.requests.get(zoneId);
    if (!request?.participants.has(sessionId)) return;
    if (sessionId === request.requesterSessionId) { this.finish(zoneId, request.started ? "stopped" : "cancelled"); return; }
    const waitedFor = !request.accepted.has(sessionId);
    request.participants.delete(sessionId);
    if (!request.started && waitedFor) this.reportConsent(request);
  }

  /** A new voice needs its own consent. Somebody who agreed before and comes back does not end the recording. */
  arrived(sessionId: string, zoneId: string, displayName: string) {
    const request = this.requests.get(zoneId);
    if (!request) return;
    if (request.accepted.has(sessionId)) request.participants.set(sessionId, displayName);
    else this.finish(zoneId, "cancelled", undefined, request.started ? ARRIVAL_LABEL : ARRIVAL_BEFORE_START_LABEL);
  }

  disconnect(sessionId: string) {
    for (const zoneId of [...this.requests.keys()]) this.left(sessionId, zoneId);
    this.lastRequestAt.delete(sessionId);
  }

  dispose() {
    for (const request of this.requests.values()) clearTimeout(request.timer);
    this.requests.clear();
    this.lastRequestAt.clear();
  }

  private payload(request: RecordingRequest, extra: Record<string, unknown>) {
    return { zoneId: request.zoneId, requestId: request.requestId, requesterSessionId: request.requesterSessionId, ...extra };
  }

  private broadcast(request: RecordingRequest, extra: Record<string, unknown>) {
    const payload = this.payload(request, extra);
    for (const sessionId of request.participants.keys()) this.send(sessionId, "meeting-recording-state", payload);
  }

  private finish(zoneId: string, status: "declined" | "expired" | "stopped" | "cancelled", declinedBy?: string, message?: string) {
    const request = this.requests.get(zoneId);
    if (!request) return;
    clearTimeout(request.timer);
    this.requests.delete(zoneId);
    this.broadcast(request, { status, ...(declinedBy ? { declinedBy } : {}), ...(message ? { message } : {}) });
  }
}
