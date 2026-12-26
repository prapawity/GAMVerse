import AppKit
import WebKit

@MainActor
final class OfficeBrowser: NSObject, WKNavigationDelegate, WKUIDelegate {
    let downloads = DownloadDestination()
    let origin: OfficeOrigin
    let view: WKWebView
    var didOpen: (() -> Void)?
    var couldNotOpen: (() -> Void)?
    private var loaded = false

    init(origin: OfficeOrigin, dataStore: WKWebsiteDataStore? = nil) {
        self.origin = origin
        let configuration = WKWebViewConfiguration()
        configuration.websiteDataStore = dataStore ?? .default()
        configuration.mediaTypesRequiringUserActionForPlayback = []
        configuration.preferences.isElementFullscreenEnabled = true
        view = WKWebView(frame: .zero, configuration: configuration)
        super.init()
        view.navigationDelegate = self
        view.uiDelegate = self
        view.underPageBackgroundColor = NSColor(srgbRed: 0.06, green: 0.11, blue: 0.20, alpha: 1)
    }

    func open() {
        let start = (view.url.flatMap { origin.contains($0) ? $0 : nil }) ?? origin.home
        loaded = false
        view.load(URLRequest(url: start, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 15))
    }

    func webView(_ webView: WKWebView, decidePolicyFor response: WKNavigationResponse,
                 decisionHandler: @escaping (WKNavigationResponsePolicy) -> Void) {
        if response.isForMainFrame, let http = response.response as? HTTPURLResponse,
           !(200..<300).contains(http.statusCode) {
            decisionHandler(.cancel)
            if !loaded { couldNotOpen?() }
            return
        }
        decisionHandler(.allow)
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        loaded = true
        didOpen?()
    }

    private func failed(_ error: Error) {
        let e = error as NSError
        if !loaded && !(e.domain == NSURLErrorDomain && e.code == NSURLErrorCancelled) { couldNotOpen?() }
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        failed(error)
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        failed(error)
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { couldNotOpen?() }

    func webView(_ webView: WKWebView, didReceive challenge: URLAuthenticationChallenge,
                 completionHandler: @escaping (URLSession.AuthChallengeDisposition, URLCredential?) -> Void) {
        let space = challenge.protectionSpace
        guard origin.usesLocalCA, space.authenticationMethod == NSURLAuthenticationMethodServerTrust,
              let trust = space.serverTrust, space.host.lowercased() == origin.host, space.port == origin.port else {
            completionHandler(.performDefaultHandling, nil)
            return
        }
        guard origin.accepts(trust, from: space.host, port: space.port) else {
            completionHandler(.cancelAuthenticationChallenge, nil)
            if !loaded { couldNotOpen?() }
            return
        }
        completionHandler(.useCredential, URLCredential(trust: trust))
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url else { decisionHandler(.cancel); return }
        if action.shouldPerformDownload, action.sourceFrame.isMainFrame,
           let source = action.sourceFrame.request.url, origin.contains(source),
           (origin.contains(url) || url.scheme == "blob") {
            decisionHandler(.download)
        } else if action.targetFrame?.isMainFrame == false {
            // Embedded content stays inside WebKit and its own origin.
            decisionHandler(.allow)
        } else if action.targetFrame == nil {
            decisionHandler(officePopup(action) ? .allow : .cancel)
        } else if origin.contains(url) {
            decisionHandler(.allow)
        } else {
            decisionHandler(.cancel)
            if action.sourceFrame.isMainFrame, action.navigationType == .linkActivated,
               ["https", "http"].contains(url.scheme?.lowercased() ?? "") {
                NSWorkspace.shared.open(url)
            }
        }
    }

    private func officePopup(_ action: WKNavigationAction) -> Bool {
        guard action.sourceFrame.isMainFrame, let source = action.sourceFrame.request.url,
              let url = action.request.url else { return false }
        return origin.canOpenLink(url, from: source)
    }

    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                 for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        guard officePopup(action), let url = action.request.url else { return nil }
        if origin.contains(url) { webView.load(action.request) }
        else { NSWorkspace.shared.open(url) }
        return nil
    }

    func webView(_ webView: WKWebView, requestMediaCapturePermissionFor capture: WKSecurityOrigin,
                 initiatedByFrame frame: WKFrameInfo, type: WKMediaCaptureType,
                 decisionHandler: @escaping (WKPermissionDecision) -> Void) {
        let sameOrigin = capture.protocol == "https" && capture.host.lowercased() == origin.host &&
            (capture.port == 0 ? 443 : capture.port) == origin.port
        decisionHandler(frame.isMainFrame && sameOrigin ? .prompt : .deny)
    }

    func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping ([URL]?) -> Void) {
        guard frame.isMainFrame, let window = webView.window else { completionHandler(nil); return }
        let panel = NSOpenPanel()
        panel.allowsMultipleSelection = parameters.allowsMultipleSelection
        panel.beginSheetModal(for: window) { response in
            completionHandler(response == .OK ? panel.urls : nil)
        }
    }

    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) {
        download.delegate = downloads
    }
}
