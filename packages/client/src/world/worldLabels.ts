import { MAP2D_TOGGLE_KEY_CODE } from "./map2d/constants";
import { personSettings, useShownSettings } from "../settings/browserSettings";

/** The few words the map itself shows. The words of the screens around it stand in ui/words, which the map does not know. */
const VIEW_KEY = MAP2D_TOGGLE_KEY_CODE.slice(3);
export const WORLD_LABELS = {
  th: {
    flatMap: `แผนที่ออฟฟิศ 2D กด ${VIEW_KEY} เพื่อสลับมุมมอง`,
    map: "แผนที่ออฟฟิศ กดที่พื้นเพื่อเดินไป",
    only2d: "ยังเปิด 3D ไม่ได้ เดินและแต่งห้องใน 2D ได้",
    openingEditor: "กำลังเปิดเครื่องมือแก้แผนที่ 3D ใช้แผนที่ 2D ต่อได้",
    loading3d: "กำลังเปิดภาพ 3D ใช้แผนที่ 2D ต่อได้",
    failed3d: "ยังเปิดภาพ 3D ไม่ได้",
    stay2d: "ใช้ 2D ต่อ", retry: "ลองอีกครั้ง",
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
    flatMap: `2D office map. Press ${VIEW_KEY} to switch views.`,
    map: "Map of the office. Press the ground to walk there",
    only2d: "3D is unavailable. Use 2D to walk and furnish rooms.",
    openingEditor: "Opening the 3D map editor. You can keep using 2D.",
    loading3d: "Opening 3D. You can keep using the 2D map.",
    failed3d: "Could not load 3D.",
    stay2d: "Stay in 2D", retry: "Try again",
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
