import { useEffect, useRef } from "react";
import { acceptInvitation, type InvitationResult, type OfficeInvite } from "./acceptInvitation";

/** A late answer must not open an office for another session or after leaving the lobby. */
export function useAcceptInvitation(endpoint: string, username: string | undefined, path: string, actions: {
  setBusy(busy: boolean): void;
  setError(error: string | null): void;
  enter(result: Extract<InvitationResult, { office: unknown }>): void;
  refresh(): void;
}) {
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => {
    pending.current?.abort();
    pending.current = null;
  }, [username, path]);

  return async (invite: OfficeInvite) => {
    if (!username || pending.current) return;
    const request = pending.current = new AbortController();
    actions.setBusy(true);
    actions.setError(null);
    try {
      const result = await acceptInvitation(endpoint, invite, { signal: request.signal });
      if (request.signal.aborted) return;
      if ("office" in result) actions.enter(result);
      else {
        actions.setError(result.problem);
        if (result.accepted) actions.refresh();
      }
    } finally {
      if (pending.current === request) pending.current = null;
      if (!pending.current) actions.setBusy(false);
    }
  };
}
