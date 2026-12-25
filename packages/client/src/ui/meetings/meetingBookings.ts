/** After giving a room back, Undo stands there this long. The server takes it a little longer, for a slow line. */
export const BOOKING_UNDO_MS = 10_000;
const CONFLICT = 409, NOT_THERE = 404;

export const BOOKING_WORDS = {
  giveBack: "Give this room back",
  givenBack: (title: string, room: string) => `Given back: ${title}, ${room}.`,
  undo: "Undo",
  /** An admin gave back the room of somebody else. */
  notTold: (name: string) => `${name} booked it and does not know yet.`,
  writeTo: (name: string) => `Write to ${name}`,
  notGivenBack: "The room is still booked: the office did not answer. Try again.",
  goneAlready: "This booking is not there any more.",
  notUndone: "The room is not booked again yet: the office did not answer. Press Undo again.",
  taken: "Somebody else booked the room in the meantime. Choose another time or room.",
  tooLate: "It is too late to undo this. Book the room again.",
};

type Request = (url: string, init: RequestInit) => Promise<Response>;
const browserRequest: Request = (url, init) => fetch(url, init);
/** null when it worked, otherwise what the person reads. */
export type BookingProblem = { text: string; /** Trying again can work. */ retry: boolean } | null;

async function send(url: string, method: string, request: Request): Promise<number | null> {
  try { return (await request(url, { method, credentials: "include" })).status; } catch { return null; }
}
const worked = (status: number | null) => status !== null && status >= 200 && status < 300;

export async function giveBackRoom(bookingUrl: string, request: Request = browserRequest): Promise<BookingProblem> {
  const status = await send(bookingUrl, "DELETE", request);
  if (worked(status)) return null;
  return status === NOT_THERE ? { text: BOOKING_WORDS.goneAlready, retry: false } : { text: BOOKING_WORDS.notGivenBack, retry: true };
}

export async function bookAgain(bookingUrl: string, request: Request = browserRequest): Promise<BookingProblem> {
  const status = await send(`${bookingUrl}/restore`, "POST", request);
  if (worked(status)) return null;
  if (status === CONFLICT) return { text: BOOKING_WORDS.taken, retry: false };
  return status === NOT_THERE ? { text: BOOKING_WORDS.tooLate, retry: false } : { text: BOOKING_WORDS.notUndone, retry: true };
}
