import Foundation
import Security

@main
struct OfficeOriginTests {
    static func main() {
        let office = OfficeOrigin("https://Office.example:5173/")!
        precondition(office.contains(URL(string: "https://office.example:5173/office/team")!))
        precondition(!office.usesLocalCA)
        let link = URL(string: "https://docs.example/guide")!
        precondition(office.canOpenLink(link, from: office.home))
        precondition(!office.canOpenLink(link, from: link))
        precondition(!office.canOpenLink(URL(string: "file:///Documents")!, from: office.home))
        precondition(!office.canOpenLink(URL(string: "data:text/html,test")!, from: office.home))
        let secure = OfficeOrigin("https://office.example")!
        precondition(secure.contains(URL(string: "https://office.example:443/home")!))
        for bad in ["http://office.example:5173", "https://office.example:5174", "https://office.example",
                    "https://office.example.evil.test:5173", "https://user@office.example:5173", "file:///"] {
            precondition(!office.contains(URL(string: bad)!))
        }
        for bad in ["http://localhost", "file:///Users", "https://name:pass@office.example",
                    "https://example.org/?login=1", "https://example.org/#home",
                    "https://example.org/office", "https://example.org:0", "https://example.org:65536"] {
            precondition(OfficeOrigin(bad) == nil)
        }
        precondition(OfficeOrigin("https://localhost", certificate: Data([1, 2])) == nil)
        precondition(Words(thai: true)("Try again", "ลองอีกครั้ง") == "ลองอีกครั้ง")
        if let address = CommandLine.arguments.dropFirst().first {
            let data: Data?
            if CommandLine.arguments.count > 2 {
                data = try! Data(contentsOf: URL(fileURLWithPath: CommandLine.arguments[2]))
            } else { data = nil }
            guard OfficeOrigin(address, certificate: data) != nil else {
                fputs("Expected an HTTPS origin and optionally a public CA certificate.\n", stderr)
                exit(1)
            }
        }
        if let fixtures = ProcessInfo.processInfo.environment["GAMVERSE_MAC_TEST_CERTS"],
           let url = ProcessInfo.processInfo.environment["GAMVERSE_MAC_TEST_ORIGIN"] {
            verifyLocalTrust(directory: fixtures, address: url)
        }
        print("Office origin checks passed")
    }

    // Optional live check using the local server's public leaf, intermediate and CA in DER format.
    static func verifyLocalTrust(directory: String, address: String) {
        func data(_ name: String) -> Data {
            try! Data(contentsOf: URL(fileURLWithPath: directory).appendingPathComponent(name))
        }
        let office = OfficeOrigin(address, certificate: data("ca.cer"))!
        let chain = ["1.cer","2.cer"].map { SecCertificateCreateWithData(nil, data($0) as CFData)! }
        var reference: SecTrust?
        precondition(SecTrustCreateWithCertificates(chain as CFArray, SecPolicyCreateBasicX509(), &reference) == errSecSuccess)
        let trust = reference!
        SecTrustSetNetworkFetchAllowed(trust, false)
        precondition(!office.accepts(trust, from: "another.invalid", port: office.port))
        precondition(!office.accepts(trust, from: office.host, port: office.port + 1))
        precondition(office.accepts(trust, from: office.host, port: office.port))
        let other = OfficeOrigin("https://other.invalid", certificate: data("ca.cer"))!
        precondition(!other.accepts(trust, from: other.host, port: other.port))
        print("Local TLS checks passed")
    }
}
