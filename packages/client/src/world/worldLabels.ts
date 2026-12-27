import { MAP2D_TOGGLE_KEY_CODE } from "./map2d/constants";
import { personSettings, useShownSettings } from "../settings/browserSettings";

/** The few words the map itself shows. The words of the screens around it stand in ui/words, which the map does not know. */
const VIEW_KEY = MAP2D_TOGGLE_KEY_CODE.slice(3);
export const WORLD_LABELS = {
  th: {
    offscreenDestination: "จุดหมายอยู่นอกมุมมองกล้อง",
    flatMap: `แผนที่ออฟฟิศ 2D กด ${VIEW_KEY} เพื่อสลับมุมมอง`,
    map: "แผนที่ออฟฟิศ เลือกตำแหน่งบนพื้นเพื่อเดิน",
    only2d: "มุมมอง 3D ไม่พร้อมใช้งาน ยังเดินและตกแต่งห้องในโหมด 2D ได้",
    openingEditor: "กำลังเปิดเครื่องมือแก้ไขแผนที่ 3D ใช้แผนที่ 2D ต่อได้",
    loading3d: "กำลังเปิดภาพ 3D ใช้แผนที่ 2D ต่อได้",
    failed3d: "โหลดมุมมอง 3D ไม่สำเร็จ",
    stay2d: "ใช้ 2D ต่อ", retry: "ลองอีกครั้ง",
    try3d: "เปิดโหมด 3D อีกครั้ง",
    resting: "หยุดแสดงผลชั่วคราวเพื่อประหยัดพลังงาน ขยับเมาส์หรือกดปุ่มใดก็ได้เพื่อดำเนินการต่อ",
    drive: "ขับรถคันนี้",
    getOut: "ลงจากรถ",
    dragToTurn: "ลากเพื่อหมุนดู", you: "คุณ", open: "เปิด", arrival: "จุดเริ่มต้น",
    thing: "เครื่องมือจัดการสิ่งของ", move: "ย้าย", turn: "หมุน", remove: "ลบ",
    drag: "ลากสิ่งของไปยังตำแหน่งใหม่",
    freeDesks: "โต๊ะว่าง", takeDesk: "ใช้โต๊ะนี้", taking: "กำลังจอง…", oneDesk: "จำกัด 1 โต๊ะต่อคนในแต่ละออฟฟิศ",
  },
  en: {
    offscreenDestination: "Destination outside the camera view",
    flatMap: `2D office map. Press ${VIEW_KEY} to switch views.`,
    map: "Office map. Select a destination to walk there.",
    only2d: "3D is unavailable. Use 2D to walk and furnish rooms.",
    openingEditor: "Opening the 3D map editor. You can keep using 2D.",
    loading3d: "Opening 3D. You can keep using the 2D map.",
    failed3d: "Could not load 3D.",
    stay2d: "Stay in 2D", retry: "Try again",
    try3d: "Try 3D again",
    resting: "Rendering paused to save power. Move the mouse or press any key to resume.",
    drive: "Drive",
    getOut: "Exit vehicle",
    dragToTurn: "Drag to turn it", you: "You", open: "Open", arrival: "Entrance",
    thing: "Selected item tools", move: "Move", turn: "Turn", remove: "Delete",
    drag: "Drag the item to a new position",
    freeDesks: "Free desks", takeDesk: "Take this desk", taking: "Taking…", oneDesk: "One desk per person per office",
  },
} as const;
export type WorldLabels = (typeof WORLD_LABELS)["th" | "en"];
export const useWorldLabels = (): WorldLabels => WORLD_LABELS[useShownSettings().language];
/** The same for the drawing loop, which is no React. */
export const worldLabels = (): WorldLabels => WORLD_LABELS[personSettings.shown().language];
