import type { Words } from "../words";

/** What is wrong with my microphone, and what to do. */
export const SOUND = {
  "sound.interrupted": { th: "อุปกรณ์ระงับไมโครโฟนชั่วคราว เช่น ขณะรับสาย ระบบจะเปิดอีกครั้งโดยอัตโนมัติ", en: "Your device temporarily muted the microphone. It will resume automatically." },
  "sound.silent": { th: "ไม่พบสัญญาณเสียง โปรดตรวจสอบสวิตช์ไมโครโฟนหรือเลือกอุปกรณ์อื่น", en: "No microphone input detected. Check the mute switch or select another device." },
  "sound.blocked": { th: "เบราว์เซอร์ปิดกั้นไมโครโฟน โปรดอนุญาตในการตั้งค่าเว็บไซต์แล้วเปิดไมโครโฟนอีกครั้ง", en: "Microphone access blocked. Allow access in site settings, then turn the microphone back on." },
  "sound.gone": { th: "ไมโครโฟนหยุดทำงาน โปรดตรวจสอบการเชื่อมต่อหรือเลือกอุปกรณ์อื่น", en: "Microphone disconnected. Check the cable or select another device." },
  "sound.found": { th: "พบไมโครโฟนใหม่ {name}", en: "New mic found: {name}" },
  "sound.foundOff": { th: "พบไมโครโฟน {name} ขณะปิดไมโครโฟน", en: "Mic found: {name}. Your mic is off." },
  "sound.back": { th: "เชื่อมต่อไมโครโฟนอีกครั้งแล้ว", en: "Microphone reconnected." },
  "sound.offInNewGroup": { th: "ไมโครโฟนปิดอยู่เมื่อเริ่มการสนทนาใหม่", en: "New conversation. Your microphone is muted." },
  "sound.turnOn": { th: "เปิดไมโครโฟน", en: "Turn on the mic" },
  "sound.turnOnWithThis": { th: "เปิดไมโครโฟนนี้", en: "Turn on this mic" },
  "sound.leaveOff": { th: "ปิดไมโครโฟนต่อไป", en: "Keep muted" },
  "sound.useThis": { th: "ใช้ไมโครโฟนนี้", en: "Use this mic" },
  "sound.keepOther": { th: "ใช้ไมโครโฟนเดิม", en: "Keep current microphone" },
  "sound.choose": { th: "เลือกไมโครโฟน", en: "Choose a mic" },
  "sound.unnamed": { th: "ไมโครโฟนอื่น", en: "another mic" },
} as const satisfies Record<string, Words>;
