import { useWords } from "../words/useWords";

/** The thing with a note or a link beside me, and the key that opens it. */
export function SocialControls({ nearestTitle }: { nearestTitle: string | null }) {
  const say = useWords();
  return nearestTitle ? <p className="gather-social-controls k-card" role="status">{say("thing.open", { name: nearestTitle })}</p> : null;
}
