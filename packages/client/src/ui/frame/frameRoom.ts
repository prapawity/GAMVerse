import type { Language } from "../../settings/personSettings";

/** How the frame stands in a window. Room is counted in letters: large letters in a large window are like a small window. Pure numbers. */
export interface FrameRoom {
  /** One column: panels cover the map, faces stand above it. */
  readonly phone: boolean;
  /** Room for whole sentences in the bar. */
  readonly wide: boolean;
  /** Little height: fewer rows, titles without a second line. */
  readonly low: boolean;
  /** No room for whole cards in a list: tiles are lower, and the button stands in the head. */
  readonly short: boolean;
  /** A phone with large letters: words before pictures. */
  readonly tight: boolean;
}

/** From this width (px) down the kit draws the bar of a phone, see parts.css. */
export const PHONE_MOST_PX = 800;
/** Larger letters leave no room for whole words on a phone, see tokens.css. */
export const PHONE_LETTERS_MOST = 125; // per cent
const WIDE_LEAST_PX = 1300, LOW_BELOW_PX = 640, SHORT_BELOW_PX = 860, TIGHT_BELOW_PX = 380; // at normal letters

export function frameRoom(widthPx: number, heightPx: number, letters: number): FrameRoom {
  const phone = widthPx <= PHONE_MOST_PX, size = (phone ? Math.min(letters, PHONE_LETTERS_MOST) : letters) / 100;
  return { phone, wide: !phone && widthPx / size >= WIDE_LEAST_PX, low: heightPx / size < LOW_BELOW_PX, short: heightPx / size < SHORT_BELOW_PX, tight: phone && widthPx / size < TIGHT_BELOW_PX };
}

/** Whole sentences stand in the bar from these widths on (px at normal letters). A talk needs its tools beside them, and English words are longer. */
const LONG_WORDS_FROM_PX: Readonly<Record<Language, { readonly alone: number; readonly talk: number }>> = { th: { alone: WIDE_LEAST_PX, talk: 1430 }, en: { alone: WIDE_LEAST_PX, talk: 1570 } };
export const hasLongWords = (widthPx: number, letters: number, language: Language, inTalk: boolean): boolean => widthPx > PHONE_MOST_PX && widthPx * 100 / letters >= LONG_WORDS_FROM_PX[language][inTalk ? "talk" : "alone"];

/** Widths in px at normal letters, as tokens.css and parts.css give them in rem. */
const RAIL_PX = 96, PANEL_PX = { usual: 440, wide: 624 }, MAP_LEAST_PX = 288;
/** Faces: two rows side by side, or one slim row. Pictures do not grow with the letters. */
export const FACES_WIDE_PX = 560, FACES_WIDE_SHARE = 0.4, FACES_SLIM_PX = 252, TALK_LIST_PX = 240;
export const SELF_PREVIEW_WIDTH_PX = 240, PHONE_SELF_PREVIEW_WIDTH_PX = 120;

/** none: there is no room, or nobody to see. top: above the map of a phone. */
export type FacesPlace = "none" | "list" | "preview" | "top" | "slim" | "wide";

export interface FacesNeed {
  readonly inTalk: boolean;
  readonly anyPicture: boolean;
  readonly selfPreview?: boolean;
  /** A share still has faces when the document is put away. */
  readonly shared: boolean;
  readonly document: boolean;
  readonly panel: "usual" | "wide" | null;
  readonly talkList: boolean;
}

/** Where the faces of a talk stand. Beside a panel only when I still see myself on the map between them. */
export function facesPlace(widthPx: number, letters: number, room: FrameRoom, need: FacesNeed): FacesPlace {
  if (!need.inTalk) return "none";
  const namesOnly = !need.anyPicture && !need.shared && !need.document;
  const preview = need.selfPreview && !need.shared && !need.document;
  if (room.phone) return need.panel || namesOnly ? "none" : preview ? "preview" : "top";
  // The list and its right inset fit in the same space as the slim faces.
  if (need.panel && widthPx - (RAIL_PX + PANEL_PX[need.panel] + MAP_LEAST_PX) * letters / 100 < FACES_SLIM_PX) return "none";
  if (preview) return "preview";
  if (namesOnly) return need.talkList ? "list" : "none";
  return need.panel || need.document || !need.anyPicture ? "slim" : "wide";
}
export function facesWidth(place: FacesPlace, widthPx: number): number {
  if (place === "preview") return widthPx <= PHONE_MOST_PX ? PHONE_SELF_PREVIEW_WIDTH_PX : SELF_PREVIEW_WIDTH_PX;
  if (place === "list") return TALK_LIST_PX;
  if (place === "slim") return FACES_SLIM_PX;
  if (place === "wide") return Math.round(Math.min(FACES_WIDE_PX, widthPx * FACES_WIDE_SHARE));
  return 0;
}

/** The names at the top leave the whole bottom row available to a question and the dock. */
const DOCK_WITH_CARD_MIN_PX = 1100;
export function roomForDock(widthPx: number, letters: number, panel: FacesNeed["panel"], faces: FacesPlace, card: boolean): boolean {
  if (widthPx <= PHONE_MOST_PX) return !panel && !card;
  const sides = (RAIL_PX + (panel ? PANEL_PX[panel] : 0)) * letters / 100;
  const pictures = faces === "list" || faces === "preview" ? 0 : facesWidth(faces, widthPx);
  return !card || widthPx - sides - pictures >= DOCK_WITH_CARD_MIN_PX;
}

/** Only a landscape phone with little height needs the compact conversation frame. */
export function isShortPhoneLandscape(room: Pick<FrameRoom, "phone" | "low">, widthPx: number, heightPx: number): boolean {
  return room.phone && room.low && widthPx > heightPx;
}


/** Tight short portrait phones share the compact controls, while faces keep their portrait arrangement. */
export function hasCompactPhoneTools(room: Pick<FrameRoom, "phone" | "low" | "tight">, widthPx: number, heightPx: number): boolean {
  return room.phone && room.low && (room.tight || widthPx > heightPx);
}
