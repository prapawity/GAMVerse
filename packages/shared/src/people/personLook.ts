import { hexRgb as rgb, type Rgb } from "../voxelArt/artColour.js";
import { CAST_BACKS } from "./parts/castBacks.js";
import { CAST_FACES } from "./parts/castFaces.js";
import { CAST_HAIR } from "./parts/castHair.js";
import { CAST_HATS } from "./parts/castHats.js";
import { CAST_TOPS } from "./parts/castTops.js";

export const HAIR_STYLES = ["short", "side", "messy", "buzz", "bald", "bob", "long", "pony", "twin", "bun", "buns", "curly", "afro", "braids", "spiky", "mohawk", "parted", "pixie", "slick", "wreath", "locs", ...CAST_HAIR] as const;
export type HairStyle = (typeof HAIR_STYLES)[number];
export const HATS = ["cap", "beanie", "hood", "headset", "wizard", "helmet", "crown", "bow", "flower", "cat-ears", "band", "straw", "beret", "fedora", "hard-hat", "chef", "hijab", "turban", "bandana", "horns", ...CAST_HATS] as const;
export type Hat = (typeof HATS)[number];
export const TOPS = ["plain", "hoodie", "stripes", "shirt", "suit", "overalls", "dress", "robe", "armour", "sweater", "vest", "apron", "sport", "cardigan", "jacket", "tunic", ...CAST_TOPS] as const;
export type Top = (typeof TOPS)[number];
export const BOTTOMS = ["trousers", "shorts", "skirt"] as const;
export type Bottom = (typeof BOTTOMS)[number];
export const FACE_THINGS = ["glasses", "round-glasses", "shades", "beard", "long-beard", "moustache", "stubble", "freckles", "mask", "eyepatch", ...CAST_FACES] as const;
export type FaceThing = (typeof FACE_THINGS)[number];
export const NECK_THINGS = ["scarf", "tie", "lanyard", "necklace", "tassel"] as const;
export type NeckThing = (typeof NECK_THINGS)[number];
export const BACK_THINGS = ["backpack", "cape", "wings", ...CAST_BACKS] as const;
export type BackThing = (typeof BACK_THINGS)[number];

/** Everything that makes one person look different from another. */
export type PersonLook = {
  portraitId?: string;
  skin: Rgb; /** Colour of the iris. */ eyes?: Rgb; lashes?: boolean;
  hair: Rgb; hairStyle: HairStyle; /** Band around a ponytail, bun or braid. */ ribbon?: Rgb;
  top: Rgb; topStyle?: Top; /** Second colour of the top: stripes, tie, collar. */ trim?: Rgb;
  legs: Rgb; bottom?: Bottom; shoes: Rgb;
  hat?: Hat; hatColour?: Rgb; /** Second colour of the hat. */ hatTrim?: Rgb;
  face?: FaceThing | readonly FaceThing[]; /** Colour of the glasses. */ frame?: Rgb;
  neck?: NeckThing; back?: BackThing; /** Colour of what is worn on neck and back. */ extra?: Rgb; /** Colour at the neck where it differs from the back. */ neckColour?: Rgb;
};
export const faceThings = ({ face }: PersonLook): readonly FaceThing[] => (face === undefined ? [] : typeof face === "string" ? [face] : face);

export const SKIN_TONES: readonly Rgb[] = ["#ffdcc0", "#f7cfa8", "#eeb98c", "#d99b6c", "#b97a4f", "#945c3c", "#6f442f"].map(rgb);
export const HAIR_TONES: readonly Rgb[] = ["#241a2a", "#3b2440", "#4a2c20", "#7a3f22", "#a85a2a", "#d9632a", "#e8b040", "#f4e2a8", "#cfc6d8", "#e8608c", "#2f86d0", "#6a45a8", "#2a8c7c", "#b8304c"].map(rgb);
export const CLOTH_TONES: readonly Rgb[] = ["#7a4fb0", "#d8492f", "#1c8f8a", "#e8a020", "#d84f7c", "#2f86c8", "#6f8f2c", "#33489a", "#f8ecd0", "#ef7a24", "#8c2f6b", "#c02f45", "#2f7a4a", "#4a3a66"].map(rgb);
export const LEG_TONES: readonly Rgb[] = ["#33447c", "#3b3548", "#5a3a5c", "#3a5a9c", "#2c3a5c", "#6b4a3a", "#8a5a34", "#2f5a4a"].map(rgb);
export const SHOE_TONES: readonly Rgb[] = ["#33293f", "#fbf4e4", "#6b3a26", "#c92f45", "#2f66b8"].map(rgb);
export const EYE_COLOUR: Rgb = rgb("#2d2140");
