import { requestSession, type HttpRequest, type HttpResponse } from "./middleware.js";
import { closeBookingNotice, listBookingNotices } from "../offices/bookingNotices.js";
import { cancelMeetingReservation, createMeetingReservation, listMeetingReservations, MeetingReservationCapacityExceeded, MeetingReservationConflict, restoreMeetingReservation } from "../offices/meetingReservations.js";

type Action = "list" | "create" | "cancel" | "restore" | "notices" | "close-notice";
type Handler = (request: HttpRequest, response: HttpResponse) => Promise<void>;
type App = { get(path: string, handler: Handler): unknown; post(path: string, handler: Handler): unknown; delete(path: string, handler: Handler): unknown };
type Service = Pick<typeof import("../offices/meetingReservations.js"), "listMeetingReservations" | "createMeetingReservation" | "cancelMeetingReservation" | "restoreMeetingReservation">
  & Pick<typeof import("../offices/bookingNotices.js"), "listBookingNotices" | "closeBookingNotice">;
/** Tells the realtime process about something that is stored already (infra/realtimeNotice.ts). */
type Notify = (action: string, body: Record<string, unknown>) => Promise<unknown>;
type Dependencies = { session: typeof requestSession; service: Service; notify: Notify };

function statusFor(error: unknown, action: Action) {
  if (error instanceof MeetingReservationConflict || error instanceof MeetingReservationCapacityExceeded) return 409;
  const message = error instanceof Error ? error.message : "";
  if (message.includes("PostgreSQL")) return 503;
  if (message.includes("access denied")) return 403;
  if (message.includes("not found") || message.includes("no longer available")) return action === "cancel" || action === "restore" ? 404 : 409;
  return 400;
}

function answer(action: Action, service: Service, username: string, isMaintainer: boolean, officeId: string, request: HttpRequest) {
  const reservationId = request.params.reservationId!;
  switch (action) {
    case "list": return service.listMeetingReservations(username, officeId, isMaintainer);
    case "create": return service.createMeetingReservation(username, isMaintainer, officeId, request.body);
    case "cancel": return service.cancelMeetingReservation(username, isMaintainer, officeId, reservationId);
    case "restore": return service.restoreMeetingReservation(username, isMaintainer, officeId, reservationId);
    case "notices": return service.listBookingNotices(username, officeId, isMaintainer);
    case "close-notice": return service.closeBookingNotice(username, officeId, reservationId);
  }
}

function handler(action: Action, dependencies: Dependencies): Handler {
  return async (request, response) => {
    response.setHeader("Cache-Control", "no-store");
    const session = await dependencies.session(request);
    if (!session) { response.status(401).json({ error: "Authentication required." }); return; }
    const officeId = request.params.officeId!;
    try {
      const result = await answer(action, dependencies.service, session.username, session.role === "maintainer", officeId, request);
      const bookedBy = "bookedBy" in result ? result.bookedBy : action === "restore" && "reservation" in result ? result.reservation.createdBy : null;
      if (bookedBy && bookedBy !== session.username) await dependencies.notify("members/bookings", { officeId, username: bookedBy });
      response.status(action === "create" ? 201 : 200).json(result);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not complete the meeting reservation request.";
      response.status(statusFor(error, action)).json({ error: message });
    }
  };
}

export function registerMeetingReservationEndpoints(app: App, overrides: Partial<Dependencies> & Pick<Dependencies, "notify">) {
  const dependencies = { session: requestSession, service: { listMeetingReservations, createMeetingReservation, cancelMeetingReservation, restoreMeetingReservation, listBookingNotices, closeBookingNotice }, ...overrides };
  app.get("/offices/:officeId/meeting-reservations", handler("list", dependencies));
  app.post("/offices/:officeId/meeting-reservations", handler("create", dependencies));
  app.delete("/offices/:officeId/meeting-reservations/:reservationId", handler("cancel", dependencies));
  app.post("/offices/:officeId/meeting-reservations/:reservationId/restore", handler("restore", dependencies));
  app.get("/offices/:officeId/booking-notices", handler("notices", dependencies));
  app.post("/offices/:officeId/booking-notices/:reservationId/close", handler("close-notice", dependencies));
}
