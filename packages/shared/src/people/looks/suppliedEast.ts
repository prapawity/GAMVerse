import type { PersonLook } from "../personLook.js";
import { member, SKIN } from "./castMember.js";

type PaintedLook = Parameters<typeof member>[1];
const INK = "#20212d", WHITE = "#edeae4", STEEL = "#a6adb5";
const look = (name: string, own: Partial<PaintedLook>): PersonLook => member(name, {
  skin: SKIN.peach, eyes: "#3b3543", hair: INK, hairStyle: "short",
  top: "#20212d", topStyle: "jacket", trim: WHITE, legs: "#272b3a", shoes: "#282935",
  ...own,
}).look;

// Each row follows the supplied Portrait/01–10 files. Palettes and dress details
// are taken from those portraits, including the white-haired and armoured forms.
const REBORN = [
  look("Tsunayoshi Sawada", { hair: "#7d482e", hairStyle: "flare", eyes: "#e9982a", top: "#c53929", topStyle: "jacket", trim: "#afb7b8", legs: "#364052", shoes: "#e3e4dd" }),
  look("Reborn", { hairStyle: "slick", eyes: "#181922", hat: "fedora", hatColour: "#201922", hatTrim: "#ed982a", topStyle: "suit", trim: "#b43c39", neck: "tie", neckColour: "#c0392c", extra: "#c0392c", shoes: "#161723" }),
  look("Hayato Gokudera", { hair: "#d4d8dd", hairStyle: "long", eyes: "#69948c", top: "#27232c", topStyle: "coat", trim: "#6544a2", legs: "#353449", neck: "necklace", extra: STEEL, shoes: "#242430" }),
  look("Takeshi Yamamoto", { hairStyle: "spiky", eyes: "#8e754d", top: "#2e2c2d", topStyle: "suit", trim: "#fbf9ef", neck: "tie", extra: "#15181e", legs: "#383942" }),
  look("Kyouya Hibari", { hairStyle: "messy", eyes: "#6d717d", top: "#202128", topStyle: "suit", trim: "#f7f3ee", neck: "tie", extra: "#191f29", legs: "#25262e" }),
  look("Lambo", { hair: "#2b3028", hairStyle: "afro", eyes: "#60a44b", top: "#e6e6d6", topStyle: "spots", trim: "#282d27", legs: "#e9e7dd", shoes: "#342b2a", hat: "horns", hatColour: "#d8cd99", hatTrim: "#94916d" }),
  look("Mukuro Rokudou", { hair: "#243e76", hairStyle: "side", eyes: "#b43d45", top: "#414638", topStyle: "coat", trim: "#a0a5a1", legs: "#303a38", neck: "scarf", extra: "#59634b" }),
  look("Chrome Dokuro", { hair: "#282c57", hairStyle: "windsweep", eyes: "#84579e", top: "#505336", topStyle: "uniform", trim: "#c3bf93", face: "eyepatch", frame: "#23242b", bottom: "skirt", legs: "#505336", shoes: "#242432", lashes: true }),
  look("Ryouhei Sasagawa", { skin: SKIN.honey, hair: "#e0dce4", hairStyle: "spiky", eyes: "#716649", topStyle: "suit", trim: "#f6f2e7", neck: "tie", extra: "#4d4850", shoes: "#1a1b23" }),
  look("Byakuran", { skin: SKIN.fair, hair: "#ececf6", hairStyle: "wild", eyes: "#9e77c2", top: "#ecece7", topStyle: "coat", trim: "#aabdb8", legs: "#e8e7ed", shoes: "#f2eee4", neck: "scarf", extra: "#d4ddd7" }),
] as const;

