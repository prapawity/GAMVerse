import type { PersonLook } from "../personLook.js";
import { member, SKIN } from "./castMember.js";

type Written = Parameters<typeof member>[1];
const INK = "#171a24", WHITE = "#f5eee5", BROWN = "#99734f";
/** Colours and clothing sampled from the user's Portrait images, ordered 06–10, then 01–10. */
const look = (name: string, more: Partial<Written>): PersonLook => member(name, {
  skin: SKIN.fair, hair: INK, hairStyle: "short", eyes: "#4c413c",
  top: INK, topStyle: "uniform", trim: WHITE, legs: "#222633", shoes: "#453c35", ...more,
}).look;

const DEMON_SLAYER = [
  look("Tanjirou Kamado", { hair: "#50202b", hairStyle: "flare", eyes: "#a0394a", top: "#207f6b", topStyle: "plaid", trim: "#111c26", neck: "necklace", extra: "#f4ede1" }),
  look("Nezuko Kamado", { skin: "#f5dce2", hairStyle: "flowing", eyes: "#e97faf", top: "#e0a4ba", topStyle: "happi", trim: "#8a537e", bottom: "skirt", legs: "#443441", face: "mask", frame: "#799967", hat: "bow", hatColour: "#c9688c", hatTrim: "#e6b1c2" }),
  look("Zenitsu Agatsuma", { hair: "#edbd46", hairStyle: "bob", eyes: "#bd8b32", top: "#e7af32", topStyle: "happi", trim: "#fff1bc", legs: "#25232b" }),
  look("Inosuke Hashibira", { hair: "#b7b8b9", hairStyle: "wild", eyes: "#6ec3da", top: SKIN.peach, topStyle: "plain", trim: "#bc8c60", legs: "#685c59", shoes: "#b6926d", hat: "bear", hatColour: "#b7b8b9", hatTrim: "#e3b9af" }),
  look("Giyuu Tomioka", { hair: "#151d31", hairStyle: "windsweep", eyes: "#4889c7", top: "#842f4d", topStyle: "happi", trim: "#bf973a", legs: "#1e2533" }),
  look("Kyoujurou Rengoku", { hair: "#f1b92d", hairStyle: "flare", ribbon: "#e54528", eyes: "#e69b29", top: "#242638", topStyle: "uniform", trim: WHITE, back: "cape", extra: "#f5e9d2", neck: "scarf", neckColour: "#d95031" }),
  look("Shinobu Kochou", { hair: "#353044", hairStyle: "bun", ribbon: "#a78cce", eyes: "#8264ae", top: "#ece4e8", topStyle: "happi", trim: "#b1b9bf", legs: "#25283a", hat: "bow", hatColour: "#a88bc6", hatTrim: "#eee0f3", lashes: true }),
  look("Mitsuri Kanroji", { hair: "#e3a2c0", hairStyle: "side-braid", ribbon: "#b4c575", eyes: "#a0b679", top: "#f3e6e9", topStyle: "coat", trim: "#434144", bottom: "skirt", legs: "#a9bc72", lashes: true }),
  look("Gyoumei Himejima", { skin: SKIN.honey, hairStyle: "spiky", eyes: "#d4d1b0", top: "#676a43", topStyle: "happi", trim: WHITE, neck: "necklace", extra: "#d96558" }),
  look("Sanemi Shinazugawa", { hair: "#dad7d4", hairStyle: "wild", eyes: "#a69fa7", top: "#e1ddd8", topStyle: "jacket", trim: "#274c43", skin: "#e5c5b6", face: "freckles" }),
] as const;

