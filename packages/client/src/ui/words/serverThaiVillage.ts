/** Fallback messages for an older screen that receives an English server response without a recognized village code. */
const LIMIT = "หมู่บ้านนี้ใหญ่เกินขนาดที่แผนที่รองรับ";
const FULL = "จำนวนของเกินกว่าที่แผนที่รองรับ";
const MISSING = "ของชิ้นนี้ไม่ได้อยู่บนชั้นแล้ว";
const CHANGED = "ออฟฟิศเปลี่ยนไปหลังจากดูตัวอย่าง กรุณาดูตัวอย่างใหม่";
const DESK = "แผนที่ปลายทางไม่มีห้องสำหรับโต๊ะที่มีเจ้าของอยู่แล้ว";
const BOOKING = "แผนที่ปลายทางไม่มีห้องประชุมที่จองไว้";
export const VILLAGE_THAI: Readonly<Record<string, string>> = {
  "This work belongs to the other office layout.": "งานนี้เป็นของแผนที่อีกแบบหนึ่ง",
  "The saved work has an invalid layout kind.": "งานที่บันทึกไว้ระบุชนิดแผนที่ไม่ถูกต้อง",
  "Office layout type is invalid.": "ชนิดแผนที่ออฟฟิศไม่ถูกต้อง",
  "This office has reached its limit of 12 village entries in 24 hours. Try again later.": "ออฟฟิศนี้เข้าใช้หมู่บ้านครบ 12 ครั้งใน 24 ชั่วโมงแล้ว กรุณาลองใหม่ภายหลัง",
  "Check the office and preview again.": "ตรวจสอบออฟฟิศแล้วดูตัวอย่างอีกครั้ง",
  "Sign in to manage an office.": "เข้าสู่ระบบเพื่อจัดการออฟฟิศ",
  "Please wait a moment and try again.": "รอสักครู่แล้วลองอีกครั้ง",
  "The office could not be checked. Open it again.": "ตรวจสอบออฟฟิศไม่ได้ กรุณาเปิดอีกครั้ง",
  "Editing is disabled for now.": "ปิดการแก้ไขไว้ชั่วคราว",
  "This office is not using its village.": "ออฟฟิศนี้ไม่ได้ใช้แผนที่หมู่บ้านอยู่",
  "This object is no longer on the shelf.": MISSING,
  "There is no safe place for this object yet. It remains on the shelf.": "ยังไม่มีที่ว่างให้วาง ของยังอยู่บนชั้น",
  "The original furniture could not be read.": "อ่านรายการของในออฟฟิศเดิมไม่ได้",
  "This village would exceed the map limits.": LIMIT,
  "The generated village is not usable.": "แผนที่หมู่บ้านที่สร้างขึ้นยังใช้งานไม่ได้",
  "The village would exceed the map limits.": LIMIT,
  "The village terrain exceeds the map limits.": "ภูมิประเทศของหมู่บ้านซับซ้อนเกินกว่าที่แผนที่รองรับ",
  "This village could not be saved without losing part of the map.": "บันทึกแผนที่ได้ไม่ครบ จึงยังไม่ได้ย้าย",
  "The village entrance is not clear.": "มีของขวางทางเข้าหมู่บ้าน",
  "The saved map is not available.": "ยังเปิดแผนที่ที่เก็บไว้ไม่ได้",
  "This office already uses a village.": "ออฟฟิศนี้เป็นหมู่บ้านอยู่แล้ว",
  "An occupied desk has no matching room in the other office.": DESK,
  "A booked meeting room cannot be carried over.": BOOKING,
  "A booked meeting would no longer fit its room.": "ห้องปลายทางมีที่นั่งไม่พอสำหรับการประชุมที่จองไว้",
  "The office is changing. Reload and try again.": "กำลังเปลี่ยนแปลงออฟฟิศ โหลดใหม่แล้วลองอีกครั้ง",
  "The destination has too many objects.": FULL,
  "This shelf item is no longer available.": MISSING,
  "The office has too many objects.": FULL,
  "This object id is already used.": "มีของชิ้นอื่นใช้รหัสนี้อยู่แล้ว",
  "This object cannot be placed from the shelf.": "ยังวางของชิ้นนี้จากชั้นไม่ได้",
  "The office changed after this preview. Reload it before continuing.": CHANGED,
  "The room bookings changed after this preview.": "การจองห้องเปลี่ยนไป กรุณาดูตัวอย่างใหม่",
  "This office is no longer in the state shown by the preview.": CHANGED,
  "A booked room would be lost.": BOOKING,
  "Only the current office owner can move or restore this office.": "เฉพาะเจ้าของออฟฟิศปัจจุบันเท่านั้นที่ย้ายหรือคืนแผนที่ได้",
  "The destination contains duplicate desk rooms.": "แผนที่ปลายทางมีห้องทำงานที่ใช้รหัสซ้ำกัน",
  "An occupied desk would be lost.": DESK,
};
