import type { Words } from "../words";

/** Chat. */
export const CHAT = {
  "chat.all": { th: "การสนทนาทั้งหมด", en: "All conversations" },
  "chat.nearMe": { th: "ผู้ใช้ใกล้เคียง", en: "Nearby users" },
  "chat.wholeOffice": { th: "แชตส่วนกลาง", en: "Office chat" },
  "chat.writeToSomeone": { th: "ข้อความส่วนตัว", en: "Direct message" },
  "chat.message": { th: "ข้อความ", en: "Message" },
  "chat.none": { th: "ยังไม่มีข้อความ", en: "No messages yet" },
  "chat.earlier": { th: "ข้อความก่อนหน้า", en: "Earlier messages" },
  "chat.newest": { th: "ข้อความล่าสุด", en: "Latest messages" },
  "chat.newCame": { th: "มีข้อความใหม่", en: "New message" },
  "chat.new": { th: "ข้อความใหม่", en: "New" },
  "chat.attach": { th: "แนบไฟล์", en: "Attach file" },
  "chat.send": { th: "ส่ง", en: "Send" },
  "chat.sent": { th: "ส่งแล้ว", en: "Sent" },
  "chat.notSent": { th: "ยังไม่ได้ส่ง", en: "Not sent" },
  "chat.noAnswer": { th: "ยังยืนยันการส่งไม่ได้ โปรดตรวจสอบข้อความก่อนส่งซ้ำ", en: "Delivery unconfirmed. Check the conversation before sending again." },
  "chat.open": { th: "เปิด", en: "Open" },
} as const satisfies Record<string, Words>;
