import { dragonBallMove } from "./dragonBallMoves";
import { heroAssociationMove } from "./heroAssociationMoves";
import { soulReaperMove } from "./soulReaperMoves";
import { sorcererMove } from "./sorcererMoves";
import { ninjaMove } from "./ninjaMoves";
import { strawHatMove } from "./strawHatMoves";
import { slayerMove } from "./slayerMoves";
import { signatureMove } from "./sampleSignatureMoves";
import { ZORO_SWORDS, zoroMove } from "./zoroMove";
import type { AvatarBox, Hero, HeroOutfit } from "./heroAvatars";

// Accessories use the same voxel coordinates and bones as the standard avatar rig.
const sword: AvatarBox[] = [
  [0.29, 0.53, 0.1, 0.1, 0.06, 0.04, "#d4b255", "armR"],
  [0.29, 0.53, 0.5, 0.04, 0.08, 0.78, "#dfe6ee", "armR"],
];
const belt = (color: string): AvatarBox => [0, 0.64, 0, 0.43, 0.06, 0.26, color, "body"];
const faceBand = (color: string): AvatarBox => [0, 1.3, 0.17, 0.36, 0.06, 0.03, color, "body"];

export function animeAvatars(base: Record<string, Hero>): Record<string, Hero> {
  const make = (source: string, label: string, move: string, outfit: Partial<HeroOutfit>, extras: AvatarBox[]): Hero => ({
    ...base[source]!, label, move, outfit: { ...base[source]!.outfit, ...outfit }, extras,
  });
  const heroes: Record<string, Hero> = {
    "character-anime-nami": make("character-hero-sora", "Nami", "Clima-Tact", { hair: "#ed8d3c", shirt: "#72b8df", pants: "#29558b", hairStyle: "long" }, [belt("#d9c39a")]),
    "character-anime-sanji": make("character-hero-gou", "Sanji", "Diable Jambe", { hair: "#e9c04c", shirt: "#252936", pants: "#252936", hairStyle: "short" }, [belt("#d9c39a")]),
    "character-anime-robin": make("character-hero-rocco", "Robin", "Demonio Fleur", { hair: "#20212b", shirt: "#813b82", pants: "#44365b", hairStyle: "long" }, [belt("#d9c39a")]),
    "character-anime-usopp": make("character-hero-rocco", "Usopp", "Firebird Star", { hair: "#292127", shirt: "#dba63e", pants: "#75583f", hairStyle: "long" }, [belt("#d9c39a")]),
    "character-anime-chopper": make("character-hero-gou", "Chopper", "Monster Point", { hair: "#905b37", shirt: "#ed9ca8", pants: "#904d3d", hairStyle: "short" }, [[0, 1.4, 0, 0.44, 0.16, 0.4, "#eaa5b1", "body"]]),
    "character-anime-franky": make("character-hero-rocco", "Franky", "Strong Right", { hair: "#65c8df", shirt: "#c83e3d", pants: "#3265a4", hairStyle: "spiky" }, [belt("#d9c39a")]),
    "character-anime-brook": make("character-hero-ren", "Brook", "Soul Solid", { hair: "#202027", shirt: "#2d2744", pants: "#2d2744", hairStyle: "spiky" }, sword),
    "character-anime-jinbe": make("character-hero-gou", "Jinbe", "Fish-Man Karate", { hair: "#263852", shirt: "#da8c43", pants: "#325e80", hairStyle: "bun" }, [belt("#d9c39a")]),
    "character-anime-sakura": make("character-hero-gou", "Sakura", "Cherry Blossom Impact", { hair: "#e993ad", shirt: "#ba3c50", pants: "#4c333b", hairStyle: "short" }, [belt("#d9c39a")]),
    "character-anime-kakashi": make("character-hero-kaze", "Kakashi", "Lightning Blade", { hair: "#d8dadd", shirt: "#596d68", pants: "#27354a", hairStyle: "spiky" }, [faceBand("#314561")]),
    "character-anime-hinata": make("character-hero-rocco", "Hinata", "Twin Lion Fists", { hair: "#303150", shirt: "#dfd2c7", pants: "#333451", hairStyle: "long" }, [faceBand("#314561")]),
    "character-anime-itachi": make("character-hero-sora", "Itachi", "Amaterasu", { hair: "#25212b", shirt: "#202027", pants: "#202027", hairStyle: "long" }, [faceBand("#314561")]),
    "character-anime-gaara": make("character-hero-sora", "Gaara", "Sand Coffin", { hair: "#a34b42", shirt: "#853b39", pants: "#56403f", hairStyle: "short" }, [belt("#d9c39a")]),
    "character-anime-minato": make("character-hero-kaze", "Minato", "Flying Thunder God", { hair: "#eac54d", shirt: "#435d7e", pants: "#314561", hairStyle: "spiky" }, [faceBand("#314561")]),
    "character-anime-jiraiya": make("character-hero-kaze", "Jiraiya", "Toad Sage", { hair: "#e9e6dd", shirt: "#934238", pants: "#3d563f", hairStyle: "long" }, [faceBand("#314561")]),
    "character-anime-rock-lee": make("character-hero-gou", "Rock Lee", "Leaf Hurricane", { hair: "#26252a", shirt: "#3e853e", pants: "#3e853e", hairStyle: "short" }, [faceBand("#314561")]),
    "character-anime-yuji": make("character-hero-rocco", "Yuji", "Black Flash", { hair: "#e9999d", shirt: "#252943", pants: "#252943", hairStyle: "spiky" }, [belt("#d9c39a")]),
    "character-anime-megumi": make("character-hero-gou", "Megumi", "Divine Dogs", { hair: "#202535", shirt: "#242a41", pants: "#242a41", hairStyle: "spiky" }, [belt("#d9c39a")]),
    "character-anime-nobara": make("character-hero-sora", "Nobara", "Hairpin", { hair: "#a85d45", shirt: "#252a43", pants: "#252a43", hairStyle: "short" }, [belt("#d9c39a")]),
    "character-anime-yuta": make("character-hero-ren", "Yuta", "Pure Love Beam", { hair: "#202027", shirt: "#e7e7e4", pants: "#24283e", hairStyle: "short" }, sword),
    "character-anime-maki": make("character-hero-ren", "Maki", "Split Soul Katana", { hair: "#315348", shirt: "#344054", pants: "#344054", hairStyle: "long" }, sword),
    "character-anime-nanami": make("character-hero-ren", "Nanami", "Ratio Technique", { hair: "#d8b964", shirt: "#c2b09d", pants: "#473b35", hairStyle: "short" }, sword),
    "character-anime-toji": make("character-hero-ren", "Toji", "Inverted Spear of Heaven", { hair: "#262b2b", shirt: "#24282c", pants: "#4c584a", hairStyle: "short" }, sword),
    "character-anime-mahito": make("character-hero-sora", "Mahito", "Idle Transfiguration", { hair: "#929fc4", shirt: "#424351", pants: "#424351", hairStyle: "long" }, [belt("#d9c39a")]),
    "character-anime-byakuya": make("character-hero-ren", "Byakuya", "Senbonzakura", { hair: "#202027", shirt: "#202027", pants: "#202027", hairStyle: "long" }, sword),
    "character-anime-renji": make("character-hero-ren", "Renji", "Zabimaru", { hair: "#a83b3e", shirt: "#202027", pants: "#202027", hairStyle: "long" }, sword),
    "character-anime-toshiro": make("character-hero-ren", "Toshiro", "Hyorinmaru", { hair: "#e4e9e8", shirt: "#202027", pants: "#202027", hairStyle: "spiky" }, sword),
    "character-anime-kenpachi": make("character-hero-ren", "Kenpachi", "Nozarashi", { hair: "#25242a", shirt: "#202027", pants: "#202027", hairStyle: "spiky" }, sword),
    "character-anime-uryu": make("character-hero-sora", "Uryu", "Licht Regen", { hair: "#25334f", shirt: "#e8e9ec", pants: "#e8e9ec", hairStyle: "short" }, [belt("#d9c39a")]),
    "character-anime-orihime": make("character-hero-sora", "Orihime", "Santen Kesshun", { hair: "#e99a54", shirt: "#f2f0e9", pants: "#525c8f", hairStyle: "long" }, [belt("#d9c39a")]),
    "character-anime-aizen": make("character-hero-ren", "Aizen", "Kyoka Suigetsu", { hair: "#664c3c", shirt: "#e6e2db", pants: "#282832", hairStyle: "short" }, sword),
    "character-anime-yoruichi": make("character-hero-gou", "Yoruichi", "Shunko", { hair: "#503663", shirt: "#25232d", pants: "#242631", hairStyle: "long" }, [belt("#d9c39a")]),
    "character-anime-zenitsu": make("character-hero-ren", "Zenitsu", "Thunderclap and Flash", { hair: "#eac448", shirt: "#ddaa47", pants: "#41362f", hairStyle: "short" }, sword),
    "character-anime-inosuke": make("character-hero-ren", "Inosuke", "Beast Breathing", { hair: "#242939", shirt: "#d4ad8e", pants: "#50617b", hairStyle: "spiky" }, sword),
    "character-anime-rengoku": make("character-hero-ren", "Rengoku", "Flame Breathing", { hair: "#edcb57", shirt: "#e9e6dd", pants: "#3c3032", hairStyle: "spiky" }, sword),
    "character-anime-giyu": make("character-hero-ren", "Giyu", "Dead Calm", { hair: "#202630", shirt: "#77383b", pants: "#29323a", hairStyle: "long" }, sword),
    "character-anime-shinobu": make("character-hero-ren", "Shinobu", "Dance of the Butterfly", { hair: "#533c68", shirt: "#d8dbe1", pants: "#303039", hairStyle: "long" }, sword),
    "character-anime-mitsuri": make("character-hero-ren", "Mitsuri", "Love Breathing", { hair: "#ed98ab", shirt: "#e3e5dd", pants: "#343337", hairStyle: "long" }, sword),
    "character-anime-tengen": make("character-hero-ren", "Tengen", "Sound Breathing", { hair: "#e4e5e3", shirt: "#40494e", pants: "#40494e", hairStyle: "short" }, sword),
    "character-anime-muichiro": make("character-hero-ren", "Muichiro", "Mist Breathing", { hair: "#293f45", shirt: "#293c41", pants: "#293c41", hairStyle: "long" }, sword),
    "character-anime-tatsumaki": make("character-hero-sora", "Tatsumaki", "Psychic Tornado", { hair: "#4c9965", shirt: "#2d3933", pants: "#2d3933", hairStyle: "short" }, [belt("#d9c39a")]),
    "character-anime-fubuki": make("character-hero-sora", "Fubuki", "Hell Storm", { hair: "#3a7454", shirt: "#3f5548", pants: "#3f5548", hairStyle: "long" }, [belt("#d9c39a")]),
    "character-anime-king": make("character-hero-gou", "King", "King Engine", { hair: "#ddbb66", shirt: "#777864", pants: "#535b5a", hairStyle: "short" }, [belt("#d9c39a")]),
    "character-anime-garou": make("character-hero-rocco", "Garou", "Water Stream Rock Smashing Fist", { hair: "#c7cbca", shirt: "#313335", pants: "#34383a", hairStyle: "spiky" }, [belt("#d9c39a")]),
    "character-anime-mumen-rider": make("character-hero-gou", "Mumen Rider", "Justice Crash", { hair: "#736849", shirt: "#5b8754", pants: "#665f4c", hairStyle: "helmet" }, [belt("#d9c39a")]),
    "character-anime-speed-o-sound-sonic": make("character-hero-ren", "Speed-o-Sound Sonic", "Explosive Shuriken", { hair: "#28232c", shirt: "#433b50", pants: "#433b50", hairStyle: "long" }, sword),
    "character-anime-bang": make("character-hero-gou", "Bang", "Whirlwind Iron Cutting Fist", { hair: "#dddeda", shirt: "#e7e4dc", pants: "#363b3c", hairStyle: "short" }, [belt("#d9c39a")]),
    "character-anime-atomic-samurai": make("character-hero-ren", "Atomic Samurai", "Atomic Slash", { hair: "#292529", shirt: "#b34039", pants: "#25262b", hairStyle: "bun" }, sword),
    "character-anime-gohan": make("character-hero-kaze", "Gohan", "Masenko", { hair: "#25232b", shirt: "#7e5193", pants: "#7e5193", hairStyle: "spiky" }, [belt("#d9c39a")]),
    "character-anime-piccolo": make("character-hero-kaze", "Piccolo", "Special Beam Cannon", { skin: "#75ad72", hair: "#548d57", shirt: "#745092", pants: "#745092", hairStyle: "bald" }, [belt("#d9c39a")]),
    "character-anime-krillin": make("character-hero-sora", "Krillin", "Destructo Disc", { hair: "#25232b", shirt: "#e98a32", pants: "#e98a32", hairStyle: "bald" }, [belt("#d9c39a")]),
    "character-anime-trunks": make("character-hero-ren", "Trunks", "Burning Attack", { hair: "#a397ca", shirt: "#5262a1", pants: "#3e4451", hairStyle: "short" }, sword),
    "character-anime-bulma": make("character-hero-sora", "Bulma", "Capsule Tech", { hair: "#69b6c2", shirt: "#d7809f", pants: "#4c6680", hairStyle: "long" }, [belt("#d9c39a")]),
    "character-anime-frieza": make("character-hero-sora", "Frieza", "Death Beam", { skin: "#eee7e9", hair: "#b593ca", shirt: "#eee8e9", pants: "#eee8e9", hairStyle: "bald" }, [belt("#d9c39a")]),
    "character-anime-android-18": make("character-hero-kaze", "Android 18", "Power Blitz", { hair: "#e6ca78", shirt: "#678eb1", pants: "#303641", hairStyle: "short" }, [belt("#d9c39a")]),
    "character-anime-cell": make("character-hero-kaze", "Cell", "Solar Kamehameha", { skin: "#81b966", hair: "#5b9c50", shirt: "#5b9c50", pants: "#3d4a44", hairStyle: "spiky" }, [belt("#d9c39a")]),
    "character-anime-zoro": zoroMove(make("character-hero-ren", "Zoro", "Three-Sword Slash", { hair: "#538f49", shirt: "#f2f2f0", pants: "#244532", hairStyle: "short" }, [...ZORO_SWORDS, belt("#378551")])),
    "character-anime-sasuke": make("character-hero-kaze", "Sasuke", "Chidori", { hair: "#20202b", shirt: "#d9dae4", pants: "#27315a" }, [faceBand("#27315a"), belt("#8e6bb0")]),
    "character-anime-sukuna": make("character-hero-sora", "Sukuna", "Dismantle", { hair: "#ed96a0", shirt: "#202039" }, [[0, 1.23, 0.17, 0.32, 0.025, 0.02, "#292128", "body"], [0, 1.12, 0.17, 0.24, 0.025, 0.02, "#292128", "body"]]),
    "character-anime-rukia": make("character-hero-ren", "Rukia", "White Moon Slash", { hair: "#242633", hairStyle: "short", shirt: "#202027", pants: "#202027" }, [...sword, belt("#f2f2f0")]),
    "character-anime-tanjiro": make("character-hero-ren", "Tanjiro", "Water Breathing", { hair: "#542e35", hairStyle: "spiky", shirt: "#1d2825", pants: "#1d2825" }, [...sword, ...[-0.14, 0, 0.14].flatMap((x, i): AvatarBox[] => [[x, 0.72 + (i % 2) * 0.12, 0.13, 0.14, 0.12, 0.02, "#40a778", "body"], [x, 0.84 - (i % 2) * 0.12, 0.13, 0.14, 0.12, 0.02, "#40a778", "body"]]), [-0.19, 1.08, 0, 0.03, 0.13, 0.04, "#f2f2f0", "body"]]),
    "character-anime-nezuko": make("character-hero-gou", "Nezuko", "Demon Kick", { hair: "#2c2025", hairStyle: "long", shirt: "#eaa4b8", pants: "#533c4b" }, [[0, 1.13, 0.18, 0.2, 0.06, 0.05, "#72a66f", "body"], belt("#b84f65")]),
    "character-anime-saitama": make("character-hero-gou", "Saitama", "Serious Punch", { skin: "#f1c9a5", hairStyle: "bald", shirt: "#edc94f", pants: "#edc94f", shoes: "#bf3333" }, [[0, 0.75, -0.17, 0.45, 0.54, 0.04, "#f2f2f0", "body"], belt("#f2f2f0"), [0.29, 0.56, 0, 0.12, 0.14, 0.14, "#bf3333", "armR"]]),
    "character-anime-genos": make("character-hero-rocco", "Genos", "Incineration Cannon", { skin: "#e8bd9e", hair: "#edc94f", hairStyle: "spiky", shirt: "#292b30", pants: "#dadada" }, [[-0.29, 0.66, 0, 0.12, 0.32, 0.14, "#aab4bd", "armL"], [0.29, 0.66, 0, 0.12, 0.32, 0.14, "#aab4bd", "armR"]]),
    "character-anime-goku": make("character-hero-kaze", "Goku", "Kamehameha", { hair: "#202027", shirt: "#ee812d", pants: "#ee812d", shoes: "#304c83" }, [belt("#304c83"), [0, 0.94, 0.13, 0.12, 0.12, 0.02, "#f2f2f0", "body"]]),
    "character-anime-vegeta": make("character-hero-sora", "Vegeta", "Galick Gun", { hair: "#202027", shirt: "#294b8d", pants: "#294b8d", shoes: "#f2f2f0" }, [[0, 0.72, 0.13, 0.38, 0.28, 0.03, "#eeeeea", "body"], [0, 0.72, 0.15, 0.3, 0.08, 0.02, "#d9b96a", "body"]]),
  };
  for (const id of ["character-anime-goku", "character-anime-tanjiro", "character-anime-saitama"]) heroes[id] = signatureMove(id, heroes[id]!);
  for (const id of ["character-anime-zenitsu", "character-anime-inosuke", "character-anime-rengoku", "character-anime-shinobu", "character-anime-giyu", "character-anime-mitsuri", "character-anime-tengen", "character-anime-muichiro", "character-anime-nezuko"]) heroes[id] = slayerMove(id, heroes[id]!);
  for (const id of ["character-anime-nami", "character-anime-sanji", "character-anime-robin", "character-anime-usopp", "character-anime-chopper", "character-anime-franky", "character-anime-brook", "character-anime-jinbe"]) heroes[id] = strawHatMove(id, heroes[id]!);
  for (const id of ["character-anime-sasuke", "character-anime-sakura", "character-anime-kakashi", "character-anime-hinata", "character-anime-itachi", "character-anime-gaara", "character-anime-minato", "character-anime-jiraiya", "character-anime-rock-lee"]) heroes[id] = ninjaMove(id, heroes[id]!);
  for (const id of ["character-anime-yuji", "character-anime-sukuna", "character-anime-megumi", "character-anime-nobara", "character-anime-yuta", "character-anime-maki", "character-anime-nanami", "character-anime-toji", "character-anime-mahito"]) heroes[id] = sorcererMove(id, heroes[id]!);
  for (const id of ["character-anime-rukia", "character-anime-byakuya", "character-anime-renji", "character-anime-toshiro", "character-anime-kenpachi", "character-anime-uryu", "character-anime-orihime", "character-anime-aizen", "character-anime-yoruichi"]) heroes[id] = soulReaperMove(id, heroes[id]!);
  for (const id of ["character-anime-genos", "character-anime-tatsumaki", "character-anime-fubuki", "character-anime-king", "character-anime-garou", "character-anime-mumen-rider", "character-anime-speed-o-sound-sonic", "character-anime-bang", "character-anime-atomic-samurai"]) heroes[id] = heroAssociationMove(id, heroes[id]!);
  for (const id of ["character-anime-vegeta", "character-anime-gohan", "character-anime-piccolo", "character-anime-krillin", "character-anime-trunks", "character-anime-bulma", "character-anime-frieza", "character-anime-android-18", "character-anime-cell"]) heroes[id] = dragonBallMove(id, heroes[id]!);
  return heroes;
}
