import { hexRgb } from "../../voxelArt/artColour.js";
import type { PersonLook } from "../personLook.js";

/** Somebody of GAMVerse's own cast: a name for the picker and a look. */
export type CastMember = { name: string; look: PersonLook };
export type CastGroup = Readonly<Record<string, CastMember>>;

type Colours = "skin" | "eyes" | "hair" | "top" | "trim" | "legs" | "shoes" | "hatColour" | "hatTrim" | "extra" | "neckColour" | "ribbon" | "frame";
/** A look written with colours as "#rrggbb". */
type Written = { [Key in keyof PersonLook]: Key extends Colours ? string : PersonLook[Key] };
export const member = (name: string, written: Written): CastMember =>
  ({ name, look: Object.fromEntries(Object.entries(written).map(([key, value]) => [key, typeof value === "string" && value.startsWith("#") ? hexRgb(value) : value])) as PersonLook });

export const SKIN = { fair: "#ffdcc0", peach: "#f7cfa8", honey: "#eeb98c", tan: "#d99b6c", amber: "#b97a4f", brown: "#945c3c", deep: "#6f442f" } as const;
/** Somebody in a costume: one colour from the ears to the toes, and a belly in another. */
export const inCostume = (name: string, skin: string, hat: NonNullable<PersonLook["hat"]>, colour: string, trim: string, more: Partial<Written> = {}): CastMember =>
  member(name, { skin, hair: colour, hairStyle: "bald", top: colour, topStyle: "costume", trim, legs: colour, shoes: trim, hat, hatColour: colour, hatTrim: trim, ...more });
