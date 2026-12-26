import { GESTURES, GESTURE_GROUPS, HAND_THINGS, THING_GROUPS, type GestureGroup, type ThingGroup } from "@gammyverse/shared";
export const GESTURE_NAMES = {
  hello: { th: "ทักทาย", en: "Greetings" }, answer: { th: "ตอบรับ", en: "Responses" },
  feeling: { th: "ความรู้สึก", en: "Feelings" }, doing: { th: "กิจกรรม", en: "Activities" },
} satisfies Record<GestureGroup, { th: string; en: string }>;
export const THING_NAMES = {
  drinks: { th: "เครื่องดื่ม", en: "Drinks" }, food: { th: "อาหาร", en: "Food" }, work: { th: "งาน", en: "Work" },
  tools: { th: "เครื่องมือ", en: "Tools" }, music: { th: "ดนตรี", en: "Music" }, party: { th: "งานเลี้ยง", en: "Party" }, signs: { th: "ป้าย", en: "Signs" },
} satisfies Record<ThingGroup, { th: string; en: string }>;
export const gestureChoices = (group: GestureGroup) => GESTURES.filter(one => one.group === group);
export const thingChoices = (group: ThingGroup) => HAND_THINGS.filter(one => one.group === group);
export { GESTURE_GROUPS, THING_GROUPS };
