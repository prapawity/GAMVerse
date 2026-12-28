//! The connection screen stays outside WebKit. No web content can invoke its actions.
use crate::words::Words;
use objc2::{rc::Retained, MainThreadMarker, MainThreadOnly};
use objc2_app_kit::*;
use objc2_foundation::{ns_string, NSArray, NSLocale, NSSize, NSString, NSUserDefaults};

const ICON_PT: f64 = 82.;
const ACTION_WIDTH_PT: f64 = 294.;
const ACTION_HEIGHT_PT: f64 = 48.;
const HINT_WIDTH_PT: f64 = 392.;
const WIDTH_PT: f64 = 1280.;
const HEIGHT_PT: f64 = 820.;
const TITLE_BAR_ALLOWANCE_PT: f64 = 36.;

pub fn background() -> Retained<NSColor> {
    NSColor::colorWithSRGBRed_green_blue_alpha(0.06, 0.11, 0.20, 1.)
}

pub fn language() -> Words {
    let defaults = NSUserDefaults::standardUserDefaults();
    let key = ns_string!("macThai");
    let thai = if defaults.objectForKey(key).is_some() {
        defaults.boolForKey(key)
    } else {
        NSLocale::preferredLanguages()
            .firstObject()
            .is_some_and(|s| s.to_string().starts_with("th"))
    };
    Words { thai }
}

pub fn window_size(mtm: MainThreadMarker) -> NSSize {
    let visible = NSScreen::mainScreen(mtm)
        .map(|s| s.visibleFrame().size)
        .unwrap_or(NSSize::new(WIDTH_PT, 860.));
    NSSize::new(
        WIDTH_PT.min(visible.width),
        HEIGHT_PT.min(visible.height - TITLE_BAR_ALLOWANCE_PT),
    )
}

pub struct Connection {
    view: Retained<NSView>,
    title: Retained<NSTextField>,
    hint: Retained<NSTextField>,
    actions: Retained<NSStackView>,
    pub retry: Retained<NSButton>,
    pub browser: Retained<NSButton>,
    pub language: Retained<NSButton>,
}

fn stack(views: &[&NSView], gap: f64, mtm: MainThreadMarker) -> Retained<NSStackView> {
    let stack = NSStackView::stackViewWithViews(&NSArray::from_slice(views), mtm);
    stack.setOrientation(NSUserInterfaceLayoutOrientation::Vertical);
    stack.setAlignment(NSLayoutAttribute::CenterX);
    stack.setSpacing(gap);
    stack
}

fn button(primary: bool, mtm: MainThreadMarker) -> Retained<NSButton> {
    let blue = NSColor::colorWithSRGBRed_green_blue_alpha(0.76, 0.86, 1., 1.);
    let button = NSButton::new(mtm);
    button.setBordered(false);
    button.setWantsLayer(true);
    let layer = button.layer().unwrap();
    layer.setCornerRadius(11.);
    layer.setBorderWidth(2.);
    layer.setBorderColor(Some(&blue.CGColor()));
    if primary {
        layer.setBackgroundColor(Some(&blue.CGColor()));
        button.setContentTintColor(Some(&NSColor::blackColor()));
        button.setKeyEquivalent(ns_string!("\r"));
    } else {
        button.setContentTintColor(Some(&NSColor::whiteColor()));
    }
    button.setControlSize(NSControlSize::Large);
    button.setFont(Some(&NSFont::boldSystemFontOfSize(17.)));
    button
        .widthAnchor()
        .constraintEqualToConstant(ACTION_WIDTH_PT)
        .setActive(true);
    button
        .heightAnchor()
        .constraintGreaterThanOrEqualToConstant(ACTION_HEIGHT_PT)
        .setActive(true);
    button
}

