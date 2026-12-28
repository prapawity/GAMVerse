import { useShownSettings } from "../../settings/browserSettings";

/** All words of the first-person view in one place. */
export const VIEW_LABELS = {
  th: {
    toysTitle: "อาวุธ",
    putAway: "เก็บอาวุธ",
    inHand: "กำลังถือ",
    closeToys: "ปิด",
    toysNote: "กดเพื่อใช้งาน เฉพาะผู้ที่อยู่ใกล้เท่านั้นที่มองเห็น",
  },
  en: {
    toysTitle: "Weapons",
    putAway: "Unequip",
    inHand: "Equipped",
    closeToys: "Close",
    toysNote: "Click to use. Only nearby participants can see it.",
  },
} as const;
export type ViewLabels = (typeof VIEW_LABELS)["th" | "en"];
export const useViewLabels = (): ViewLabels => VIEW_LABELS[useShownSettings().language];
