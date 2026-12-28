use super::*;
use objc2::{runtime::Sel, sel};

// Only single-sender AppKit actions and our own registered selectors are constructed here.
pub(super) struct Command(Sel);
impl Command {
    pub(super) fn selector(&self) -> Sel {
        self.0
    }
}

impl Delegate {
    pub(super) fn menu(&self, words: Words) {
        let mtm = self.mtm();
        let app = NSApplication::sharedApplication(mtm);
        let bar = NSMenu::new(mtm);
        let submenu = |name| {
            let header = NSMenuItem::new(mtm);
            let menu = NSMenu::initWithTitle(NSMenu::alloc(mtm), &NSString::from_str(name));
            bar.addItem(&header);
            header.setSubmenu(Some(&menu));
            menu
        };
        let item = |menu: &NSMenu, name, action, key| {
            let entry = NSMenuItem::new(mtm);
            entry.setTitle(&NSString::from_str(name));
            entry.setKeyEquivalent(&NSString::from_str(key));
            self.bind_menu(&entry, Command(action));
            menu.addItem(&entry);
            entry
        };
        let main = submenu("GAMVerse");
        item(
            &main,
            words.pick("About GAMVerse", "เกี่ยวกับ GAMVerse"),
            sel!(orderFrontStandardAboutPanel:),
            "",
        );
        main.addItem(&NSMenuItem::separatorItem(mtm));
        item(
            &main,
            words.pick("Hide GAMVerse", "ซ่อน GAMVerse"),
            sel!(hide:),
            "h",
        );
        item(
            &main,
            words.pick("Quit GAMVerse", "ออกจาก GAMVerse"),
            sel!(terminate:),
            "q",
        );
        let edit = submenu(words.pick("Edit", "แก้ไข"));
        for (title, selector, key) in [
            (words.pick("Undo", "เลิกทำ"), sel!(undo:), "z"),
            (words.pick("Redo", "ทำซ้ำ"), sel!(redo:), "Z"),
            (words.pick("Cut", "ตัด"), sel!(cut:), "x"),
            (words.pick("Copy", "คัดลอก"), sel!(copy:), "c"),
            (words.pick("Paste", "วาง"), sel!(paste:), "v"),
            (words.pick("Select All", "เลือกทั้งหมด"), sel!(selectAll:), "a"),
        ] {
            item(&edit, title, selector, key);
        }
        let view = submenu(words.pick("View", "มุมมอง"));
        item(
            &view,
            words.pick("Reload GAMVerse", "โหลด GAMVerse ใหม่"),
            sel!(reloadOffice:),
            "r",
        );
        item(&view, words.browser(), sel!(openBrowser:), "");
        item(
            &view,
            words.pick("Full Screen", "เต็มหน้าจอ"),
            sel!(toggleFullScreen:),
            "f",
        )
        .setKeyEquivalentModifierMask(
            NSEventModifierFlags::Control | NSEventModifierFlags::Command,
        );
        let windows = submenu(words.pick("Window", "หน้าต่าง"));
        item(
            &windows,
            words.pick("Minimize", "ย่อหน้าต่าง"),
            sel!(performMiniaturize:),
            "m",
        );
        item(
            &windows,
            words.pick("Close", "ปิด"),
            sel!(performClose:),
            "w",
        );
        app.setWindowsMenu(Some(&windows));
        app.setMainMenu(Some(&bar));
    }
}
