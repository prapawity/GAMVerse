import { useShownSettings } from "../../settings/browserSettings";

/** All words of the first-person view in one place. */
export const VIEW_LABELS = {
  th: {
    leave: "กลับไปดูแผนที่",
    leaveHint: "กลับไปดูแผนที่ · V หรือ Esc",
    zoom: "ดูใกล้หรือไกล",
    nearer: "ใกล้เข้า",
    farther: "ไกลออก",
    toys: "ของเล่น",
    toysHint: "ของเล่น · B",
    toysTitle: "หยิบของเล่น",
    putAway: "เก็บของเล่น",
    inHand: "อยู่ในมือคุณ",
    closeToys: "ปิด",
    toysNote: "กดเพื่อเล่น เห็นเฉพาะคนที่อยู่ใกล้คุณ",
  },
  en: {
    leave: "Back to the map view",
    leaveHint: "Back to the map view · V or Esc",
    zoom: "How near the picture is",
    nearer: "Nearer",
    farther: "Farther",
    toys: "Toys",
    toysHint: "Toys · B",
    toysTitle: "Take a toy",
    putAway: "Put the toy away",
    inHand: "In your hand",
    closeToys: "Close",
    toysNote: "Click to play with the toy. Only people near you see it.",
  },
} as const;
export type ViewLabels = (typeof VIEW_LABELS)["th" | "en"];
export const useViewLabels = (): ViewLabels => VIEW_LABELS[useShownSettings().language];
