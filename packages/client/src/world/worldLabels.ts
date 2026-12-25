import { useShownSettings } from "../settings/browserSettings";

/** The few words the map itself shows. The words of the screens around it stand in ui/words, which the map does not know. */
export const WORLD_LABELS = {
  th: {
    map: "แผนที่ออฟฟิศ กดที่พื้นเพื่อเดินไป",
    only2d: "เครื่องนี้แสดงภาพ 3 มิติไม่ได้ตอนนี้ จึงใช้แผนที่จากด้านบน การจัดห้องต้องใช้ภาพ 3 มิติ",
    try3d: "ลองภาพ 3 มิติอีกครั้ง",
    resting: "พักภาพไว้เพื่อประหยัดไฟ ขยับเมาส์หรือกดปุ่มใดก็ได้เพื่อไปต่อ",
    drive: "ขับรถคันนี้",
    getOut: "ลงจากรถ",
  },
  en: {
    map: "Map of the office. Press the ground to walk there",
    only2d: "This computer cannot show 3D now, so you see the map from above. Furnishing needs 3D",
    try3d: "Try 3D again",
    resting: "The picture rests to save power. Move the mouse or press any key to go on",
    drive: "Drive this",
    getOut: "Get out",
  },
} as const;
export type WorldLabels = (typeof WORLD_LABELS)["th" | "en"];
export const useWorldLabels = (): WorldLabels => WORLD_LABELS[useShownSettings().language];
