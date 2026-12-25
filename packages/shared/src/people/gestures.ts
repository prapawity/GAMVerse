import { poseClip, type PoseClipId } from "./personPoses.js";
import type { HandThingId, ThingName } from "./things/index.js";

export const GESTURE_GROUPS = ["hello", "answer", "feeling", "doing"] as const;
export type GestureGroup = (typeof GESTURE_GROUPS)[number];
/** Something people show on request. */
export type Gesture = {
  id: PoseClipId; name: ThingName; group: GestureGroup; clip: PoseClipId;
  /** How long it lasts; a "loop" goes on until the person walks away or chooses something else. */
  lasts: number | "loop";
  /** Taken into the hand when nothing that fits is there already. */
  thing?: HandThingId;
  /** The moment of the clip, 0..1, whose picture stands for it on a button: the person's own figure is the icon. */
  iconAt: number;
};

const gesture = <Id extends PoseClipId>(id: Id, en: string, th: string, group: GestureGroup, iconAt: number, thing?: HandThingId): Gesture & { id: Id } => {
  const clip = poseClip(id)!;
  return { id, name: { en, th }, group, clip: id, lasts: clip.loop ? "loop" : clip.lengthS, iconAt, ...(thing && { thing }) };
};

/** In the order of the menu. Ids are sent and saved: never rename one. */
export const GESTURES = [
  gesture("wave", "Wave", "โบกมือ", "hello", 0.4), gesture("wai", "Wai", "ไหว้", "hello", 0.5), gesture("clap", "Clap", "ปรบมือ", "hello", 0.1), gesture("cheer", "Cheer", "เย้", "hello", 0.25), gesture("dance", "Dance", "เต้น", "hello", 0.12),
  gesture("thumbs-up", "Thumbs up", "เยี่ยมมาก", "answer", 0.5), gesture("nod", "Yes", "พยักหน้า", "answer", 0.25), gesture("shake-head", "No", "ส่ายหน้า", "answer", 0.12), gesture("point", "Point", "ชี้", "answer", 0.6), gesture("listen", "Listen", "ตั้งใจฟัง", "answer", 0.5), gesture("present", "Present", "นำเสนอ", "answer", 0.1),
  gesture("think", "Think", "กำลังคิด", "feeling", 0.2), gesture("laugh", "Laugh", "หัวเราะ", "feeling", 0.1), gesture("surprised", "Surprised", "ตกใจ", "feeling", 0.5), gesture("sad", "Sad", "เศร้า", "feeling", 0.5), gesture("stretch", "Stretch", "ยืดเส้น", "feeling", 0.4), gesture("yawn", "Yawn", "หาว", "feeling", 0.7),
  gesture("drink", "Drink", "ดื่ม", "doing", 0.5, "coffee"), gesture("eat", "Eat", "กิน", "doing", 0.3, "apple"), gesture("read", "Read", "อ่านหนังสือ", "doing", 0.2, "book"), gesture("phone-call", "Phone call", "คุยโทรศัพท์", "doing", 0.1, "phone"), gesture("write-board", "Write on a board", "เขียนกระดาน", "doing", 0.2, "pen"),
  gesture("photograph", "Take a photo", "ถ่ายรูป", "doing", 0.58, "camera"), gesture("play-guitar", "Play guitar", "เล่นกีตาร์", "doing", 0.6, "guitar"), gesture("sing", "Sing", "ร้องเพลง", "doing", 0.12, "microphone"), gesture("sweep", "Sweep", "กวาดพื้น", "doing", 0.25, "broom"), gesture("water-plants", "Water plants", "รดน้ำต้นไม้", "doing", 0.5, "watering-can"),
] as const satisfies readonly Gesture[];
export type GestureId = (typeof GESTURES)[number]["id"];

const BY_ID: ReadonlyMap<string, Gesture> = new Map(GESTURES.map((one) => [one.id, one]));
export const isGestureId = (value: unknown): value is GestureId => typeof value === "string" && BY_ID.has(value);
export const gestureOf = (id: string): Gesture | undefined => BY_ID.get(id);
