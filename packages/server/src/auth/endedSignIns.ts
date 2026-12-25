type Listener = (username: string) => void;
let listener: Listener = () => {};

/** The API sets this once. The account code stays free of the realtime service. */
export function onSignInsEnded(next: Listener) { listener = next; }

/** Call after the sign-ins of a person were ended in the database, so that open connections of them end too. */
export function signInsEnded(username: string) { listener(username); }