const NARUTO = [
  look("Naruto Uzumaki", { hair: "#f5cd38", hairStyle: "flare", eyes: "#429bd3", top: "#ed8127", topStyle: "jumpsuit", trim: "#222e39", legs: "#e77a26", shoes: "#25344a", hat: "band", hatColour: "#273145", hatTrim: STEEL }),
  look("Sasuke Uchiha", { skin: SKIN.fair, hair: "#1d1e29", hairStyle: "wild", top: "#b5a9ae", topStyle: "shirt", trim: "#403c55", legs: "#343446", shoes: "#283344", neck: "tassel", extra: "#79679b" }),
  look("Sakura Haruno", { skin: SKIN.fair, hair: "#e6a1b5", hairStyle: "bob", eyes: "#79ad9e", top: "#ae263c", topStyle: "tunic", trim: "#d9d0c4", legs: "#59505c", shoes: "#313440", lashes: true, hat: "band", hatColour: "#a93047", hatTrim: STEEL }),
  look("Kakashi Hatake", { hair: "#c7c8d5", hairStyle: "windsweep", top: "#687856", topStyle: "vest", trim: "#263346", legs: "#283547", shoes: "#293449", face: "mask", frame: "#253249", hat: "band", hatColour: "#263147", hatTrim: STEEL }),
  look("Gaara", { skin: SKIN.fair, hair: "#a63b2c", hairStyle: "spiky", eyes: "#77a9a2", top: "#8e4a35", topStyle: "coat", trim: "#b4aa8d", legs: "#783d31", shoes: "#564136", back: "map-tube", extra: "#bd9e6e" }),
  look("Neji Hyuuga", { skin: SKIN.fair, hair: "#302631", hairStyle: "long", eyes: "#ddd4e8", top: "#ece8df", topStyle: "tunic", trim: "#c4bdba", legs: "#555465", shoes: "#29364c", hat: "band", hatColour: "#39374b", hatTrim: STEEL }),
  look("Shikamaru Nara", { hair: "#383b2b", hairStyle: "topknot", top: "#707a4e", topStyle: "vest", trim: "#373f31", legs: "#333943", shoes: "#30394b" }),
  look("Itachi Uchiha", { skin: SKIN.fair, hair: "#27232d", hairStyle: "long", eyes: "#b83d3d", top: "#24232d", topStyle: "coat", trim: "#b13c47", legs: "#282536", shoes: "#2a3040", hat: "band", hatColour: "#33303c", hatTrim: STEEL, neck: "necklace", extra: STEEL }),
  look("Haku", { skin: SKIN.fair, hair: "#252638", hairStyle: "pony", eyes: "#5e465a", top: "#45747d", topStyle: "happi", trim: "#e2cfad", legs: "#a69987", shoes: "#30374a", hat: "band", hatColour: "#37394c", hatTrim: STEEL, lashes: true }),
  look("Deidara", { hair: "#e8bb3a", hairStyle: "split-tail", eyes: "#5197b1", top: "#292737", topStyle: "coat", trim: "#ad3e3d", legs: "#333044", shoes: "#2d3040", hat: "band", hatColour: "#4d4a4d", hatTrim: STEEL }),
] as const;

