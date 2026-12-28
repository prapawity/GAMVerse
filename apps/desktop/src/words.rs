#[derive(Clone, Copy)]
pub struct Words {
    pub thai: bool,
}

impl Words {
    pub fn pick(self, english: &'static str, thai: &'static str) -> &'static str {
        if self.thai {
            thai
        } else {
            english
        }
    }

    pub fn title(self, failed: bool) -> &'static str {
        if failed {
            self.pick("Can’t connect to GAMVerse", "เชื่อมต่อ GAMVerse ไม่ได้")
        } else {
            self.pick("Opening GAMVerse…", "กำลังเปิด GAMVerse…")
        }
    }

    pub fn browser(self) -> &'static str {
        self.pick("Open in browser", "เปิดในเบราว์เซอร์")
    }

    pub fn retry(self) -> &'static str {
        self.pick("Try again", "ลองอีกครั้ง")
    }

    pub fn warning(self, in_office: bool, capture: bool, draft: bool) -> Option<String> {
        let message = if in_office {
            self.pick(
                "You will leave the office. Stop any recording before leaving.",
                "คุณจะออกจากออฟฟิศ หากกำลังบันทึกการประชุมอยู่ ให้หยุดบันทึกก่อน",
            )
        } else if capture {
            self.pick(
                "Your camera or microphone will stop.",
                "กล้องหรือไมค์จะหยุดทำงาน",
            )
        } else if draft {
            ""
        } else {
            return None;
        };
        if draft {
            let text = self.pick("Unsent text may be lost.", "ข้อความที่ยังไม่ส่งอาจหาย");
            Some(format!("{message} {text}").trim_start().into())
        } else {
            Some(message.into())
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn bilingual_connection_text() {
        let th = Words { thai: true };
        assert_eq!(th.retry(), "ลองอีกครั้ง");
        assert_eq!(th.title(false), "กำลังเปิด GAMVerse…");
        assert_eq!(
            Words { thai: false }.title(true),
            "Can’t connect to GAMVerse"
        );
    }

    #[test]
    fn confirm_once_for_office_capture_or_draft() {
        let en = Words { thai: false };
        assert_eq!(en.warning(false, false, false), None);
        assert_eq!(
            en.warning(false, true, false).unwrap(),
            "Your camera or microphone will stop."
        );
        assert_eq!(
            en.warning(false, false, true).unwrap(),
            "Unsent text may be lost."
        );
        assert!(en
            .warning(true, false, false)
            .unwrap()
            .contains("recording"));
        let combined = Words { thai: true }.warning(true, true, true).unwrap();
        assert!(combined.starts_with("คุณจะออกจากออฟฟิศ"));
        assert!(combined.ends_with("ข้อความที่ยังไม่ส่งอาจหาย"));
    }
}
