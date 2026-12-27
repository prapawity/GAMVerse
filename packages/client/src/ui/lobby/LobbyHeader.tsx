import { EntryTop } from "../entry/EntryPage";
import { Icon } from "../kit";
import { useWords } from "../words/useWords";
import "./LobbyHeader.css";

export function LobbyHeader({ onHelp, onAccount, onSettings }: { onSettings(): void; onHelp?: () => void; onAccount(): void }) {
  const say = useWords();
  return <EntryTop onSettings={onSettings}>
    {onHelp && <button type="button" className="k-btn is-quiet" aria-label={say("lobby.help")} title={say("lobby.help")} onClick={onHelp}><Icon name="help" /></button>}
    <button type="button" className="k-btn is-quiet" aria-label={say("lobby.account")} title={say("lobby.account")} onClick={onAccount}><Icon name="person" /></button>
  </EntryTop>;
}
