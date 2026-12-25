/** A refusal with a text that may be shown to the person, and the HTTP status that goes with it. */
export class OfficeActionError extends Error {
  constructor(readonly status: 400 | 403 | 404 | 409 | 423 | 503, message: string) { super(message); this.name = "OfficeActionError"; }
}
