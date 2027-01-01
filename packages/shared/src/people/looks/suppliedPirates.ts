import type { PersonLook } from "../personLook.js";
import { member, SKIN } from "./castMember.js";

type PaintedLook = Parameters<typeof member>[1];
const INK = "#20232b", GOLD = "#d6b24b", WHITE = "#ede8db";
const look = (name: string, own: Partial<PaintedLook>): PersonLook => member(name, {
  skin: SKIN.peach, eyes: "#38322c", hair: INK, hairStyle: "short",
  top: "#9b3638", topStyle: "jacket", trim: GOLD, legs: "#314d73", shoes: "#624531",
  ...own,
}).look;

/** Designs read from the thirty portraits supplied in collection eleven. */
export const SUPPLIED_PIRATES: readonly PersonLook[] = [
  look("Monkey D. Luffy", { hairStyle: "messy", top: "#c6493d", topStyle: "vest", trim: SKIN.peach, legs: "#3b6494", bottom: "shorts", hat: "straw", hatColour: "#d6b86d", hatTrim: "#c74038", shoes: "#9a743f" }),
  look("Roronoa Zoro", { skin: SKIN.honey, hair: "#76a17c", hairStyle: "spiky", top: "#4a7559", topStyle: "robe", trim: "#91393b", legs: "#313e3b", neck: "necklace", extra: GOLD, face: "stubble" }),
  look("Nami", { hair: "#db773d", hairStyle: "long", top: "#c4d9d1", topStyle: "stripes", trim: "#4e9d88", legs: "#557aa7", lashes: true, neck: "necklace", extra: GOLD, shoes: "#bd8752" }),
  look("Usopp", { skin: SKIN.tan, hairStyle: "curly", top: "#b49864", topStyle: "overalls", trim: "#e1d6ae", legs: "#958459", hat: "ranger", hatColour: "#ccbe84", hatTrim: "#78814f", face: "round-glasses", frame: "#a08447", neck: "scarf", extra: "#d7d0ba" }),
  look("Sanji", { hair: "#d8b842", hairStyle: "side", top: "#26334e", topStyle: "suit", trim: "#c3a34e", legs: "#26334e", neck: "tie", extra: "#9e8151", face: "goatee", shoes: "#252831" }),
  look("Tony Tony Chopper", { skin: "#be9669", hair: "#a97b50", hairStyle: "short", top: "#a96348", topStyle: "costume", trim: "#e2ceb2", legs: "#693d43", bottom: "shorts", hat: "bear", hatColour: "#d17084", hatTrim: "#eee7da", eyes: "#332a23", shoes: "#6e5146" }),
  look("Nico Robin", { hair: "#232735", hairStyle: "long", eyes: "#78a3ae", top: "#4c3f7b", topStyle: "vest", trim: "#8d7597", legs: "#715081", bottom: "skirt", hat: "headset", hatColour: GOLD, hatTrim: "#4b3671", lashes: true, shoes: "#3b324c" }),
  look("Franky", { skin: SKIN.tan, hair: "#4cabc0", hairStyle: "quiff", eyes: "#6884a0", top: "#b34848", topStyle: "armour", trim: "#e3cb9d", legs: "#354f72", bottom: "shorts", face: "shades", frame: "#34424b", neck: "necklace", extra: GOLD }),
  look("Brook", { skin: "#e8e2d4", hairStyle: "afro", top: "#2a2b35", topStyle: "suit", trim: "#a98b4d", legs: "#30303a", hat: "crown", hatColour: GOLD, hatTrim: "#a43e47", face: "round-glasses", frame: "#bd7045", neck: "tassel", extra: "#a55686", shoes: "#332e3c" }),
  look("Jinbe", { skin: "#80b7c8", hair: "#2d2b3c", hairStyle: "topknot", eyes: "#463b39", top: "#cb7655", topStyle: "happi", trim: "#363a6b", legs: "#5e6383", face: ["moustache", "goatee"], shoes: "#b78a62", neck: "necklace", extra: "#d7ca9d" }),
  look("Portgas D. Ace", { skin: SKIN.honey, hairStyle: "messy", top: SKIN.honey, topStyle: "vest", trim: "#c79e76", legs: "#394454", bottom: "shorts", hat: "sunhat", hatColour: "#ce823d", hatTrim: "#784632", neck: "necklace", extra: "#c54c3e", face: "freckles", shoes: "#4c3c32" }),
  look("Sabo", { hair: "#d5bc78", hairStyle: "wavy", top: "#2b4152", topStyle: "coat", trim: "#576783", legs: "#405267", hat: "top-hat", hatColour: "#252e38", hatTrim: "#496c9e", neck: "scarf", extra: "#e1dfd5", shoes: "#383d41" }),
  look("Trafalgar Law", { skin: SKIN.honey, hairStyle: "short", top: "#deb45c", topStyle: "spots", trim: "#303b44", legs: "#586876", hat: "shepherd-hat", hatColour: "#d8d1bd", hatTrim: "#454046", face: "goatee", neck: "necklace", extra: "#9e7848" }),
  look("Eustass Kid", { skin: "#e8c7ab", hair: "#bb4e3e", hairStyle: "flare", top: "#8b3438", topStyle: "coat", trim: "#c9b496", legs: "#40474f", hat: "band", hatColour: "#7f6038", hatTrim: GOLD, face: "glasses", frame: GOLD, back: "cape", extra: "#8f413d" }),
  look("Shanks", { skin: SKIN.honey, hair: "#9f433f", hairStyle: "parted", top: WHITE, topStyle: "shirt", trim: "#635f59", legs: "#5b666d", bottom: "shorts", back: "cape", extra: "#282e3a", face: "stubble", shoes: "#876a47" }),
  look("Edward Newgate", { skin: "#d6b99d", hair: "#d4c6a8", hairStyle: "bald", top: "#d6b99d", topStyle: "vest", trim: "#b99a79", legs: "#b2aca0", hat: "bandana", hatColour: "#282b31", hatTrim: "#4b4a44", face: "moustache", back: "cape", extra: "#e1d9c4", shoes: "#34363c" }),
  look("Marshall D. Teach", { skin: "#c69776", hairStyle: "long", top: "#9f4548", topStyle: "coat", trim: GOLD, legs: "#435b4a", hat: "cocked-hat", hatColour: "#3b3e38", hatTrim: "#739c7b", face: "beard", neck: "necklace", extra: "#6eaa83", shoes: "#323336" }),
  look("Kaido", { skin: "#ae896f", hairStyle: "long", top: "#ae896f", topStyle: "scales", trim: "#44516a", legs: "#53516c", hat: "horns", hatColour: "#ddd0b4", hatTrim: "#6f5d54", face: ["moustache", "long-beard"], back: "cape", extra: "#3d3b47", shoes: "#3d3747" }),
  look("Charlotte Linlin", { skin: "#e4baaf", hair: "#d790b1", hairStyle: "ringlets", eyes: "#b46b9a", top: "#d493a7", topStyle: "spots", trim: "#96365c", legs: "#dfb2a6", bottom: "skirt", hat: "cocked-hat", hatColour: "#a74a77", hatTrim: GOLD, lashes: true, shoes: "#934b78" }),
  look("Charlotte Katakuri", { skin: SKIN.honey, hair: "#99443f", hairStyle: "spiky", top: SKIN.honey, topStyle: "vest", trim: "#583c3b", legs: "#433c47", neck: "scarf", extra: "#c5bdb0", face: "mask", frame: "#a99b8a", shoes: "#403b40" }),
  look("Donquixote Doflamingo", { skin: SKIN.tan, hair: "#d9ba69", hairStyle: "spiky", top: "#d18c9d", topStyle: "coat", trim: "#e1bdc8", legs: "#a66879", face: "shades", frame: "#963a65", back: "cape", extra: "#d59ab0", shoes: "#463b4f" }),
  look("Crocodile", { skin: "#c1a488", hairStyle: "slick", top: "#9a9d68", topStyle: "vest", trim: "#514e35", legs: "#3e4345", back: "cape", extra: "#8b7c60", face: "stubble", neck: "scarf", neckColour: "#cbbd8f", shoes: "#413b36" }),
  look("Boa Hancock", { skin: "#f0cebd", hair: "#292b4a", hairStyle: "long", eyes: "#665e81", top: "#a8445a", topStyle: "dress", trim: "#dfb4c7", bottom: "skirt", legs: "#e3b4aa", lashes: true, neck: "necklace", extra: GOLD, shoes: "#4b2e45" }),
  look("Dracule Mihawk", { skin: "#d7b99e", hairStyle: "slick", eyes: "#d7b854", top: "#65404a", topStyle: "coat", trim: "#c99c5d", legs: "#b8b8b0", hat: "alpine", hatColour: "#352d37", hatTrim: "#d1b668", face: ["moustache", "goatee"], neck: "necklace", extra: GOLD, shoes: "#3f343a" }),
  look("Enel", { skin: "#d8c1a9", hair: "#ddd6bd", hairStyle: "bald", top: "#d8c1a9", topStyle: "vest", trim: GOLD, legs: "#c4d7da", hat: "bandana", hatColour: "#e5dfd3", hatTrim: "#d0c5b4", neck: "necklace", extra: GOLD, shoes: "#957749" }),
  look("Sakazuki", { skin: "#bd9071", hairStyle: "buzz", top: "#ae493e", topStyle: "suit", trim: "#ead0a9", legs: "#a7463d", hat: "cap", hatColour: "#dfdfcf", hatTrim: "#41514e", back: "cape", extra: WHITE, neck: "tie", neckColour: "#7d3635", shoes: "#563c36" }),
  look("Kuzan", { skin: "#c4a083", hairStyle: "curly", top: "#4f718a", topStyle: "vest", trim: "#d7ddd3", legs: "#576d8c", hat: "band", hatColour: "#779d8a", hatTrim: "#485f63", back: "cape", extra: WHITE, neck: "tie", neckColour: "#d6bd70", shoes: "#343f49" }),
  look("Borsalino", { skin: "#b89a77", hairStyle: "curly", top: "#c1a05d", topStyle: "stripes", trim: "#e1d3a1", legs: "#ae955d", face: "shades", frame: "#bb7452", back: "cape", extra: WHITE, neck: "tie", neckColour: "#7b6541", shoes: "#4c473b" }),
  look("Monkey D. Garp", { skin: "#c0a18b", hair: "#b7b9b7", hairStyle: "spiky", top: "#718b9f", topStyle: "suit", trim: "#dce1db", legs: "#5b768e", face: "stubble", back: "cape", extra: WHITE, neck: "tie", neckColour: "#4f9caf", shoes: "#3b4851" }),
  look("Gol D. Roger", { skin: "#d0ac8b", hairStyle: "wild", top: "#a8403e", topStyle: "coat", trim: GOLD, legs: "#494539", hat: "cocked-hat", hatColour: "#9f383a", hatTrim: GOLD, face: "moustache", neck: "scarf", extra: "#dfdac9", shoes: "#4b3a30" }),
];