const MY_HERO = [
  look("Izuku Midoriya", { hair: "#174e3c", hairStyle: "wild", eyes: "#2a805e", top: "#aeb6ad", topStyle: "uniform", trim: "#dd2f37", face: "freckles", neck: "tie", extra: "#db3035" }),
  look("All Might", { skin: SKIN.honey, hair: "#e2bc3e", hairStyle: "flare", eyes: "#6d8eae", top: "#2d355c", topStyle: "suit", trim: "#a23b36", neck: "tie", extra: "#c6a543" }),
  look("Katsuki Bakugou", { hair: "#e3d4ad", hairStyle: "flare", eyes: "#a8493d", top: "#b1bdb8", topStyle: "uniform", trim: "#e5e6df", neck: "tie", extra: "#ac4141" }),
  look("Shouto Todoroki", { skin: "#efd1c8", hair: "#c5cfce", hairStyle: "parted", eyes: "#75aeb2", top: "#373d4d", topStyle: "uniform", trim: "#cececb", ribbon: "#913237" }),
  look("Ochako Uraraka", { hair: "#8a5438", hairStyle: "bob", eyes: "#8a4b39", top: "#9fa8a8", topStyle: "uniform", trim: "#e9e3dc", neck: "tie", extra: "#bc363e", lashes: true }),
  look("Tenya Iida", { hair: "#243950", hairStyle: "side", eyes: "#435f82", top: "#a9b4b1", topStyle: "uniform", trim: "#e9e6dc", face: "glasses", frame: "#687780", neck: "tie", extra: "#ae3638" }),
  look("Shouta Aizawa", { hairStyle: "long", eyes: "#5c594f", top: "#252629", topStyle: "jumpsuit", trim: "#818183", neck: "scarf", extra: "#a2a09e", face: "stubble" }),
  look("Eijirou Kirishima", { hair: "#ab302a", hairStyle: "flare", eyes: "#b14435", skin: SKIN.peach, top: SKIN.peach, topStyle: "vest", trim: "#852f2d", legs: "#5a3431", neck: "scarf", extra: "#953b33" }),
  look("Fumikage Tokoyami", { skin: "#20212a", hairStyle: "bald", eyes: "#f3eee6", top: "#aabbb9", topStyle: "uniform", trim: "#d9dfd9", hat: "penguin", hatColour: "#13171f", hatTrim: "#d3a23e", neck: "tie", extra: "#a62c36" }),
  look("Tomura Shigaraki", { skin: "#d0c0bd", hair: "#c2d1d3", hairStyle: "messy", eyes: "#a3454b", top: "#21252b", topStyle: "jacket", trim: "#ccb386", face: "mask", frame: "#d3c8bd" }),
] as const;

const ONE_PUNCH = [
  look("Saitama", { skin: SKIN.honey, hairStyle: "bald", top: "#dec14c", topStyle: "jumpsuit", trim: "#9d7047", back: "cape", extra: "#e4dfd3", shoes: "#b83c32", legs: "#dec14c" }),
  look("Genos", { skin: "#e6d4b3", hair: "#d9c888", hairStyle: "spiky", eyes: "#c9b64e", top: "#a9adaf", topStyle: "armour", trim: "#333944", legs: "#252a35" }),
  look("Bang", { skin: "#c3ab8e", hair: "#ccc6b7", hairStyle: "windsweep", eyes: "#f2e8d9", top: "#373133", topStyle: "plain", trim: "#655d57", face: ["moustache", "goatee"] }),
  look("Atomic Samurai", { skin: "#d3b8a0", hair: "#362d26", hairStyle: "topknot", top: "#8f442f", topStyle: "happi", trim: "#d9cec0", face: "stubble", neck: "scarf", extra: "#9b4b32" }),
  look("Tatsumaki", { hair: "#3a9f79", hairStyle: "ringlets", eyes: "#3c9a6b", top: "#1b3837", topStyle: "dress", trim: "#467761", bottom: "skirt", legs: SKIN.fair, shoes: "#1e3030", lashes: true }),
  look("Fubuki", { hair: "#173e3a", hairStyle: "bob", eyes: "#2f8d76", top: "#1e4943", topStyle: "dress", trim: "#c3c8bb", neck: "scarf", extra: "#d7d6c7", bottom: "skirt", lashes: true }),
  look("Boros", { skin: "#6b69b3", hair: "#8b8cc4", hairStyle: "flare", eyes: "#87c8ec", top: "#6266b0", topStyle: "scales", trim: "#242e68", legs: "#7477b7", shoes: "#474b87", face: "monocle", frame: "#1a294a" }),
  look("Mumen Rider", { skin: SKIN.peach, hairStyle: "buzz", top: "#4d7554", topStyle: "armour", trim: "#d6d3b8", hat: "helmet", hatColour: "#3b7752", hatTrim: "#243c32", face: "shades", frame: "#c8dbcf" }),
  look("Speed-o-Sound Sonic", { skin: "#d9c6be", hairStyle: "pony", eyes: "#947ca3", top: "#24232c", topStyle: "jumpsuit", trim: "#64516e", neck: "scarf", extra: "#73598a", legs: "#24232c" }),
  look("Flashy Flash", { hair: "#b7bbd1", hairStyle: "flowing", eyes: "#647897", top: "#c2c8d7", topStyle: "armour", trim: "#78819c", neck: "scarf", extra: "#d3d5e1", legs: "#737c9b" }),
] as const;

