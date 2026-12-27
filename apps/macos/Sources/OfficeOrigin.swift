import Foundation
import Security

/// A build is for one office service. A bundled public CA applies only to that origin.
struct OfficeOrigin {
    let home: URL
    let host: String
    let port: Int
    private let anchor: SecCertificate?

    init?(bundle: Bundle) {
        guard let address = bundle.object(forInfoDictionaryKey: "GAMVerseServer") as? String else { return nil }
        if let url = bundle.url(forResource: "ServerRoot", withExtension: "cer") {
            guard let certificate = try? Data(contentsOf: url) else { return nil }
            self.init(address, certificate: certificate)
        } else {
            self.init(address)
        }
    }

    init?(_ address: String, certificate: Data? = nil) {
        guard let url = URL(string: address),
              let host = url.host, !host.isEmpty, !host.contains("%"),
              url.scheme?.lowercased() == "https",
              url.user == nil, url.password == nil,
              url.query == nil, url.fragment == nil,
              url.path.isEmpty || url.path == "/",
              (1...65535).contains(url.port ?? 443)
        else { return nil }
        if let certificate {
            guard let root = SecCertificateCreateWithData(nil, certificate as CFData) else { return nil }
            anchor = root
        } else {
            anchor = nil
        }
        self.home = url
        self.host = host.lowercased()
        self.port = url.port ?? 443
    }

    func contains(_ url: URL) -> Bool {
        url.scheme?.lowercased() == "https" && url.host?.lowercased() == host &&
        (url.port ?? 443) == port && url.user == nil && url.password == nil
    }

    func canOpenLink(_ url: URL, from source: URL) -> Bool {
        contains(source) && ["https", "http"].contains(url.scheme?.lowercased() ?? "") &&
            url.host != nil && url.user == nil && url.password == nil
    }

    func accepts(_ trust: SecTrust, from server: String, port: Int) -> Bool {
        guard let anchor, server.lowercased() == host, port == self.port,
              SecTrustSetPolicies(trust, SecPolicyCreateSSL(true, host as CFString)) == errSecSuccess,
              SecTrustSetAnchorCertificates(trust, [anchor] as CFArray) == errSecSuccess,
              SecTrustSetAnchorCertificatesOnly(trust, true) == errSecSuccess
        else { return false }
        return SecTrustEvaluateWithError(trust, nil)
    }

    var usesLocalCA: Bool { anchor != nil }
}

struct Words {
    var thai: Bool
    func callAsFunction(_ english: String, _ local: String) -> String { thai ? local : english }
}
