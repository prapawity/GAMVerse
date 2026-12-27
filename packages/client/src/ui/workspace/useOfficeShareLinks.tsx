import { useEffect, useLayoutEffect, useState, useSyncExternalStore } from "react";
import { EMPTY_INVITE, OfficeShareLinks, type ShareOffice } from "./officeShareLinks";
import { ShareOfficeDialog } from "./ShareOfficeDialog";

const REFRESH_LINKS_MS = 15_000;

export function useOfficeShareLinks(endpoint: string, origin: string, sessionKey: string | null, panel: ShareOffice | null) {
  const [shares] = useState(() => new OfficeShareLinks(endpoint, origin));
  const state = useSyncExternalStore(shares.subscribe, shares.read);
  const [listed, setListed] = useState(false);
  const id = panel?.id, role = panel?.role, name = panel?.name;
  useLayoutEffect(() => {
    if (id && role && name) {
      setListed(false);
      void shares.open({ id, role, name });
    }
    return shares.close;
  }, [shares, sessionKey, id, role, name]);
  useEffect(() => {
    if (!state.office || state.error === "state.noRight") return;
    const refresh = () => { if (!document.hidden) void shares.refreshLinks(true); };
    const timer = window.setInterval(refresh, REFRESH_LINKS_MS);
    window.addEventListener("focus", refresh);
    return () => { window.clearInterval(timer); window.removeEventListener("focus", refresh); };
  }, [shares, state.office, state.error]);
  useEffect(() => {
    if (!state.links.length) return;
    const until = Math.min(...state.links.map(link => Date.parse(link.expiresAt)));
    const timer = window.setTimeout(shares.expire, Math.max(0, until - Date.now()));
    return () => window.clearTimeout(timer);
  }, [shares, state.links]);
  return {
    open: (office: ShareOffice) => { setListed(true); void shares.open(office, "many"); },
    invite: !listed && id && state.office?.id === id ? state : EMPTY_INVITE,
    actions: shares,
    dialog: listed && !panel && state.office && <ShareOfficeDialog state={state} actions={shares} onClose={shares.close} />,
  };
}
