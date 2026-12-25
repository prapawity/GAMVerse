import { personSettings, useShownSettings } from "../settings/browserSettings";

/** The few words the map itself shows. The words of the screens around it stand in ui/words, which the map does not know. */
export const WORLD_LABELS = {
  th: {
    map: "แผนที่ออฟฟิศ กดที่พื้นเพื่อเดินไป",
    only2d: "เครื่องนี้แสดงภาพ 3 มิติไม่ได้ตอนนี้ จึงใช้แผนที่จากด้านบน การจัดห้องต้องใช้ภาพ 3 มิติ",
    try3d: "ลองภาพ 3 มิติอีกครั้ง",
    resting: "พักภาพไว้เพื่อประหยัดไฟ ขยับเมาส์หรือกดปุ่มใดก็ได้เพื่อไปต่อ",
    drive: "ขับรถคันนี้",
    getOut: "ลงจากรถ",
    dragToTurn: "ลากเพื่อหมุนดู", you: "คุณ", open: "เปิด", arrival: "จุดเริ่มต้น",
    thing: "เครื่องมือของชิ้นที่เลือก", move: "ย้าย", turn: "หมุน", remove: "ลบ",
    drag: "กดของค้างไว้แล้วลากไปที่ใหม่",
    freeDesks: "โต๊ะว่าง", takeDesk: "ใช้โต๊ะนี้", taking: "กำลังจอง…", oneDesk: "มีโต๊ะได้คนละหนึ่งตัวต่อออฟฟิศ",
  },
  en: {
    map: "Map of the office. Press the ground to walk there",
    only2d: "This computer cannot show 3D now, so you see the map from above. Furnishing needs 3D",
    try3d: "Try 3D again",
    resting: "The picture rests to save power. Move the mouse or press any key to go on",
    drive: "Drive this",
    getOut: "Get out",
    dragToTurn: "Drag to turn it", you: "You", open: "Open", arrival: "People come in here",
    thing: "Tools for the chosen thing", move: "Move", turn: "Turn", remove: "Delete",
    drag: "Press the thing and drag it to its new place",
    freeDesks: "Free desks", takeDesk: "Take this desk", taking: "Taking…", oneDesk: "Everybody can have one desk in an office",
  },
} as const;
export type WorldLabels = (typeof WORLD_LABELS)["th" | "en"];
export const useWorldLabels = (): WorldLabels => WORLD_LABELS[useShownSettings().language];
/** The same for the drawing loop, which is no React. */
export const worldLabels = (): WorldLabels => WORLD_LABELS[personSettings.shown().language];
