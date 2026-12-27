import { Button } from "../kit";
import { useWords } from "../words/useWords";

/** Only suggest actions that are available beside the guide. */
export function LobbyGuide({ canEnter, canCreate, onClose }: { canEnter: boolean; canCreate: boolean; onClose(): void }) {
  const say = useWords();
  return <section className="e-guide" aria-labelledby="lobby-guide-title"><h2 id="lobby-guide-title">{say("guide.title")}</h2>
    <ol>
      {canEnter && <li>{say("guide.enter")}</li>}
      <li>{say("guide.invited")}</li>
      {canCreate && <li>{say("guide.create")}</li>}
    </ol>
    <Button icon="tick" word={say("guide.gotIt")} onPress={onClose} />
  </section>;
}
