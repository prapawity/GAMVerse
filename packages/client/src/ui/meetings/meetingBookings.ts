import type { Said } from "../frame/said";
import type { Reservation } from "../office/bookings";

const CONFLICT = 409, NOT_THERE = 404;
type Request = (url: string, init: RequestInit) => Promise<Response>;
const browserRequest: Request = (url, init) => fetch(url, init);
/** null when it worked, otherwise what the person reads. */
export type BookingProblem = { readonly text: Said; /** Trying again can work. */ readonly retry: boolean } | null;

async function send(url: string, method: string, request: Request, body?: unknown): Promise<Response | null> {
  try { return await request(url, { method, credentials: "include", ...(body === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }) }); } catch { return null; }
}

export async function giveBackRoom(bookingUrl: string, request: Request = browserRequest): Promise<BookingProblem> {
  const response = await send(bookingUrl, "DELETE", request);
  if (response?.ok) return null;
  return response?.status === NOT_THERE ? { text: ["booking.goneAlready"], retry: false } : { text: ["booking.notGivenBack"], retry: true };
}

/** Takes a give-back back. The server allows it for a short time only. */
export async function bookAgain(bookingUrl: string, request: Request = browserRequest): Promise<BookingProblem> {
  const response = await send(`${bookingUrl}/restore`, "POST", request);
  if (response?.ok) return null;
  if (response?.status === CONFLICT) return { text: ["booking.takenMeanwhile"], retry: false };
  return response?.status === NOT_THERE ? { text: ["booking.tooLate"], retry: false } : { text: ["booking.notUndone"], retry: true };
}

/** The created record is authoritative even if a subsequent list refresh is slow or fails. */
export async function bookRoom(url: string, booking: { zoneId: string; title: string; attendeeCount: number; startsAt: string; endsAt: string }, request: Request = browserRequest): Promise<{ reservation: Reservation } | NonNullable<BookingProblem>> {
  const response = await send(url, "POST", request, booking);
  const body = await response?.json().catch(() => null) as { reservation?: Reservation; error?: string } | null;
  if (response?.ok && body?.reservation) return { reservation: body.reservation };
  if (response?.status === CONFLICT) {
    if (body?.error === "The requested attendee count exceeds this room's configured seating capacity.") return { text: ["rooms.notEnoughSeats"], retry: false };
    if (body?.error === "That meeting room is no longer available.") return { text: ["way.roomGone"], retry: false };
    return { text: ["booking.takenMeanwhile"], retry: false };
  }
  return { text: ["booking.notBooked"], retry: true };
}
