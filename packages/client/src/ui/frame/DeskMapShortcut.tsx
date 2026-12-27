import { Button } from "../kit";
import { useWords } from "../words/useWords";
import { useFrame, useRoom, useWishes } from "./frameContext";
import "./deskMapShortcut.css";
export function DeskMapShortcut() {
  const say = useWords(),
    { phone, low } = useRoom(),
    wishes = useWishes();
  const show = useFrame(
    (state) =>
      state.me.hasDesk &&
      !state.me.atDesk &&
      state.open === null &&
      !state.furnish &&
      !state.map.whole &&
      state.line.state !== "lost" &&
      state.line.state !== "elsewhere",
  );
  return show && !(phone && low) ? (
    <Button
      icon="desk"
      word={say("me.goToMyDesk")}
      after={phone ? undefined : <kbd>H</kbd>}
      onPress={() => wishes.goToMyDesk()}
    />
  ) : null;
}
