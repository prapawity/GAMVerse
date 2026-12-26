import AppKit
import WebKit

/// WebKit must write to a new file. Pick a filename only once the export has finished.
@MainActor
final class DownloadDestination: NSObject, WKDownloadDelegate {
    var words = Words(thai: false)
    private struct Export {
        let temporary: URL
        let name: String
    }
    private var pending: [ObjectIdentifier: Export] = [:]

    func download(_ download: WKDownload, decideDestinationUsing response: URLResponse,
                  suggestedFilename: String, completionHandler: @escaping (URL?) -> Void) {
        let file = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        pending[ObjectIdentifier(download)] = Export(temporary: file, name: (suggestedFilename as NSString).lastPathComponent)
        completionHandler(file)
    }

    func downloadDidFinish(_ download: WKDownload) {
        guard let item = pending.removeValue(forKey: ObjectIdentifier(download)) else { return }
        defer { try? FileManager.default.removeItem(at: item.temporary) }
        let panel = NSSavePanel()
        panel.nameFieldStringValue = item.name
        while panel.runModal() == .OK, let destination = panel.url {
            do {
                let manager = FileManager.default
                if manager.fileExists(atPath: destination.path) {
                    // NSSavePanel confirmed replacement. Keep the prior export until the new file is complete.
                    _ = try manager.replaceItemAt(destination, withItemAt: item.temporary)
                } else {
                    try manager.moveItem(at: item.temporary, to: destination)
                }
                return
            } catch {
                reportFailure(retry: true)
            }
        }
    }

    func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) {
        if let item = pending.removeValue(forKey: ObjectIdentifier(download)) {
            try? FileManager.default.removeItem(at: item.temporary)
        }
        if (error as NSError).code != NSURLErrorCancelled { reportFailure() }
    }

    private func reportFailure(retry: Bool = false) {
        let alert = NSAlert()
        alert.messageText = words("Couldn’t save the file", "บันทึกไฟล์ไม่ได้")
        alert.informativeText = retry
            ? words("Choose another location or cancel.", "เลือกที่บันทึกอื่นหรือยกเลิก")
            : words("Please try exporting it again.", "กรุณาลองส่งออกไฟล์อีกครั้ง")
        alert.runModal()
    }
}
