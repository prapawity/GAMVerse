import { useShownSettings } from "../../settings/browserSettings";

/** All words of the first-person view in one place. */
export const VIEW_LABELS = {
  th: {
    toysTitle: "หยิบของเล่น",
    putAway: "เก็บของเล่น",
    inHand: "อยู่ในมือคุณ",
    closeToys: "ปิด",
    toysNote: "กดเพื่อเล่น เห็นเฉพาะคนที่อยู่ใกล้คุณ",
  },
  en: {
    toysTitle: "Take a toy",
    putAway: "Put the toy away",
    inHand: "In your hand",
    closeToys: "Close",
    toysNote: "Click to play with the toy. Only people near you see it.",
  },
} as const;
export type ViewLabels = (typeof VIEW_LABELS)["th" | "en"];
export const useViewLabels = (): ViewLabels => VIEW_LABELS[useShownSettings().language];
