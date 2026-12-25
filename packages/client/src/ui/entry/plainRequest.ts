import { serverText } from "../words/serverText";
import { requestSignal } from "./requestSignal";

/** Longer than any normal answer. A person never waits longer than this without a way out. */
export const REQUEST_LIMIT_MS = 15_000;
const LONGEST_ANSWER_CHARACTERS = 300;
const HTTP_UNAUTHORIZED = 401;
/** What a proxy answers for a server that is away. */
const SERVER_AWAY_STATUS: readonly number[] = [502, 503, 504];

export const PLAIN_WORDS = {
  offline: "You have no internet connection. Check it, then try again.",
  away: "GAMVerse is not answering right now. Wait a moment, then try again.",
  signedOut: "Your sign-in has ended. Sign in again to go on.",
};

export type PlainFailure = { kind: "offline" | "away" | "signedOut" | "refused"; status?: number; reason?: string; suggestion?: string; /** Everything the server said, for callers that know more about it. */ answer?: unknown };
/** A failure whose message is written for people. */
export class PlainError extends Error {
  constructor(message: string, readonly failure: PlainFailure) { super(message); this.name = "PlainError"; }
}

const browserIsOffline = () => typeof navigator !== "undefined" && navigator.onLine === false;
/** A lost request, an answer that is no JSON, or a time limit: in all of them the server did not answer. */
const noAnswer = (cause: unknown): boolean => cause instanceof TypeError || cause instanceof SyntaxError || (cause instanceof DOMException && (cause.name === "TimeoutError" || cause.name === "NetworkError"));
const programText = (cause: Error): boolean => cause instanceof DOMException || cause instanceof RangeError || cause instanceof ReferenceError || "code" in cause;

/** For devices and work inside the browser: our own sentences pass; texts of the browser and the program never do. */
export function ownText(cause: unknown, fallback: string): string {
  return cause instanceof Error && !noAnswer(cause) && !programText(cause) && cause.message ? cause.message : fallback;
}

/** The way from a failed request to the screen. A lost request says what is wrong with the line. */
export function plainText(cause: unknown, fallback: string, offline = browserIsOffline()): string {
  if (!(cause instanceof PlainError) && noAnswer(cause)) return offline ? PLAIN_WORDS.offline : PLAIN_WORDS.away;
  return ownText(cause, fallback);
}

export type PlainRequest = {
  method?: string;
  body?: unknown;
  /** What to say when the server gives no reason. */
  failure: string;
  /** A wrong password also answers 401, so sign-in forms show the server's own sentence. */
  signIn?: boolean;
  signal?: AbortSignal;
  limitMs?: number;
  fetcher?: typeof fetch;
  offline?: () => boolean;
};

/** One request with a time limit. It fails only with a PlainError, or with the abort of the given signal. */
export async function requestJson<T>(url: string, options: PlainRequest): Promise<T> {
  const { method = "GET", body, failure, signIn = false, signal, limitMs = REQUEST_LIMIT_MS, fetcher = fetch, offline = browserIsOffline } = options;
  // Outside of the try, so that a fault of our own is never called a silent server.
  const content = body === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
  const limited = requestSignal(limitMs, signal);
  let response: Response, answer: unknown;
  try {
    response = await fetcher(url, { method, credentials: "include", cache: "no-store", signal: limited.signal, ...content });
    const text = await response.text();
    answer = readJson(text);
    if (response.ok && answer === undefined && text.trim() !== "") throw new SyntaxError("not JSON");
  } catch (cause) {
    if (signal?.aborted) throw cause;
    const lost = offline();
    throw new PlainError(lost ? PLAIN_WORDS.offline : PLAIN_WORDS.away, { kind: lost ? "offline" : "away" });
  } finally { limited.done(); }
  if (response.ok) return (answer ?? {}) as T;
  const { error, reason, suggestion } = (typeof answer === "object" && answer !== null ? answer : {}) as Record<string, unknown>;
  const said = typeof error === "string" && error !== "" && error.length <= LONGEST_ANSWER_CHARACTERS ? serverText(error) : undefined;
  const more = { status: response.status, ...(answer === undefined ? {} : { answer }), ...(typeof reason === "string" ? { reason } : {}), ...(typeof suggestion === "string" ? { suggestion } : {}) };
  if (response.status === HTTP_UNAUTHORIZED && !signIn) throw new PlainError(PLAIN_WORDS.signedOut, { kind: "signedOut", ...more });
  if (!said && SERVER_AWAY_STATUS.includes(response.status)) throw new PlainError(PLAIN_WORDS.away, { kind: "away", ...more });
  throw new PlainError(said ?? failure, { kind: "refused", ...more });
}

function readJson(text: string): unknown {
  try { return JSON.parse(text); } catch { return undefined; }
}
