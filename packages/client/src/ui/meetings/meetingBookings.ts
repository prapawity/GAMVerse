import type { Said } from "../frame/said";

const CONFLICT = 409, NOT_THERE = 404;
type Request = (url: string, init: RequestInit) => Promise<Response>;
const browserRequest: Request = (url, init) => fetch(url, init);
/** null when it worked, otherwise what the person reads. */
export type BookingProblem = { readonly text: Said; /** Trying again can work. */ readonly retry: boolean } | null;

async function send(url: string, method: string, request: Request, body?: unknown): Promise<number | null> {
  try { return (await request(url, { method, credentials: "include", ...(body === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }) })).status; } catch { return null; }
}
const worked = (status: number | null) => status !== null && status >= 200 && status < 300;

export async function giveBackRoom(bookingUrl: string, request: Request = browserRequest): Promise<BookingProblem> {
  const status = await send(bookingUrl, "DELETE", request);
  if (worked(status)) return null;
  return status === NOT_THERE ? { text: ["booking.goneAlready"], retry: false } : { text: ["booking.notGivenBack"], retry: true };
}

/** Takes a give-back back. The server allows it for a short time only. */
export async function bookAgain(bookingUrl: string, request: Request = browserRequest): Promise<BookingProblem> {
  const status = await send(`${bookingUrl}/restore`, "POST", request);
  if (worked(status)) return null;
  if (status === CONFLICT) return { text: ["booking.takenMeanwhile"], retry: false };
  return status === NOT_THERE ? { text: ["booking.tooLate"], retry: false } : { text: ["booking.notUndone"], retry: true };
}

export async function bookRoom(url: string, booking: { zoneId: string; title: string; attendeeCount: number; startsAt: string; endsAt: string }, request: Request = browserRequest): Promise<BookingProblem> {
  const status = await send(url, "POST", request, booking);
  if (worked(status)) return null;
  return status === CONFLICT ? { text: ["booking.takenMeanwhile"], retry: false } : { text: ["booking.notBooked"], retry: true };
}
