import { Button } from "../kit";
import { useWords } from "../words/useWords";

/** How this page works, in three lines. It stands in the page above the list, so it lies over nothing. */
export function LobbyGuide({ onClose }: { onClose(): void }) {
  const say = useWords();
  return <section className="e-guide" aria-labelledby="lobby-guide-title"><h2 id="lobby-guide-title">{say("guide.title")}</h2>
    <ol><li>{say("guide.enter")}</li><li>{say("guide.invited")}</li><li>{say("guide.create")}</li></ol>
    <Button icon="tick" word={say("guide.gotIt")} onPress={onClose} />
  </section>;
}
