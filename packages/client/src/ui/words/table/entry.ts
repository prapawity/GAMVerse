import type { Words } from "../words";

/** The way in. */
export const ENTRY = {
  "entry.lettersAndLanguage": { th: "ตัวอักษรและภาษา", en: "Display and language" },
  "entry.signIn": { th: "เข้าสู่ระบบ", en: "Sign in" },
  "entry.google": { th: "เข้าสู่ระบบด้วย Google", en: "Sign in with Google" },
  "entry.forgot": { th: "ลืมรหัสผ่าน", en: "Forgot password" },
  "entry.newHere": { th: "สร้างบัญชี", en: "Create account" },
  "entry.showPassword": { th: "แสดงรหัสผ่าน", en: "Show password" },
  "entry.goOn": { th: "ถัดไป", en: "Next" },
  "entry.stepBack": { th: "ย้อนกลับ", en: "Back" },
  "entry.newOffice": { th: "สร้างออฟฟิศใหม่", en: "Create office" },
  "entry.haveLink": { th: "ใช้ลิงก์เชิญ", en: "Use invitation link" },
  "entry.otherDevice": { th: "เลือกไมโครโฟนหรือกล้องอื่น", en: "Choose another microphone or camera" },
} as const satisfies Record<string, Words>;
