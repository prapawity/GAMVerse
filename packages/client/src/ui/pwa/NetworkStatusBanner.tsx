import { useEffect, useState } from "react";
import { useWords } from "../words/useWords";

export function NetworkStatusBanner() {
  const say = useWords();
  const [online, setOnline] = useState(() => navigator.onLine);

  useEffect(() => {
    const setOnlineState = () => setOnline(navigator.onLine);
    window.addEventListener("online", setOnlineState);
    window.addEventListener("offline", setOnlineState);
    return () => {
      window.removeEventListener("online", setOnlineState);
      window.removeEventListener("offline", setOnlineState);
    };
  }, []);

  if (online) return null;
  return (
    <div className="network-status-banner" role="status">
      <strong>{say("app.offline")}</strong> {say("app.offlineHelp")}
    </div>
  );
}