const BLEACH = [
  look("Ichigo Kurosaki", { hair: "#e9a33c", hairStyle: "spiky", eyes: "#9a6843", top: "#20262b", topStyle: "happi", trim: "#f2eee0", legs: "#22252e", shoes: "#c4b99b", neck: "tassel", extra: "#f0eadc" }),
  look("Rukia Kuchiki", { skin: SKIN.fair, hair: "#2c253d", hairStyle: "bob", eyes: "#6a5687", top: "#292738", topStyle: "happi", trim: "#ece5e0", legs: "#292738", shoes: "#d4c8b7", lashes: true }),
  look("Renji Abarai", { skin: SKIN.honey, hair: "#aa3d3d", hairStyle: "pony", top: "#202b2a", topStyle: "happi", trim: "#e3dfce", legs: "#242c2b", shoes: "#b9a98c", hat: "band", hatColour: "#4e303e", hatTrim: "#4e303e" }),
  look("Orihime Inoue", { skin: SKIN.fair, hair: "#d87535", hairStyle: "flowing", eyes: "#835e64", top: "#303146", topStyle: "cardigan", trim: "#f1e3df", legs: "#c1b5c3", bottom: "skirt", shoes: "#5b4247", hat: "star-clip", hatColour: "#6f9cae", hatTrim: "#d9e9e8", lashes: true }),
  look("Uryuu Ishida", { skin: SKIN.fair, hair: "#1d2944", hairStyle: "side", eyes: "#657d91", top: "#dce3ec", topStyle: "uniform", trim: "#254976", legs: "#dce3ec", shoes: "#f2ede0", face: "glasses", frame: "#a0a9b6" }),
  look("Yasutora Sado", { skin: SKIN.amber, hair: "#35292c", hairStyle: "messy", eyes: "#50443d", top: "#494552", topStyle: "shirt", trim: "#aeaaad", legs: "#353746", shoes: "#433331", neck: "necklace", extra: "#d6b85f" }),
  look("Sousuke Aizen", { skin: SKIN.peach, hair: "#72523c", hairStyle: "slick", top: "#ede9de", topStyle: "coat", trim: "#27222e", legs: "#e6e2da", shoes: "#d6ccba" }),
  look("Ulquiorra Cifer", { skin: "#e2e8e0", hair: "#283536", hairStyle: "long", eyes: "#598671", top: "#e6e9df", topStyle: "coat", trim: "#222e2d", legs: "#e8e7de", shoes: "#ece8d8", hat: "horns", hatColour: "#e0e5d7", hatTrim: "#a8b1a0" }),
  look("Toushirou Hitsugaya", { skin: SKIN.fair, hair: "#d5e2e9", hairStyle: "flare", eyes: "#51a6b1", top: "#e2e4df", topStyle: "coat", trim: "#253543", legs: "#2c3542", shoes: "#c9c2af", back: "cape", extra: "#b0d9e7" }),
  look("Byakuya Kuchiki", { skin: SKIN.fair, hair: "#22232d", hairStyle: "long", top: "#e6e8e3", topStyle: "coat", trim: "#272632", legs: "#282731", shoes: "#d6ccba", neck: "scarf", extra: "#dfe7e3", hat: "star-clip", hatColour: "#d2dfd7", hatTrim: "#edf0e3" }),
] as const;

const SOLO = [
  look("Jin-woo Sung", { skin: SKIN.fair, hair: "#262a37", hairStyle: "messy", eyes: "#698aa7", top: "#6e86a8", topStyle: "jacket", trim: "#c1d2df", legs: "#272737", shoes: "#252632" }),
  look("Hae-in Cha", { skin: SKIN.fair, hair: "#d8c18b", hairStyle: "bob", eyes: "#927968", top: "#9b6d5e", topStyle: "armour", trim: "#d9c791", legs: "#464052", shoes: "#a8936e", lashes: true }),
  look("Yoon-ho Baek", { skin: SKIN.honey, hair: "#ad552d", hairStyle: "wild", eyes: "#a27a42", top: "#343839", topStyle: "suit", trim: "#e6e9e6", legs: "#383c3e", neck: "tie", extra: "#23272b" }),
  look("Jong-in Choi", { skin: SKIN.fair, hair: "#a1354f", hairStyle: "parted", eyes: "#72544e", top: "#b14556", topStyle: "suit", trim: "#252a2b", legs: "#343137", face: "glasses", frame: "#4b323a", neck: "tie", extra: "#1f252c" }),
  look("Gun-hee Go", { skin: SKIN.honey, hair: "#8a9696", hairStyle: "slick", eyes: "#7d7963", top: "#333a3e", topStyle: "suit", trim: "#e7e6e2", legs: "#333a3e", face: ["goatee", "moustache"], frame: "#b5baba", neck: "tie", extra: "#262c31" }),
  look("Igris", { skin: "#182534", hair: "#162131", hairStyle: "bald", eyes: "#57c7e7", top: "#152d41", topStyle: "armour", trim: "#477b9c", legs: "#1a3040", shoes: "#172737", hat: "helmet", hatColour: "#182c3f", hatTrim: "#59bdd6", back: "cape", extra: "#28334f" }),
  look("Tae-shik Kang", { hair: "#59416e", hairStyle: "spiky", top: "#373c3c", topStyle: "suit", trim: "#e4e9e9", legs: "#353b3d", neck: "tie", extra: "#292e33" }),
  look("Joo-hee Lee", { skin: SKIN.fair, hair: "#b9703d", hairStyle: "long", eyes: "#7994a4", top: "#bb7356", topStyle: "shawl", trim: "#e1c17b", legs: "#b47762", bottom: "skirt", shoes: "#81513c", neck: "scarf", extra: "#e7d8c8", lashes: true }),
  look("Chi-yul Song", { skin: SKIN.honey, hair: "#7b5c3d", hairStyle: "long", eyes: "#a09376", top: "#788b91", topStyle: "jacket", trim: "#b9ac87", legs: "#414951", shoes: "#514b42", neck: "scarf", extra: "#bdb293" }),
  look("Jin-chul Woo", { skin: SKIN.peach, hair: "#a89661", hairStyle: "slick", eyes: "#6b7f8d", top: "#363e44", topStyle: "suit", trim: "#f1ede6", legs: "#333c42", neck: "tie", extra: "#252a30" }),
] as const;

