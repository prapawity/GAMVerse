import { dragonBallMove } from "./dragonBallMoves";
import { heroAssociationMove } from "./heroAssociationMoves";
import { ninjaMove } from "./ninjaMoves";
import { signatureMove } from "./sampleSignatureMoves";
import { slayerMove } from "./slayerMoves";
import { sorcererMove } from "./sorcererMoves";
import { soulReaperMove } from "./soulReaperMoves";
import { strawHatMove } from "./strawHatMoves";
import { zoroMove } from "./zoroMove";
import type { Hero } from "./heroAvatars";

const MOVE_NAMES: Readonly<Record<string, string>> = {
  "character-anime-nami": "Clima-Tact",
  "character-anime-sanji": "Diable Jambe",
  "character-anime-robin": "Demonio Fleur",
  "character-anime-usopp": "Firebird Star",
  "character-anime-chopper": "Monster Point",
  "character-anime-franky": "Strong Right",
  "character-anime-brook": "Soul Solid",
  "character-anime-jinbe": "Fish-Man Karate",
  "character-anime-sakura": "Cherry Blossom Impact",
  "character-anime-kakashi": "Lightning Blade",
  "character-anime-hinata": "Twin Lion Fists",
  "character-anime-itachi": "Amaterasu",
  "character-anime-gaara": "Sand Coffin",
  "character-anime-minato": "Flying Thunder God",
  "character-anime-jiraiya": "Toad Sage",
  "character-anime-rock-lee": "Leaf Hurricane",
  "character-anime-yuji": "Black Flash",
  "character-anime-megumi": "Divine Dogs",
  "character-anime-nobara": "Hairpin",
  "character-anime-yuta": "Pure Love Beam",
  "character-anime-maki": "Split Soul Katana",
  "character-anime-nanami": "Ratio Technique",
  "character-anime-toji": "Inverted Spear of Heaven",
  "character-anime-mahito": "Idle Transfiguration",
  "character-anime-byakuya": "Senbonzakura",
  "character-anime-renji": "Zabimaru",
  "character-anime-toshiro": "Hyorinmaru",
  "character-anime-kenpachi": "Nozarashi",
  "character-anime-uryu": "Licht Regen",
  "character-anime-orihime": "Santen Kesshun",
  "character-anime-aizen": "Kyoka Suigetsu",
  "character-anime-yoruichi": "Shunko",
  "character-anime-zenitsu": "Thunderclap and Flash",
  "character-anime-inosuke": "Beast Breathing",
  "character-anime-rengoku": "Flame Breathing",
  "character-anime-giyu": "Dead Calm",
  "character-anime-shinobu": "Dance of the Butterfly",
  "character-anime-mitsuri": "Love Breathing",
  "character-anime-tengen": "Sound Breathing",
  "character-anime-muichiro": "Mist Breathing",
  "character-anime-tatsumaki": "Psychic Tornado",
  "character-anime-fubuki": "Hell Storm",
  "character-anime-king": "King Engine",
  "character-anime-garou": "Water Stream Rock Smashing Fist",
  "character-anime-mumen-rider": "Justice Crash",
  "character-anime-speed-o-sound-sonic": "Explosive Shuriken",
  "character-anime-bang": "Whirlwind Iron Cutting Fist",
  "character-anime-atomic-samurai": "Atomic Slash",
  "character-anime-gohan": "Masenko",
  "character-anime-piccolo": "Special Beam Cannon",
  "character-anime-krillin": "Destructo Disc",
  "character-anime-trunks": "Burning Attack",
  "character-anime-bulma": "Capsule Tech",
  "character-anime-frieza": "Death Beam",
  "character-anime-android-18": "Power Blitz",
  "character-anime-cell": "Solar Kamehameha",
  "character-anime-zoro": "Three-Sword Slash",
  "character-anime-sasuke": "Chidori",
  "character-anime-sukuna": "Dismantle",
  "character-anime-rukia": "White Moon Slash",
  "character-anime-tanjiro": "Water Breathing",
  "character-anime-nezuko": "Demon Kick",
  "character-anime-saitama": "Serious Punch",
  "character-anime-genos": "Incineration Cannon",
  "character-anime-goku": "Kamehameha",
  "character-anime-vegeta": "Galick Gun",
};
const MOVES = [signatureMove, slayerMove, strawHatMove, ninjaMove, sorcererMove, soulReaperMove, heroAssociationMove, dragonBallMove] as const;

export function animeAvatars(): Record<string, Hero> {
  return Object.fromEntries(Object.entries(MOVE_NAMES).map(([id, move]) => {
    const found = id === "character-anime-zoro" ? zoroMove() : MOVES.map((moveOf) => moveOf(id)).find(Boolean);
    if (!found) throw new Error(`${id} has no signature move`);
    return [id, { move, ...found }];
  }));
}
