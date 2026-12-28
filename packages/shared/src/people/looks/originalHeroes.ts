import { member, SKIN, type CastGroup } from "./castMember.js";
import type { HairStyle, Hat, FaceThing, Top, BackThing } from "../personLook.js";

const THEMES = [
  ["cinder", "Ember covenant", "#9f3043", "#ffd98a", "armour", "sun-crown", "embers", ["Asha", "Bram", "Ceri", "Dain", "Eira", "Flint", "Garnet", "Hesta", "Iris", "Jori"]],
  ["zephyr", "Wind couriers", "#237e93", "#d3f9b8", "tunic", "knotted-band", "map-tube", ["Kiva", "Leto", "Miro", "Neri", "Orin", "Pella", "Quin", "Rhea", "Savi", "Talo"]],
  ["vesper", "Dusk wardens", "#48428a", "#edc6ff", "robe", "moon-crown", "cape", ["Una", "Venn", "Wren", "Xara", "Yven", "Zella", "Aven", "Bela", "Corin", "Dessa"]],
  ["umbra", "Moon explorers", "#304d65", "#82e7c1", "jacket", "hood", "leaf-cloak", ["Elan", "Fara", "Galen", "Hani", "Ilia", "Joss", "Keva", "Lumi", "Maren", "Nilo"]],
  ["prism", "Crystal circle", "#88528c", "#b0ffef", "star-robe", "ice-crown", "moth-wings", ["Opal", "Pavo", "Quilla", "Rumi", "Senna", "Tavi", "Ulla", "Vela", "Wilo", "Xeni"]],
  ["rill", "River guardians", "#257b78", "#ffda98", "happi", "shell-crown", "rope-coil", ["Yara", "Zeno", "Ari", "Bryn", "Calla", "Dara", "Evin", "Fenn", "Gita", "Hilo"]],
  ["forge", "Copper vanguard", "#95552f", "#c8e6ff", "uniform", "goggles", "satchel", ["Iona", "Jarek", "Kora", "Lior", "Mika", "Nara", "Oren", "Perrin", "Qori", "Rika"]],
  ["pulse", "Aurora runners", "#a53c75", "#ffeb95", "sport", "headset", "cape", ["Sola", "Tarin", "Uri", "Vika", "Wynn", "Xalo", "Yuna", "Zari", "Arlo", "Bria"]],
  ["aerie", "Cloud rangers", "#366caa", "#f9cf98", "coat", "star-clip", "wings", ["Cora", "Davi", "Enna", "Fiora", "Gavi", "Hera", "Isen", "Juna", "Kori", "Lyra"]],
] as const;
const HAIR: readonly HairStyle[] = ["flare", "side-braid", "crescent", "windsweep", "wild", "flowing", "split-tail", "spiky", "topknot", "wavy", "quiff", "crown-braid", "twin", "locs", "mohawk", "ringlets", "messy"];
const HAIR_COLOURS = ["#301842", "#c93f55", "#c0d7f0", "#1a9ba7", "#533c9a", "#ffb643", "#343265", "#c63e84", "#271d33", "#4071d2", "#9cdcbf", "#8e2e36", "#ac66bb"] as const;
const ROLES = ["Captain", "Pathfinder", "Healer", "Sentinel", "Tracker", "Seer", "Duelist", "Scout", "Alchemist", "Herald"] as const;
const HEADGEAR: readonly Hat[] = ["goggles", "star-clip", "moon-crown", "visor", "cat-ears", "flower", "knotted-band", "ice-crown", "headset"];
const FACES: readonly FaceThing[] = ["eyepatch", "freckles", "round-glasses", "monocle", "mask", "glasses", "freckles", "shades", "eyepatch"];
const SKINS = Object.values(SKIN);
/** Nine original adventure guilds, each with ten individually styled members. */
export const ORIGINAL_HERO_GUILDS: readonly (readonly [string, CastGroup])[] = THEMES.map(([slug, guild, main, accent, top, hat, back, names], theme) => [guild, Object.fromEntries(names.map((name, i) => [
  `character-original-${slug}-${String(i + 1).padStart(2, "0")}`,
  member(name + " · " + ROLES[i], {
    skin: SKINS[(theme + i) % SKINS.length]!, hair: HAIR_COLOURS[(i + theme * 3) % HAIR_COLOURS.length]!, hairStyle: HAIR[(i + theme * 5) % HAIR.length]!,
    eyes: i % 2 ? main : HAIR_COLOURS[(theme + i + 3) % HAIR_COLOURS.length]!, lashes: i % 3 === 2, ribbon: accent,
    top: i % 3 === 2 ? accent : main, topStyle: (i === 1 ? "coat" : i === 5 ? "star-robe" : i === 6 ? "happi" : i === 7 ? "uniform" : top) as Top,
    trim: i % 3 === 2 ? main : accent, legs: i % 2 ? "#30324c" : main, shoes: i % 2 ? accent : "#33293f",
    ...(i === 0 || i === 3 ? { hat: hat as Hat, hatColour: i ? main : accent, hatTrim: i ? accent : main }
      : i === 2 || i === 6 || i === 9 ? { hat: HEADGEAR[(theme + i) % HEADGEAR.length]!, hatColour: i === 2 ? accent : main, hatTrim: accent } : {}),
    ...(i === 1 || i === 4 || i === 7 ? { face: FACES[(theme + i) % FACES.length]!, frame: i % 3 ? main : accent } : {}),
    bottom: i === 2 || i === 8 ? "skirt" : i === 7 ? "shorts" : "trousers",
    ...(i % 3 !== 1 ? { back: back as BackThing, extra: accent } : {}),
    ...(i % 2 ? { neck: "scarf" as const, neckColour: accent, extra: accent } : {}),
  }),
]))]);
export const ORIGINAL_HEROES: CastGroup = Object.assign({}, ...ORIGINAL_HERO_GUILDS.map(([, members]) => members));
