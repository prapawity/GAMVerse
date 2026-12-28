use crate::words::Words;
use objc2::{rc::Retained, MainThreadMarker};
use objc2_app_kit::{NSAlert, NSModalResponseOK, NSSavePanel};
use objc2_foundation::{NSFileManager, NSString, NSURL, NSUUID};
use std::{cell::RefCell, collections::HashMap, path::Path};

#[derive(Default)]
pub struct Downloads(RefCell<HashMap<usize, Export>>);

struct Export {
    temporary: Retained<NSURL>,
    filename: Retained<NSString>,
}

impl Drop for Export {
    fn drop(&mut self) {
        let _ = NSFileManager::defaultManager().removeItemAtURL_error(&self.temporary);
    }
}

impl Downloads {
    pub fn begin(&self, id: usize, suggestion: &NSString) -> Option<Retained<NSURL>> {
        let temporary = NSFileManager::defaultManager()
            .temporaryDirectory()
            .URLByAppendingPathComponent(&NSUUID::UUID().UUIDString())?;
        let suggestion = suggestion.to_string();
        let name = Path::new(&suggestion)
            .file_name()
            .and_then(|s| s.to_str())
            .unwrap_or("Export");
        self.0.borrow_mut().insert(
            id,
            Export {
                temporary: temporary.clone(),
                filename: NSString::from_str(name),
            },
        );
        Some(temporary)
    }

    pub fn fail(&self, id: usize, cancelled: bool, mtm: MainThreadMarker, words: Words) {
        self.0.borrow_mut().remove(&id);
        if !cancelled {
            report(mtm, words, false);
        }
    }

    pub fn finish(&self, id: usize, mtm: MainThreadMarker, words: Words) {
        // Release the borrow before the modal event loop can deliver another download.
        let Some(export) = self.0.borrow_mut().remove(&id) else {
            return;
        };
        let panel = NSSavePanel::savePanel(mtm);
        panel.setNameFieldStringValue(&export.filename);
        let files = NSFileManager::defaultManager();
        while panel.runModal() == NSModalResponseOK {
            let Some(destination) = panel.URL() else {
                break;
            };
            let exists = destination
                .path()
                .is_some_and(|p| files.fileExistsAtPath(&p));
            let result = if exists {
                // AppKit has confirmed replacement. Keep the old file until the new one is complete.
                files.replaceItemAtURL_withItemAtURL_backupItemName_options_resultingItemURL_error(
                    &destination,
                    &export.temporary,
                    None,
                    objc2_foundation::NSFileManagerItemReplacementOptions::empty(),
                    None,
                )
            } else {
                files.moveItemAtURL_toURL_error(&export.temporary, &destination)
            };
            if result.is_ok() {
                break;
            }
            report(mtm, words, true);
        }
    }
}

fn report(mtm: MainThreadMarker, words: Words, retry: bool) {
    let alert = NSAlert::new(mtm);
    alert.setMessageText(&NSString::from_str(
        words.pick("Couldn’t save the file", "บันทึกไฟล์ไม่ได้"),
    ));
    alert.setInformativeText(&NSString::from_str(if retry {
        words.pick("Choose another location or cancel.", "เลือกที่บันทึกอื่นหรือยกเลิก")
    } else {
        words.pick("Please try exporting it again.", "กรุณาลองส่งออกไฟล์อีกครั้ง")
    }));
    alert.runModal();
}
