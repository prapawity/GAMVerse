import { dragonBallMove } from "./dragonBallMoves";
import { heroAssociationMove } from "./heroAssociationMoves";
import { ninjaMove } from "./ninjaMoves";
import { signatureMove } from "./sampleSignatureMoves";
import { SIGNATURE_MOVE_NAMES } from "./signatureMoveNames";
import { slayerMove } from "./slayerMoves";
import { sorcererMove } from "./sorcererMoves";
import { soulReaperMove } from "./soulReaperMoves";
import { strawHatMove } from "./strawHatMoves";
import { zoroMove } from "./zoroMove";
import type { HeroMove } from "./heroAvatars";

const MOVES = [signatureMove, slayerMove, strawHatMove, ninjaMove, sorcererMove, soulReaperMove, heroAssociationMove, dragonBallMove] as const;

export function animeAvatars(): Record<string, HeroMove> {
  return Object.fromEntries(Object.keys(SIGNATURE_MOVE_NAMES).filter((id) => id.startsWith("character-anime-")).map((id) => {
    const found = id === "character-anime-zoro" ? zoroMove() : MOVES.map((moveOf) => moveOf(id)).find(Boolean);
    if (!found) throw new Error(`${id} has no signature move`);
    return [id, found];
  }));
}
