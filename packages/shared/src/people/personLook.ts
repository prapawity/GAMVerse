import { hexRgb as rgb, type Rgb } from "../voxelArt/artColour.js";
import { CAST_BACKS, CAST_TOPS } from "./parts/castClothes.js";
import { CAST_FACES } from "./parts/castFaces.js";
import { CAST_HAIR } from "./parts/castHair.js";
import { CAST_HATS } from "./parts/castHats.js";

export const HAIR_STYLES = ["short", "side", "messy", "buzz", "bald", "bob", "long", "pony", "twin", "bun", "buns", "curly", "afro", "braids", "spiky", "mohawk", ...CAST_HAIR] as const;
export type HairStyle = (typeof HAIR_STYLES)[number];
export const HATS = ["cap", "beanie", "hood", "headset", "wizard", "helmet", "crown", "bow", "flower", "cat-ears", "band", "straw", "beret", "fedora", "hard-hat", "chef", "hijab", "turban", "bandana", "horns", ...CAST_HATS] as const;
export type Hat = (typeof HATS)[number];
export const TOPS = ["plain", "hoodie", "stripes", "shirt", "suit", "overalls", "dress", "robe", "armour", "sweater", "vest", "apron", "sport", ...CAST_TOPS] as const;
export type Top = (typeof TOPS)[number];
export const BOTTOMS = ["trousers", "shorts", "skirt"] as const;
export type Bottom = (typeof BOTTOMS)[number];
export const FACE_THINGS = ["glasses", "round-glasses", "shades", "beard", "long-beard", "moustache", "stubble", "freckles", "mask", "eyepatch", ...CAST_FACES] as const;
export type FaceThing = (typeof FACE_THINGS)[number];
export const NECK_THINGS = ["scarf", "tie", "lanyard", "necklace"] as const;
export type NeckThing = (typeof NECK_THINGS)[number];
export const BACK_THINGS = ["backpack", "cape", "wings", ...CAST_BACKS] as const;
export type BackThing = (typeof BACK_THINGS)[number];

/** Everything that makes one person look different from another. */
export type PersonLook = {
  skin: Rgb; /** Colour of the iris. */ eyes?: Rgb; lashes?: boolean;
  hair: Rgb; hairStyle: HairStyle; /** Band around a ponytail, bun or braid. */ ribbon?: Rgb;
  top: Rgb; topStyle?: Top; /** Second colour of the top: stripes, tie, collar. */ trim?: Rgb;
  legs: Rgb; bottom?: Bottom; shoes: Rgb;
  hat?: Hat; hatColour?: Rgb; /** Second colour of the hat. */ hatTrim?: Rgb;
  face?: FaceThing | readonly FaceThing[]; /** Colour of the glasses. */ frame?: Rgb;
  neck?: NeckThing; back?: BackThing; /** Colour of what is worn on neck and back. */ extra?: Rgb;
};
export const faceThings = ({ face }: PersonLook): readonly FaceThing[] => (face === undefined ? [] : typeof face === "string" ? [face] : face);

export const SKIN_TONES: readonly Rgb[] = ["#ffdcc0", "#f7cfa8", "#eeb98c", "#d99b6c", "#b97a4f", "#945c3c", "#6f442f"].map(rgb);
export const HAIR_TONES: readonly Rgb[] = ["#2a2030", "#3b2a4a", "#4a2f24", "#7a4a2e", "#a8683a", "#d9793b", "#e8b45c", "#f3e0b0", "#c4c1d0", "#f2a3bd", "#6fa8dc", "#7d62b8", "#4f9c8a", "#b8405a"].map(rgb);
export const CLOTH_TONES: readonly Rgb[] = ["#8d62b8", "#e8735f", "#3fa79a", "#e9b44c", "#ec93a5", "#6fb1ea", "#7f9c4e", "#46569c", "#f6ead2", "#ffb066", "#b7a4e6", "#d9566b", "#5fc08a", "#4b4260"].map(rgb);
export const LEG_TONES: readonly Rgb[] = ["#3c4270", "#4a4f77", "#5a4a73", "#6d78b8", "#3a3d5c", "#7a5a4a", "#8b8fa8", "#4f6b5a"].map(rgb);
export const SHOE_TONES: readonly Rgb[] = ["#3a3346", "#f3eee6", "#7a4a34", "#c9566b", "#46569c"].map(rgb);
export const EYE_COLOUR: Rgb = rgb("#2d2140");