const scout = (name: string, more: Partial<Written>) => look(name, {
  top: BROWN, topStyle: "jacket", trim: "#e4d6bf", legs: "#cfc7b9", shoes: "#5a4639", back: "cape", extra: "#3b5844", ...more,
});
const ATTACK_ON_TITAN = [
  scout("Eren Yeager", { hair: "#40392e", hairStyle: "messy", eyes: "#6b9c94" }),
  scout("Mikasa Ackerman", { hair: "#292934", hairStyle: "bob", eyes: "#6d6b78", neck: "scarf", neckColour: "#8a443f", lashes: true }),
  scout("Armin Arlert", { hair: "#d9ba55", hairStyle: "bob", eyes: "#5894b1" }),
  scout("Levi", { hair: "#292f2d", hairStyle: "side", eyes: "#747d83", neck: "scarf", neckColour: "#e5e4d7" }),
  scout("Reiner Braun", { skin: SKIN.honey, hair: "#d1c187", hairStyle: "buzz", eyes: "#92876b", back: undefined }),
  scout("Annie Leonhart", { hair: "#d0c28a", hairStyle: "bun", eyes: "#80a4b8", top: "#b29b7d", topStyle: "jacket", trim: "#dbddd2", back: undefined, lashes: true }),
  scout("Bertolt Hoover", { skin: "#c8aa83", hair: "#312c24", hairStyle: "short", eyes: "#6b755c", back: undefined, top: "#a08869" }),
  scout("Sasha Blouse", { skin: SKIN.peach, hair: "#76513b", hairStyle: "pony", eyes: "#805f4c", neck: "scarf", neckColour: "#d3c7b6", lashes: true }),
  scout("Jean Kirstein", { hair: "#89755d", hairStyle: "buzz", eyes: "#8e8973", face: "stubble", back: undefined }),
  scout("Erwin Smith", { hair: "#d4ba7b", hairStyle: "slick", eyes: "#6492a4", neck: "tie", neckColour: "#3a8790" }),
] as const;

const MARVEL = [
  look("Spider-Man", { skin: "#be3f3e", hairStyle: "bald", eyes: "#edf0e7", top: "#b63338", topStyle: "scales", trim: "#343d58", legs: "#334769", shoes: "#ba3739", hat: "hood", hatColour: "#b7353a", hatTrim: "#e4e8dc", face: "mask", frame: "#a22d36" }),
  look("Iron Man", { skin: "#c9a35f", hairStyle: "bald", eyes: "#d4f4ef", top: "#932e2b", topStyle: "armour", trim: "#c7a159", legs: "#9e3630", shoes: "#ae8346", hat: "robot", hatColour: "#962e2c", hatTrim: "#d1ac65", neck: "necklace", extra: "#c5f3f1" }),
  look("Captain America", { skin: SKIN.peach, hairStyle: "bald", eyes: "#6499b4", top: "#285576", topStyle: "armour", trim: "#dde1d3", legs: "#324b66", shoes: "#a14439", hat: "helmet", hatColour: "#326b8d", hatTrim: "#dfe7dd", neck: "scarf", extra: "#882c32" }),
  look("Thor", { skin: SKIN.honey, hair: "#bc925f", hairStyle: "long", eyes: "#a3cad4", top: "#69747a", topStyle: "armour", trim: "#a6a596", back: "cape", extra: "#a52d30", legs: "#3d4651", face: "stubble", hat: "helmet", hatColour: "#9da6a7", hatTrim: "#62757d" }),
  look("Hulk", { skin: "#73945b", hair: "#25352b", hairStyle: "messy", eyes: "#c8d295", top: "#759258", topStyle: "plain", trim: "#415d3c", legs: "#4e405a", bottom: "shorts", shoes: "#607c49" }),
  look("Wolverine", { skin: "#bd9066", hair: "#2d2a24", hairStyle: "flare", eyes: "#665c43", top: "#b59338", topStyle: "armour", trim: "#343741", legs: "#b59a44", shoes: "#484943", face: "beard" }),
  look("Doctor Strange", { skin: "#c99876", hair: "#2e3034", hairStyle: "quiff", eyes: "#7da88c", top: "#294e66", topStyle: "robe", trim: "#9d6c47", back: "cape", extra: "#87313e", face: "goatee", neck: "necklace", neckColour: "#d1b259", legs: "#2b3e50" }),
  look("Black Panther", { skin: "#252631", hairStyle: "bald", eyes: "#b9b6d0", top: "#262632", topStyle: "armour", trim: "#a1a0ae", legs: "#25252e", shoes: "#34323e", hat: "black-cat", hatColour: "#262630", hatTrim: "#9b98ac", neck: "necklace", extra: "#9694a4" }),
  look("Deadpool", { skin: "#b84e40", hairStyle: "bald", eyes: "#e7e6d8", top: "#a83b34", topStyle: "jumpsuit", trim: "#252930", legs: "#933931", shoes: "#343135", hat: "hood", hatColour: "#ad4138", hatTrim: "#272931", face: "mask", frame: "#992d2f", back: "satchel", extra: "#5f473a" }),
  look("Thanos", { skin: "#865778", hairStyle: "bald", eyes: "#91a2af", top: "#b08a42", topStyle: "armour", trim: "#6f3341", legs: "#4b354e", shoes: "#b08a42", hat: "helmet", hatColour: "#b89249", hatTrim: "#583b49", neck: "necklace", extra: "#d2b167" }),
] as const;

export const SUPPLIED_WEST: readonly (readonly PersonLook[])[] = [
  DEMON_SLAYER, MY_HERO, ONE_PUNCH, ATTACK_ON_TITAN, MARVEL,
];
