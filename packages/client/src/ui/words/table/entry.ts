import type { Words } from "../words";

/** The way in. */
export const ENTRY = {
  "entry.lettersAndLanguage": { th: "ตัวหนังสือและภาษา", en: "Letters and language" },
  "entry.signIn": { th: "เข้าสู่ระบบ", en: "Sign in" },
  "entry.google": { th: "เข้าด้วยบัญชี Google", en: "Use Google" },
  "entry.forgot": { th: "ลืมรหัสผ่าน", en: "Forgot password" },
  "entry.newHere": { th: "ฉันเพิ่งมาครั้งแรก", en: "I am new here" },
  "entry.showPassword": { th: "ดูรหัส", en: "Show it" },
  "entry.goOn": { th: "ต่อไป", en: "Go on" },
  "entry.stepBack": { th: "ขั้นก่อน", en: "Back" },
  "entry.newOffice": { th: "สร้างออฟฟิศใหม่", en: "Make a new office" },
  "entry.haveLink": { th: "ฉันมีลิงก์เชิญ", en: "I have a link" },
  "entry.otherDevice": { th: "เลือกไมค์หรือกล้องอื่น", en: "Other mic or camera" },
} as const satisfies Record<string, Words>;
