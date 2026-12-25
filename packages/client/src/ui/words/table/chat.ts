import type { Words } from "../words";

/** Chat. */
export const CHAT = {
  "chat.all": { th: "ทุกแชต", en: "All chats" },
  "chat.nearMe": { th: "คนใกล้ฉัน", en: "People near me" },
  "chat.wholeOffice": { th: "ทั้งออฟฟิศ", en: "Whole office" },
  "chat.writeToSomeone": { th: "เขียนหาคนอื่น", en: "Write to someone" },
  "chat.message": { th: "ข้อความ", en: "Message" },
  "chat.none": { th: "ยังไม่มีข้อความ เขียนก่อนได้เลย", en: "No messages yet. Write the first one" },
  "chat.earlier": { th: "เก่ากว่า", en: "Earlier" },
  "chat.newest": { th: "ใหม่สุด", en: "Newest" },
  "chat.new": { th: "ข้อความใหม่", en: "New" },
  "chat.attach": { th: "แนบ", en: "Attach" },
  "chat.send": { th: "ส่ง", en: "Send" },
  "chat.sent": { th: "ส่งแล้ว", en: "Sent" },
  "chat.notSent": { th: "ยังไม่ได้ส่ง", en: "Not sent" },
  "chat.readBy": { th: "{name}อ่านแล้ว", en: "{name} has read it" },
  "chat.takeBack": { th: "เอาคืน", en: "Take it back" },
  "chat.open": { th: "เปิดดู", en: "Open" },
} as const satisfies Record<string, Words>;
