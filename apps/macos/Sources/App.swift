import AppKit
import WebKit

@main @MainActor
final class App: NSObject, NSApplicationDelegate, NSWindowDelegate {
    private var words = Words(thai: UserDefaults.standard.object(forKey: "macThai") as? Bool ??
        (Locale.preferredLanguages.first?.hasPrefix("th") == true))
    private let status = ConnectionView()
    private var office: OfficeBrowser!
    private var window: NSWindow!
    private var checking = false

    static func main() {
        let app = NSApplication.shared
        let delegate = App()
        app.setActivationPolicy(.regular)
        app.delegate = delegate
        withExtendedLifetime(delegate) { app.run() }
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        guard let origin = OfficeOrigin(bundle: .main) else {
            let alert = NSAlert()
            alert.messageText = words("Invalid office configuration", "การตั้งค่าออฟฟิศไม่ถูกต้อง")
            alert.runModal()
            NSApp.terminate(nil)
            return
        }
        start(origin)
    }

    private func start(_ origin: OfficeOrigin) {
        office = OfficeBrowser(origin: origin)
        let screen = NSScreen.main?.visibleFrame.size ?? NSSize(width: 1280, height: 860)
        let rect = NSRect(x: 0, y: 0, width: min(1280, screen.width), height: min(820, screen.height - 36))
        window = NSWindow(contentRect: rect, styleMask: [.titled, .closable, .miniaturizable, .resizable],
                          backing: .buffered, defer: false)
        window.title = "GAMVerse"
        window.isReleasedWhenClosed = false
        window.contentMinSize = NSSize(width: 460, height: 480)
        window.delegate = self
        window.center()
        window.setFrameAutosaveName("GAMVerse")
        window.collectionBehavior = .fullScreenPrimary
        let content = window.contentView!
        for child in [office.view as NSView, status] {
            child.frame = content.bounds
            child.autoresizingMask = [.width, .height]
            content.addSubview(child)
        }
        for (button, selector) in [(status.retry, #selector(connect)), (status.browser, #selector(openBrowser)),
                                    (status.language, #selector(switchLanguage))] {
            button.target = self
            button.action = selector
        }
        office.didOpen = { [weak self] in
            guard let self else { return }
            self.status.isHidden = true
            self.window.makeFirstResponder(self.office.view)
        }
        office.couldNotOpen = { [weak self] in
            guard let self else { return }
            self.status.show(self.words, failed: true)
        }
        installMenu()
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
        connect()
    }

    @objc func connect() {
        status.show(words, failed: false)
        office.open()
    }

    @objc func switchLanguage() {
        words.thai.toggle()
        UserDefaults.standard.set(words.thai, forKey: "macThai")
        installMenu()
        status.show(words, failed: true)
    }

    @objc func openBrowser() { NSWorkspace.shared.open(office.origin.home) }

    private func confirmIfNeeded(_ finish: @escaping (Bool) -> Void) {
        guard !checking else { finish(false); return }
        guard let web = office?.view, status.isHidden else { finish(true); return }
        checking = true
        let capture = web.microphoneCaptureState != .none || web.cameraCaptureState != .none
        let hasDraft = "Array.from(document.querySelectorAll('textarea')).some(field => field.value.trim().length > 0)"
        let inOffice = web.url?.path.hasPrefix("/office/") == true
        web.evaluateJavaScript(hasDraft, in: nil, in: .defaultClient) { [self] result in
            defer { checking = false }
            let draft = (try? result.get() as? Bool) == true
            guard capture || draft || inOffice else { finish(true); return }
            let alert = NSAlert()
            alert.messageText = words("Leave this page?", "ออกจากหน้านี้หรือไม่")
            if inOffice {
                alert.informativeText = words("You will leave the office. Stop any recording before leaving.",
                                               "คุณจะออกจากออฟฟิศ หากกำลังบันทึกการประชุมอยู่ ให้หยุดบันทึกก่อน")
            } else if capture {
                alert.informativeText = words("Your camera or microphone will stop.", "กล้องหรือไมค์จะหยุดทำงาน")
            }
            if draft {
                alert.informativeText += words(" Unsent text may be lost.", " ข้อความที่ยังไม่ส่งอาจหาย")
            }
            alert.addButton(withTitle: words("Stay", "อยู่ต่อ"))
            alert.addButton(withTitle: words("Continue", "ดำเนินการต่อ"))
            finish(alert.runModal() == .alertSecondButtonReturn)
        }
    }

    @objc func reload() { confirmIfNeeded { [weak self] allowed in if allowed { self?.connect() } } }

    func windowShouldClose(_ sender: NSWindow) -> Bool {
        NSApp.terminate(nil)
        return false
    }

    func applicationShouldTerminate(_ sender: NSApplication) -> NSApplication.TerminateReply {
        if checking { return .terminateCancel }
        if office == nil || !status.isHidden { return .terminateNow }
        confirmIfNeeded { sender.reply(toApplicationShouldTerminate: $0) }
        return .terminateLater
    }

    private func installMenu() {
        office.downloads.words = words
        let bar = NSMenu()
        func menu(_ title: String) -> NSMenu {
            let item = NSMenuItem()
            bar.addItem(item)
            let menu = NSMenu(title: title)
            item.submenu = menu
            return menu
        }
        let app = menu("GAMVerse")
        app.addItem(withTitle: words("About GAMVerse", "เกี่ยวกับ GAMVerse"), action: #selector(NSApplication.orderFrontStandardAboutPanel(_:)), keyEquivalent: "")
        app.addItem(.separator())
        app.addItem(withTitle: words("Hide GAMVerse", "ซ่อน GAMVerse"), action: #selector(NSApplication.hide(_:)), keyEquivalent: "h")
        app.addItem(withTitle: words("Quit GAMVerse", "ออกจาก GAMVerse"), action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        let edit = menu(words("Edit", "แก้ไข"))
        for (name, action, key) in [(words("Undo","เลิกทำ"), "undo:", "z"), (words("Redo","ทำซ้ำ"),"redo:","Z"),
                                    (words("Cut","ตัด"),"cut:","x"), (words("Copy","คัดลอก"),"copy:","c"),
                                    (words("Paste","วาง"),"paste:","v"), (words("Select All","เลือกทั้งหมด"),"selectAll:","a")] {
            edit.addItem(withTitle: name, action: Selector(action), keyEquivalent: key)
        }
        let view = menu(words("View", "มุมมอง"))
        view.addItem(withTitle: words("Reload GAMVerse", "โหลด GAMVerse ใหม่"), action: #selector(reload), keyEquivalent: "r").target = self
        view.addItem(withTitle: words("Open in browser", "เปิดในเบราว์เซอร์"), action: #selector(openBrowser), keyEquivalent: "").target = self
        view.addItem(withTitle: words("Full Screen","เต็มหน้าจอ"), action: #selector(NSWindow.toggleFullScreen(_:)), keyEquivalent: "f").keyEquivalentModifierMask = [.control, .command]
        let windows = menu(words("Window", "หน้าต่าง"))
        windows.addItem(withTitle: words("Minimize", "ย่อหน้าต่าง"), action: #selector(NSWindow.performMiniaturize(_:)), keyEquivalent: "m")
        windows.addItem(withTitle: words("Close", "ปิด"), action: #selector(NSWindow.performClose(_:)), keyEquivalent: "w")
        NSApp.windowsMenu = windows
        NSApp.mainMenu = bar
    }
}