impl Connection {
    pub fn new(window: &NSWindow) -> Self {
        let mtm = window.mtm();
        window.setFrameAutosaveName(ns_string!("GAMVerse"));
        window.setCollectionBehavior(NSWindowCollectionBehavior::FullScreenPrimary);
        window.setBackgroundColor(Some(&background()));
        let content = window.contentView().unwrap();
        let view = NSView::initWithFrame(NSView::alloc(mtm), content.bounds());
        view.setAutoresizingMask(
            NSAutoresizingMaskOptions::ViewWidthSizable
                | NSAutoresizingMaskOptions::ViewHeightSizable,
        );
        view.setWantsLayer(true);
        view.layer()
            .unwrap()
            .setBackgroundColor(Some(&background().CGColor()));
        view.setAppearance(
            NSAppearance::appearanceNamed(ns_string!("NSAppearanceNameDarkAqua")).as_deref(),
        );
        let icon = NSImageView::new(mtm);
        icon.setImage(
            NSApplication::sharedApplication(mtm)
                .applicationIconImage()
                .as_deref(),
        );
        icon.setImageScaling(NSImageScaling::ScaleProportionallyUpOrDown);
        icon.widthAnchor()
            .constraintEqualToConstant(ICON_PT)
            .setActive(true);
        icon.heightAnchor()
            .constraintEqualToConstant(ICON_PT)
            .setActive(true);
        let title = NSTextField::labelWithString(ns_string!(""), mtm);
        title.setFont(Some(&NSFont::boldSystemFontOfSize(24.)));
        title.setTextColor(Some(&NSColor::whiteColor()));
        let hint = NSTextField::wrappingLabelWithString(ns_string!(""), mtm);
        hint.setFont(Some(&NSFont::systemFontOfSize(18.)));
        hint.setTextColor(Some(&NSColor::whiteColor()));
        hint.setAlignment(NSTextAlignment::Center);
        hint.widthAnchor()
            .constraintEqualToConstant(HINT_WIDTH_PT)
            .setActive(true);
        let retry = button(true, mtm);
        let browser = button(false, mtm);
        let language = button(false, mtm);
        let actions = stack(&[&retry, &browser, &language], 10., mtm);
        actions
            .widthAnchor()
            .constraintEqualToConstant(ACTION_WIDTH_PT)
            .setActive(true);
        let column = stack(&[&icon, &title, &hint, &actions], 16., mtm);
        column.setTranslatesAutoresizingMaskIntoConstraints(false);
        view.addSubview(&column);
        column
            .centerXAnchor()
            .constraintEqualToAnchor(&view.centerXAnchor())
            .setActive(true);
        column
            .centerYAnchor()
            .constraintEqualToAnchor(&view.centerYAnchor())
            .setActive(true);
        content.addSubview(&view);
        Self {
            view,
            title,
            hint,
            actions,
            retry,
            browser,
            language,
        }
    }

    pub fn show(&self, words: Words, failed: bool) {
        self.view.setHidden(false);
        self.title
            .setStringValue(&NSString::from_str(words.title(failed)));
        self.hint.setStringValue(&NSString::from_str(words.pick(
            "Check your network and make sure the office server is running.",
            "ตรวจการเชื่อมต่อและดูว่าเซิร์ฟเวอร์ออฟฟิศเปิดอยู่",
        )));
        self.retry.setTitle(&NSString::from_str(words.retry()));
        self.browser.setTitle(&NSString::from_str(words.browser()));
        self.language
            .setTitle(&NSString::from_str(words.pick("ภาษาไทย", "English")));
        self.actions.setHidden(!failed);
        self.hint.setHidden(!failed);
        if failed {
            if let Some(window) = self.view.window() {
                window.makeFirstResponder(Some(&self.retry));
            }
        }
    }

    pub fn hide(&self) {
        self.view.setHidden(true);
    }
    pub fn hidden(&self) -> bool {
        self.view.isHidden()
    }
}

pub fn confirm(mtm: MainThreadMarker, words: Words, warning: &str) -> bool {
    let alert = NSAlert::new(mtm);
    alert.setMessageText(&NSString::from_str(
        words.pick("Leave this page?", "ออกจากหน้านี้หรือไม่"),
    ));
    alert.setInformativeText(&NSString::from_str(warning));
    alert.addButtonWithTitle(&NSString::from_str(words.pick("Stay", "อยู่ต่อ")));
    alert.addButtonWithTitle(&NSString::from_str(words.pick("Continue", "ดำเนินการต่อ")));
    alert.runModal() == NSAlertSecondButtonReturn
}