const JUJUTSU = [
  look("Yuuji Itadori", { hair: "#d5a095", hairStyle: "spiky", eyes: "#a57c5d", top: "#31364a", topStyle: "hoodie", trim: "#ad3a3b", legs: "#32384d", shoes: "#c44045", neck: "scarf", extra: "#a5343a" }),
  look("Satoru Gojou", { skin: SKIN.fair, hair: "#e1e4ed", hairStyle: "flare", eyes: "#6ec9ed", top: "#2e293f", topStyle: "coat", trim: "#47405a", legs: "#2a283e", shoes: "#272334", face: "shades", frame: "#171925" }),
  look("Megumi Fushiguro", { hair: "#182b32", hairStyle: "wild", eyes: "#526269", top: "#29333b", topStyle: "uniform", trim: "#a4935a", legs: "#2c3540", shoes: "#8c5d43" }),
  look("Nobara Kugisaki", { skin: SKIN.fair, hair: "#b7834b", hairStyle: "bob", eyes: "#a37a5b", top: "#343f67", topStyle: "uniform", trim: "#b5a360", legs: "#343f67", bottom: "skirt", shoes: "#805135", lashes: true }),
  look("Sukuna Ryoumen", { skin: "#d39e99", hair: "#a84c5a", hairStyle: "flare", eyes: "#8f283e", top: "#e7c8c6", topStyle: "happi", trim: "#554050", legs: "#665567", shoes: "#3e3038", face: "freckles" }),
  look("Mahito", { skin: "#d4cebf", hair: "#91a3aa", hairStyle: "long", eyes: "#767499", top: "#333843", topStyle: "plaid", trim: "#9297a1", legs: "#e1dcca", shoes: "#373541", face: "freckles" }),
  look("Kento Nanami", { hair: "#d9d09b", hairStyle: "slick", eyes: "#9a8660", top: "#b9aa8c", topStyle: "suit", trim: "#527e87", legs: "#b0a080", shoes: "#684e3a", face: "shades", frame: "#d1d0b4", neck: "tie", extra: "#e1c684" }),
  look("Toge Inumaki", { skin: SKIN.fair, hair: "#c1cabb", hairStyle: "short", eyes: "#857d99", top: "#293951", topStyle: "coat", trim: "#6e6f94", legs: "#29364d", shoes: "#b8bab7", neck: "scarf", extra: "#2b344a" }),
  look("Aoi Toudou", { skin: SKIN.tan, hair: "#373443", hairStyle: "topknot", eyes: "#5e574c", top: "#b28b73", topStyle: "plain", trim: "#c19b7b", legs: "#39394b", shoes: "#34333e", face: "freckles" }),
  look("Chousou", { skin: "#d4d0c3", hair: "#2e2c35", hairStyle: "buns", eyes: "#875b72", top: "#e0dbcf", topStyle: "happi", trim: "#5b4b67", legs: "#65566e", shoes: "#33333c", neck: "scarf", extra: "#4c3e5c", face: "freckles" }),
] as const;

export const SUPPLIED_EAST: readonly (readonly PersonLook[])[] = [REBORN, NARUTO, BLEACH, SOLO, JUJUTSU];
