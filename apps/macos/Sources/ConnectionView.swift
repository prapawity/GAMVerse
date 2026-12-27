import AppKit

/// Shown only during initial navigation or a failed page load. Reconnecting inside the office belongs to the web app.
@MainActor
final class ConnectionView: NSView {
    private let actionWidth: CGFloat = 294
    private let title = NSTextField(labelWithString: "")
    private let hint = NSTextField(wrappingLabelWithString: "")
    private let actions = NSStackView()
    let retry = NSButton()
    let browser = NSButton()
    let language = NSButton()

    init() {
        super.init(frame: .zero)
        wantsLayer = true
        layer?.backgroundColor = NSColor(srgbRed: 0.06, green: 0.11, blue: 0.20, alpha: 1).cgColor
        appearance = NSAppearance(named: .darkAqua)
        let icon = NSImageView()
        icon.image = NSApp.applicationIconImage
        icon.imageScaling = .scaleProportionallyUpOrDown
        icon.widthAnchor.constraint(equalToConstant: 82).isActive = true
        icon.heightAnchor.constraint(equalToConstant: 82).isActive = true
        title.font = .boldSystemFont(ofSize: 24)
        title.textColor = .white
        hint.alignment = .center
        hint.font = .systemFont(ofSize: 18)
        hint.textColor = .white
        for button in [retry, browser, language] {
            let blue = NSColor(srgbRed: 0.76, green: 0.86, blue: 1, alpha: 1)
            button.isBordered = false
            button.wantsLayer = true
            button.layer?.cornerRadius = 11
            button.layer?.borderWidth = 2
            button.layer?.borderColor = blue.cgColor
            button.layer?.backgroundColor = (button === retry ? blue : NSColor.clear).cgColor
            button.contentTintColor = button === retry ? .black : .white
            button.widthAnchor.constraint(equalToConstant: actionWidth).isActive = true
            button.controlSize = .large
            button.font = .boldSystemFont(ofSize: 17)
            button.heightAnchor.constraint(greaterThanOrEqualToConstant: 48).isActive = true
            actions.addArrangedSubview(button)
        }
        retry.keyEquivalent = "\r"
        actions.orientation = .vertical
        actions.alignment = .centerX
        actions.spacing = 10
        let stack = NSStackView(views: [icon, title, hint, actions])
        stack.orientation = .vertical
        stack.alignment = .centerX
        stack.spacing = 16
        stack.translatesAutoresizingMaskIntoConstraints = false
        addSubview(stack)
        NSLayoutConstraint.activate([
            stack.centerXAnchor.constraint(equalTo: centerXAnchor),
            stack.centerYAnchor.constraint(equalTo: centerYAnchor),
            hint.widthAnchor.constraint(equalToConstant: 392),
            actions.widthAnchor.constraint(equalToConstant: actionWidth)
        ])
    }

    required init?(coder: NSCoder) { nil }

    func show(_ words: Words, failed: Bool) {
        isHidden = false
        title.stringValue = failed ? words("Can’t connect to GAMVerse", "เชื่อมต่อ GAMVerse ไม่ได้")
            : words("Opening GAMVerse…", "กำลังเปิด GAMVerse…")
        hint.stringValue = words("Check your network and make sure the office server is running.",
                                 "ตรวจการเชื่อมต่อและดูว่าเซิร์ฟเวอร์ออฟฟิศเปิดอยู่")
        retry.title = words("Try again", "ลองอีกครั้ง")
        browser.title = words("Open in browser", "เปิดในเบราว์เซอร์")
        language.title = words("ภาษาไทย", "English")
        actions.isHidden = !failed
        hint.isHidden = !failed
        if failed { window?.makeFirstResponder(retry) }
    }
}
