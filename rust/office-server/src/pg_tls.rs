//! PostgreSQL TLS policy is resolved once, before the pool or any room starts.
//!
//! Compared with pg 8.23.1 and pg-connection-string 2.14.1 in the Node entrypoints
//! - No TLS settings or an explicit disable means plaintext. Like pg, prefer, require
//!   and verify-full all require a trusted, current server certificate matching the host.
//!   Rust verify-ca deliberately checks the chain, time and usage only. Node checks the
//!   host too. Use verify-full with public roots to authenticate the intended server.
//! - URL sslmode, sslrootcert, sslcert and sslkey override PGSSLMODE, PGSSLROOTCERT,
//!   PGSSLCERT and PGSSLKEY individually. Node reads file paths only from the URL and
//!   a URL mode or certificate path replaces its environment mode. Here files alone imply verify-full.
//!   The CA bundle replaces webpki-roots (no Node extra CAs). Host checks require a SAN.
//!   Client auth needs both a PEM chain and matching unencrypted PEM key.
//! - Invalid modes (even a shadowed PGSSLMODE), duplicate URL TLS options, disable
//!   with files, allow, no-verify, ssl=, uselibpqcompat and direct negotiation fail
//!   at startup. Only PostgreSQL SSLRequest is supported. Existing keyword DSNs keep
//!   tokio-postgres's disable/prefer/require syntax. Use a URL for the other modes.
//! - As with this Node pool, SCRAM-SHA-256 works without channel binding. The adapter
//!   reports it unavailable and rejects channel_binding=require or PGCHANNELBINDING=require.
//!
//! Live test from rust/ with PGPASSWORD supplied by the environment (omit PGSSLROOTCERT
//! for a public CA). The test reads pg_stat_ssl and cancels its own pg_sleep query.
//! ```sh
//! PGHOST=db.example.org PGPORT=5432 PGUSER=office PGDATABASE=office \
//! PGSSLMODE=verify-full PGSSLROOTCERT=/path/to/ca.pem \
//! cargo test --offline --locked -p office-server --bin office-server pg_tls::tests::live_postgres_tls -- --ignored --exact
//! ```
use rustls::{
    ClientConfig, DigitallySignedStruct, Error, RootCertStore, SignatureScheme,
    client::{
        danger::{HandshakeSignatureValid, ServerCertVerified, ServerCertVerifier},
        verify_server_cert_signed_by_trust_anchor,
    },
    crypto::{WebPkiSupportedAlgorithms, verify_tls12_signature, verify_tls13_signature},
    pki_types::{CertificateDer, PrivateKeyDer, ServerName, UnixTime, pem::PemObject},
    server::ParsedCertificate,
};
use std::{
    io,
    pin::Pin,
    sync::Arc,
    task::{Context, Poll},
};
use tokio::io::{AsyncRead, AsyncWrite, ReadBuf};
use tokio_postgres::{
    Config,
    config::{ChannelBinding, SslMode, SslNegotiation},
    tls::{self, MakeTlsConnect, TlsConnect},
};
use tokio_rustls::TlsConnector;

const BAD_URL: &str = "Invalid DATABASE_URL or unsupported PostgreSQL connection option.";
const BAD_MODE: &str = "Invalid PostgreSQL sslmode (PGSSLMODE). Use disable, prefer, require, verify-ca or verify-full.";
const BAD_ROOT: &str = "Cannot read a valid PostgreSQL CA bundle (sslrootcert / PGSSLROOTCERT).";
const BAD_CERT: &str = "Cannot read a valid PostgreSQL client certificate (sslcert / PGSSLCERT).";
const BAD_KEY: &str = "Cannot read a valid unencrypted PostgreSQL key (sslkey / PGSSLKEY).";

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Mode {
    Disable,
    VerifyCa,
    VerifyFull,
}

fn mode(value: &str) -> Result<Mode, &'static str> {
    match value {
        "disable" => Ok(Mode::Disable),
        "verify-ca" => Ok(Mode::VerifyCa),
        "prefer" | "require" | "verify-full" => Ok(Mode::VerifyFull),
        _ => Err(BAD_MODE),
    }
}

#[derive(Default)]
struct Options {
    mode: Option<String>,
    root: Option<String>,
    cert: Option<String>,
    key: Option<String>,
}

impl Options {
    fn parse(&mut self, url: &str) -> Result<Config, &'static str> {
        // Keep tokio-postgres's host lists, credential decoding and non-TLS options byte-for-byte.
        // Its implicit Prefer is unsafe here and it cannot parse verify-ca/full or PEM paths.
        if !url.starts_with("postgres://") && !url.starts_with("postgresql://") {
            // Parse a second time with a different default to distinguish omitted and explicit prefer.
            let pg: Config = url.parse().map_err(|_| BAD_URL)?;
            self.mode = match pg.get_ssl_mode() {
                SslMode::Disable => Some("disable".into()),
                SslMode::Prefer if format!("sslmode=disable {url}").parse::<Config>().map_err(|_| BAD_URL)?.get_ssl_mode() == SslMode::Disable => None,
                _ => Some("verify-full".into()),
            };
            return Ok(pg);
        }
        let Some((base, query)) = url.split_once('?') else { return url.parse().map_err(|_| BAD_URL) };
        // Avoid interpreting control characters or an unescaped '?' in credentials
        // differently from the driver's URL parser, which looks for '@' first.
        if query.chars().any(char::is_control) {
            return Err(BAD_URL);
        }
        let mut decoder = reqwest::Url::parse("postgres://localhost").map_err(|_| BAD_URL)?;
        let mut keep = Vec::new();
        for pair in query.split('&').filter(|p| !p.is_empty()) {
            decoder.set_query(Some(pair));
            let (name, value) = decoder.query_pairs().next().ok_or(BAD_URL)?;
            let slot = match name.as_ref() {
                "sslmode" => &mut self.mode,
                "sslrootcert" => &mut self.root,
                "sslcert" => &mut self.cert,
                "sslkey" => &mut self.key,
                _ => {
                    if !base.contains('@') && pair.contains('@') {
                        return Err(BAD_URL);
                    }
                    keep.push(pair);
                    continue;
                }
            };
            if slot.replace(value.into_owned()).is_some() {
                return Err("Duplicate PostgreSQL TLS option in DATABASE_URL.");
            }
        }
        format!("{base}?{}", keep.join("&")).parse().map_err(|_| BAD_URL)
    }
}

pub fn configure(url: Option<&str>, get: &impl Fn(&str) -> Option<String>) -> Result<(Config, PgTls), &'static str> {
    let mut options = Options::default();
    let mut pg = match url {
        Some(url) => options.parse(url)?,
        None => Config::new(),
    };
    if pg.get_channel_binding() == ChannelBinding::Require || get("PGCHANNELBINDING").as_deref() == Some("require") {
        return Err("PostgreSQL SCRAM channel binding is unavailable in this build.");
    }
    if pg.get_ssl_negotiation() != SslNegotiation::Postgres || get("PGSSLNEGOTIATION").is_some_and(|v| v != "postgres") {
        return Err("Only standard PostgreSQL TLS negotiation (SSLRequest) is supported.");
    }
    let env_mode = get("PGSSLMODE").as_deref().map(mode).transpose()?;
    let root = options.root.or_else(|| get("PGSSLROOTCERT"));
    let cert = options.cert.or_else(|| get("PGSSLCERT"));
    let key = options.key.or_else(|| get("PGSSLKEY"));
    let has_files = root.is_some() || cert.is_some() || key.is_some();
    let default = if has_files { Mode::VerifyFull } else { Mode::Disable };
    let mode = options.mode.as_deref().map(mode).transpose()?.or(env_mode).unwrap_or(default);
    if mode == Mode::Disable {
        if has_files {
            return Err("PostgreSQL sslmode=disable conflicts with configured TLS certificate or key files.");
        }
        pg.ssl_mode(SslMode::Disable);
        return Ok((pg, PgTls(None)));
    }

    // A custom trust bundle replaces the public roots, as with pg's ssl.ca.
    let mut roots = RootCertStore::empty();
    if let Some(path) = root {
        for cert in certificates(&path, BAD_ROOT)? {
            roots.add(cert).map_err(|_| BAD_ROOT)?;
        }
    } else {
        roots.extend(webpki_roots::TLS_SERVER_ROOTS.iter().cloned());
    }
    let builder = ClientConfig::builder_with_provider(provider()).with_safe_default_protocol_versions().map_err(|_| "Cannot initialize PostgreSQL TLS.")?;
    let builder = if mode == Mode::VerifyCa {
        let algorithms = builder.crypto_provider().signature_verification_algorithms;
        builder.dangerous().with_custom_certificate_verifier(Arc::new(ChainOnly { roots, algorithms }))
    } else {
        builder.with_root_certificates(roots)
    };
    let config = match (cert, key) {
        (None, None) => builder.with_no_client_auth(),
        (Some(cert), Some(key)) => {
            let chain = certificates(&cert, BAD_CERT)?;
            let key = PrivateKeyDer::from_pem_file(key).map_err(|_| BAD_KEY)?;
            builder.with_client_auth_cert(chain, key).map_err(|_| "Invalid or mismatched PostgreSQL client certificate and key.")?
        }
        _ => return Err("PostgreSQL client authentication requires both PGSSLCERT and PGSSLKEY (sslcert and sslkey)."),
    };
    // Even 'prefer' must never retry unencrypted on an 'N' response to SSLRequest.
    pg.ssl_mode(SslMode::Require);
    Ok((pg, PgTls(Some(TlsConnector::from(Arc::new(config))))))
}

#[expect(deprecated, reason = "ring is the workspace's locked provider. It does not offer post-quantum key exchange.")]
fn provider() -> Arc<rustls::crypto::CryptoProvider> {
    Arc::new(rustls::crypto::ring::default_provider())
}

fn certificates(path: &str, error: &'static str) -> Result<Vec<CertificateDer<'static>>, &'static str> {
    let chain = CertificateDer::pem_file_iter(path).map_err(|_| error)?.collect::<Result<Vec<_>, _>>().map_err(|_| error)?;
    if chain.is_empty() {
        return Err(error);
    }
    Ok(chain)
}

// verify-ca omits only the subject name check. Use rustls for chain, time, usage and both handshake signatures.
#[derive(Debug)]
struct ChainOnly {
    roots: RootCertStore,
    algorithms: WebPkiSupportedAlgorithms,
}

impl ServerCertVerifier for ChainOnly {
    fn verify_server_cert(
        &self,
        leaf: &CertificateDer<'_>,
        chain: &[CertificateDer<'_>],
        _: &ServerName<'_>,
        _: &[u8],
        now: UnixTime,
    ) -> Result<ServerCertVerified, Error> {
        verify_server_cert_signed_by_trust_anchor(&ParsedCertificate::try_from(leaf)?, &self.roots, chain, now, self.algorithms.all)?;
        Ok(ServerCertVerified::assertion())
    }

    fn verify_tls12_signature(&self, message: &[u8], cert: &CertificateDer<'_>, sig: &DigitallySignedStruct) -> Result<HandshakeSignatureValid, Error> {
        verify_tls12_signature(message, cert, sig, &self.algorithms)
    }

    fn verify_tls13_signature(&self, message: &[u8], cert: &CertificateDer<'_>, sig: &DigitallySignedStruct) -> Result<HandshakeSignatureValid, Error> {
        verify_tls13_signature(message, cert, sig, &self.algorithms)
    }

    fn supported_verify_schemes(&self) -> Vec<SignatureScheme> {
        self.algorithms.supported_schemes()
    }
}

#[derive(Clone)]
pub struct PgTls(Option<TlsConnector>);

pub struct Connect(Option<TlsConnector>, String);
pub struct Stream<S>(tokio_rustls::client::TlsStream<S>);

impl<S: AsyncRead + AsyncWrite + Unpin + Send + 'static> MakeTlsConnect<S> for PgTls {
    type Stream = Stream<S>;
    type TlsConnect = Connect;
    type Error = io::Error;

    fn make_tls_connect(&mut self, domain: &str) -> io::Result<Connect> {
        // Called even for disabled TLS, including Unix sockets without a hostname.
        Ok(Connect(self.0.clone(), domain.into()))
    }
}

impl<S: AsyncRead + AsyncWrite + Unpin + Send + 'static> TlsConnect<S> for Connect {
    type Stream = Stream<S>;
    type Error = io::Error;
    type Future = Pin<Box<dyn Future<Output = io::Result<Self::Stream>> + Send>>;

    fn connect(self, stream: S) -> Self::Future {
        Box::pin(async move {
            let connector = self.0.ok_or_else(|| io::Error::other("PostgreSQL TLS disabled"))?;
            let name = ServerName::try_from(self.1).map_err(|_| io::Error::other("Invalid PostgreSQL TLS hostname"))?;
            connector.connect(name, stream).await.map(Stream)
        })
    }
}

impl<S: AsyncRead + AsyncWrite + Unpin> tls::TlsStream for Stream<S> {
    fn channel_binding(&self) -> tls::ChannelBinding {
        // No certificate signature digest parser. Negotiate SCRAM-SHA-256, never claim SCRAM-PLUS.
        tls::ChannelBinding::none()
    }
}

impl<S: AsyncRead + AsyncWrite + Unpin> AsyncRead for Stream<S> {
    fn poll_read(mut self: Pin<&mut Self>, cx: &mut Context<'_>, buf: &mut ReadBuf<'_>) -> Poll<io::Result<()>> {
        Pin::new(&mut self.0).poll_read(cx, buf)
    }
}

impl<S: AsyncRead + AsyncWrite + Unpin> AsyncWrite for Stream<S> {
    fn poll_write(mut self: Pin<&mut Self>, cx: &mut Context<'_>, buf: &[u8]) -> Poll<io::Result<usize>> {
        Pin::new(&mut self.0).poll_write(cx, buf)
    }
    fn poll_flush(mut self: Pin<&mut Self>, cx: &mut Context<'_>) -> Poll<io::Result<()>> {
        Pin::new(&mut self.0).poll_flush(cx)
    }
    fn poll_shutdown(mut self: Pin<&mut Self>, cx: &mut Context<'_>) -> Poll<io::Result<()>> {
        Pin::new(&mut self.0).poll_shutdown(cx)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{
        config::{QUERY_TIMEOUT, Settings},
        database,
    };
    use ring::{
        rand::SystemRandom,
        signature::{Ed25519KeyPair, KeyPair},
    };
    use rustls::{ServerConfig, pki_types::PrivatePkcs8KeyDer, server::WebPkiClientVerifier};
    use std::{fs, io::Write};
    use tokio::{
        io::{AsyncReadExt, AsyncWriteExt, DuplexStream, duplex},
        time::timeout,
    };
    use tokio_rustls::TlsAcceptor;

    const SSL_REQUEST: [u8; 8] = [0, 0, 0, 8, 4, 210, 22, 47];

    fn settings(url: &str, env: &[(&str, &str)]) -> Result<Settings, &'static str> {
        Settings::read(|name| if name == "DATABASE_URL" { Some(url.into()) } else { env.iter().find(|p| p.0 == name).map(|p| p.1.into()) })
    }

    #[test]
    fn modes_and_precedence() {
        for (name, policy) in [
            ("disable", Mode::Disable),
            ("prefer", Mode::VerifyFull),
            ("require", Mode::VerifyFull),
            ("verify-ca", Mode::VerifyCa),
            ("verify-full", Mode::VerifyFull),
        ] {
            assert_eq!(mode(name), Ok(policy));
            let transport = if policy == Mode::Disable { SslMode::Disable } else { SslMode::Require };
            for s in [settings("", &[("PGHOST", "db"), ("PGSSLMODE", name)]), settings(&format!("postgresql://db/app?sslmode={name}"), &[])] {
                let (pg, tls) = s.unwrap().database.unwrap();
                assert_eq!(pg.get_ssl_mode(), transport);
                assert_eq!(tls.0.is_some(), policy != Mode::Disable);
            }
        }
        for (url, env, expected) in [
            ("postgres://db", None, SslMode::Disable),
            ("postgres://db?sslmode=disable", Some("require"), SslMode::Disable),
            ("postgres://db?%73slmode=verify%2Dfull", Some("disable"), SslMode::Require),
            ("host=db sslmode=disable", Some("require"), SslMode::Disable),
            ("host=db sslmode=prefer", None, SslMode::Require),
            ("host=db", None, SslMode::Disable),
            ("host=db", Some("require"), SslMode::Require),
        ] {
            let (pg, _) = configure(Some(url), &|k| env.filter(|_| k == "PGSSLMODE").map(String::from)).unwrap();
            assert_eq!(pg.get_ssl_mode(), expected, "{url}");
        }
        let url = "postgres://me:p%26ss%3F@db/app?options=-c%20search_path%3Dfixture&sslmode=require&connect_timeout=3";
        let (pg, _) = settings(url, &[]).unwrap().database.unwrap();
        assert_eq!(pg.get_options(), Some("-c search_path=fixture -c statement_timeout=5000"));
        assert_eq!(pg.get_password(), Some(b"p&ss?".as_slice()));
    }

    #[test]
    fn invalid_settings_never_expose_credentials_or_paths() {
        let url = "postgres://me:secret@db/app";
        for name in ["", "allow", "no-verify", "requre", "DISABLE", "secret"] {
            assert_eq!(settings(url, &[("PGSSLMODE", name)]).err(), Some(BAD_MODE));
            assert_eq!(settings(&format!("{url}?sslmode={name}"), &[]).err(), Some(BAD_MODE));
        }
        for query in [
            "sslmode=require&sslmode=disable",
            "sslmode=disable&sslrootcert=secret",
            "ssl=true",
            "sslmod=verify-full",
            "uselibpqcompat=true",
            "sslnegotiation=direct",
            "channel_binding=require",
            "sslcert=secret",
            "sslkey=secret",
        ] {
            let error = settings(&format!("{url}?{query}"), &[]).err().unwrap();
            assert!(!error.contains("secret") && !error.contains("postgres://"));
        }
        assert_eq!(settings(url, &[("PGSSLROOTCERT", "/missing/secret")]).err(), Some(BAD_ROOT));
        assert_eq!(settings("postgres://me:sec?ret@db/app?sslmode=require", &[]).err(), Some(BAD_URL));
        assert_eq!(settings("postgres://db?sslmode=dis\nable", &[]).err(), Some(BAD_URL));
        assert_eq!(settings("postgres://db?sslmode=disable", &[("PGSSLMODE", "secret")]).err(), Some(BAD_MODE));
        assert_eq!(settings(&format!("{url}?sslrootcert=%2Fmissing%2Fsecret"), &[]).err(), Some(BAD_ROOT));
        assert_eq!(settings(url, &[("PGSSLCERT", "/missing/secret"), ("PGSSLKEY", "/missing/key")]).err(), Some(BAD_CERT));
        assert!(settings(url, &[("PGCHANNELBINDING", "require")]).is_err());
    }

    fn connect(mut tls: PgTls, host: &str) -> Connect {
        MakeTlsConnect::<DuplexStream>::make_tls_connect(&mut tls, host).unwrap()
    }

    #[tokio::test]
    async fn refusing_tls_never_receives_a_startup_packet() {
        for mode in ["require", "prefer", "verify-ca", "verify-full"] {
            let url = format!("postgres://me:secret@db/app?sslmode={mode}");
            let (pg, tls) = settings(&url, &[]).unwrap().database.unwrap();
            let (client, mut server) = duplex(1024);
            let refuse = async {
                let mut buf = [0; 8];
                server.read_exact(&mut buf).await.unwrap();
                assert_eq!(buf, SSL_REQUEST);
                server.write_all(b"N").await.unwrap();
                assert_eq!(server.read(&mut buf).await.unwrap(), 0);
            };
            let (_, result) = timeout(QUERY_TIMEOUT, async { tokio::join!(refuse, pg.connect_raw(client, connect(tls, "db"))) }).await.unwrap();
            let error = deadpool_postgres::PoolError::Backend(result.err().unwrap());
            let message = database::startup_error(Box::new(error));
            assert!(message.contains("refused TLS") && !message.contains("secret") && !message.contains("postgres://"));
        }
    }

    // Minimal X.509 test issuer. All keys are newly generated and ring signs each certificate.
    fn der(tag: u8, data: &[u8]) -> Vec<u8> {
        let mut bytes = vec![tag];
        match data.len() {
            n @ 0..128 => bytes.push(n as u8),
            n @ 128..256 => bytes.extend([0x81, n as u8]),
            n => bytes.extend([0x82, (n >> 8) as u8, n as u8]),
        }
        bytes.extend(data);
        bytes
    }

    fn issue(issuer: &Ed25519KeyPair, subject: &Ed25519KeyPair, ca: bool, expired: bool) -> CertificateDer<'static> {
        let alg = b"\x30\x05\x06\x03\x2b\x65\x70"; // Ed25519
        let name = |cn: &[u8]| der(0x30, &der(0x31, &der(0x30, &[b"\x06\x03\x55\x04\x03".as_slice(), &der(12, cn)].concat())));
        let until = if expired { der(23, b"210101000000Z") } else { der(24, b"99991231235959Z") };
        let validity = der(0x30, &[der(23, b"200101000000Z"), until].concat());
        let bits = |v: &[u8]| der(3, &[&[0], v].concat());
        let spki = der(0x30, &[alg.as_slice(), &bits(subject.public_key().as_ref())].concat());
        let extension = if ca {
            // Critical basicConstraints CA:true
            b"\x06\x03\x55\x1d\x13\x01\x01\xff\x04\x05\x30\x03\x01\x01\xff".to_vec()
        } else {
            // subjectAltName DNS:db.test
            [b"\x06\x03\x55\x1d\x11".as_slice(), &der(4, &der(0x30, &der(0x82, b"db.test")))].concat()
        };
        let tbs = der(
            0x30,
            &[
                der(0xa0, &der(2, &[2])),
                der(2, &[if ca { 1 } else { 2 }]),
                alg.to_vec(),
                name(b"root"),
                validity,
                name(if ca { b"root" } else { b"db" }),
                spki,
                der(0xa3, &der(0x30, &der(0x30, &extension))),
            ]
            .concat(),
        );
        der(0x30, &[tbs.as_slice(), alg, &bits(issuer.sign(&tbs).as_ref())].concat()).into()
    }

    fn base64(bytes: &[u8]) -> String {
        const ALPHABET: &[u8] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
        let mut encoded = String::new();
        for chunk in bytes.chunks(3) {
            let mut input = [0; 4];
            input[1..=chunk.len()].copy_from_slice(chunk);
            let n = u32::from_be_bytes(input);
            for i in 0..4 {
                let c = if i > chunk.len() { b'=' } else { ALPHABET[((n >> (18 - i * 6)) & 63) as usize] };
                encoded.push(c as char);
            }
        }
        encoded
    }

    struct Pem(String);
    impl Pem {
        fn new(kind: &str, bytes: &[u8]) -> Self {
            let path = std::env::temp_dir().join(format!("office tls-{}.pem", uuid::Uuid::new_v4()));
            let mut options = fs::OpenOptions::new();
            #[cfg(unix)]
            std::os::unix::fs::OpenOptionsExt::mode(&mut options, 0o600);
            let mut file = options.create_new(true).write(true).open(&path).unwrap();
            let pem = Self(path.to_str().unwrap().into());
            writeln!(file, "-----BEGIN {kind}-----").unwrap();
            for line in bytes.chunks(48) {
                writeln!(file, "{}", base64(line)).unwrap();
            }
            writeln!(file, "-----END {kind}-----").unwrap();
            pem
        }
    }
    impl Drop for Pem {
        fn drop(&mut self) {
            let _ = fs::remove_file(&self.0);
        }
    }

    struct Fixture {
        root: Pem,
        cert: Pem,
        key: Pem,
        accept: TlsAcceptor,
    }

    impl Fixture {
        fn new(expired: bool, mutual: bool) -> Self {
            let generate = || Ed25519KeyPair::generate_pkcs8(&SystemRandom::new()).unwrap();
            let ca = Ed25519KeyPair::from_pkcs8(generate().as_ref()).unwrap();
            let key = generate();
            let pair = Ed25519KeyPair::from_pkcs8(key.as_ref()).unwrap();
            let root = issue(&ca, &ca, true, false);
            let cert = issue(&ca, &pair, false, expired);
            let provider = provider();
            let server = ServerConfig::builder_with_provider(provider.clone()).with_safe_default_protocol_versions().unwrap();
            let server = if mutual {
                let mut roots = RootCertStore::empty();
                roots.add(root.clone()).unwrap();
                server.with_client_cert_verifier(WebPkiClientVerifier::builder_with_provider(roots.into(), provider).build().unwrap())
            } else {
                server.with_no_client_auth()
            };
            let mut server = server.with_single_cert(vec![cert.clone()], PrivatePkcs8KeyDer::from(key.as_ref().to_vec()).into()).unwrap();
            // A one-way CancelRequest closes the duplex peer before it can receive session tickets.
            server.send_tls13_tickets = 0;
            Self {
                root: Pem::new("CERTIFICATE", &root),
                cert: Pem::new("CERTIFICATE", &cert),
                key: Pem::new("PRIVATE KEY", key.as_ref()),
                accept: TlsAcceptor::from(Arc::new(server)),
            }
        }

        fn config(&self, mode: &str) -> (Config, PgTls) {
            settings("postgres://me:secret@db.test/app", &[("PGSSLMODE", mode), ("PGSSLROOTCERT", &self.root.0)]).unwrap().database.unwrap()
        }

        async fn handshake(&self, tls: PgTls, host: &str) -> bool {
            let (client, server) = duplex(64 * 1024);
            let connect = connect(tls, host).connect(client);
            let (client, server) = timeout(QUERY_TIMEOUT, async { tokio::join!(connect, self.accept.accept(server)) }).await.unwrap();
            client.is_ok() && server.is_ok()
        }
    }

    #[tokio::test]
    async fn verifies_chain_expiry_and_name() {
        let db = Fixture::new(false, false);
        let expired = Fixture::new(true, false);
        let (_, public) = settings("postgres://db.test?sslmode=require", &[]).unwrap().database.unwrap();
        assert!(!db.handshake(public, "db.test").await);
        for mode in ["verify-full", "require", "prefer", "verify-ca"] {
            let (_, tls) = db.config(mode);
            assert!(db.handshake(tls.clone(), "db.test").await);
            assert_eq!(db.handshake(tls, "wrong.test").await, mode == "verify-ca");
            let (_, other) = expired.config(mode);
            assert!(!db.handshake(other.clone(), "db.test").await, "wrong CA");
            assert!(!expired.handshake(other, "db.test").await, "expired");
        }
    }

    #[tokio::test]
    async fn mutual_tls_and_url_certificate_paths() {
        let db = Fixture::new(false, true);
        let (_, tls) = db.config("verify-full");
        assert!(!db.handshake(tls, "db.test").await);
        let url = format!("postgres://db.test/app?sslcert={}&sslkey={}&sslrootcert={}", db.cert.0, db.key.0, db.root.0).replace(' ', "%20");
        let (pg, tls) = settings(&url, &[("PGSSLROOTCERT", "missing")]).unwrap().database.unwrap();
        assert_eq!(pg.get_ssl_mode(), SslMode::Require);
        assert!(db.handshake(tls, "db.test").await);
        let env = [("PGSSLROOTCERT", db.root.0.as_str()), ("PGSSLCERT", db.cert.0.as_str()), ("PGSSLKEY", db.key.0.as_str())];
        let (_, tls) = settings("postgres://db.test", &env).unwrap().database.unwrap();
        assert!(db.handshake(tls, "db.test").await);
        assert_eq!(settings("postgres://db.test", &[("PGSSLROOTCERT", &db.key.0)]).err(), Some(BAD_ROOT));
        assert_eq!(settings("postgres://db.test", &[("PGSSLCERT", &db.cert.0), ("PGSSLKEY", &db.cert.0)]).err(), Some(BAD_KEY));
        let other = Fixture::new(false, false);
        let mismatch = settings("postgres://db.test", &[("PGSSLCERT", &db.cert.0), ("PGSSLKEY", &other.key.0)]);
        assert_eq!(mismatch.err(), Some("Invalid or mismatched PostgreSQL client certificate and key."));
    }

    async fn upgrade(db: &Fixture, mut socket: DuplexStream) -> tokio_rustls::server::TlsStream<DuplexStream> {
        let mut bytes = [0; 8];
        socket.read_exact(&mut bytes).await.unwrap();
        assert_eq!(bytes, SSL_REQUEST);
        socket.write_all(b"S").await.unwrap();
        db.accept.accept(socket).await.unwrap()
    }

    async fn packet(stream: &mut (impl AsyncRead + Unpin)) -> Vec<u8> {
        let length = stream.read_u32().await.unwrap();
        assert!((4..1024).contains(&length));
        let mut bytes = vec![0; length as usize - 4];
        stream.read_exact(&mut bytes).await.unwrap();
        bytes
    }

    async fn auth(stream: &mut (impl AsyncWrite + Unpin), code: u32, data: &[u8]) {
        stream.write_all(b"R").await.unwrap();
        stream.write_u32(8 + data.len() as u32).await.unwrap();
        stream.write_u32(code).await.unwrap();
        stream.write_all(data).await.unwrap();
        stream.flush().await.unwrap();
    }

    // Complete the driver's SCRAM exchange with a test server, including its final signature.
    async fn login(mut stream: impl AsyncRead + AsyncWrite + Unpin, offer_plus: bool) {
        use ring::{hmac, pbkdf2};
        assert!(packet(&mut stream).await.starts_with(&[0, 3, 0, 0]));
        let mechanisms = if offer_plus { "SCRAM-SHA-256-PLUS\0SCRAM-SHA-256\0\0" } else { "SCRAM-SHA-256\0\0" };
        auth(&mut stream, 10, mechanisms.as_bytes()).await;
        assert_eq!(stream.read_u8().await.unwrap(), b'p');
        let response = packet(&mut stream).await;
        let data = response.strip_prefix(b"SCRAM-SHA-256\0").unwrap();
        let first = std::str::from_utf8(&data[4..]).unwrap().strip_prefix("n,,").unwrap();
        let nonce = first.strip_prefix("n=,r=").unwrap();
        let challenge = format!("r={nonce}server,s=c2FsdA==,i=4096");
        auth(&mut stream, 11, challenge.as_bytes()).await;
        assert_eq!(stream.read_u8().await.unwrap(), b'p');
        let response = packet(&mut stream).await;
        let (last, _) = std::str::from_utf8(&response).unwrap().split_once(",p=").unwrap();
        assert_eq!(last, format!("c=biws,r={nonce}server"));
        let mut salted = [0; 32];
        pbkdf2::derive(pbkdf2::PBKDF2_HMAC_SHA256, 4096.try_into().unwrap(), b"salt", b"secret", &mut salted);
        let sign = |key: &[u8], msg: &[u8]| hmac::sign(&hmac::Key::new(hmac::HMAC_SHA256, key), msg);
        let signature = sign(sign(&salted, b"Server Key").as_ref(), format!("{first},{challenge},{last}").as_bytes());
        auth(&mut stream, 12, format!("v={}", base64(signature.as_ref())).as_bytes()).await;
        auth(&mut stream, 0, b"").await;
        // BackendKeyData and ReadyForQuery.
        stream.write_all(b"K\0\0\0\x0c\0\0\0\x01\0\0\0\x02Z\0\0\0\x05I").await.unwrap();
        stream.flush().await.unwrap();
    }

    async fn scram(db: &Fixture, pg: &Config, tls: &PgTls, offer_plus: bool) -> tokio_postgres::CancelToken {
        let (client, server) = duplex(65536);
        let serve =
            async { if pg.get_ssl_mode() == SslMode::Require { login(upgrade(db, server).await, offer_plus).await } else { login(server, false).await } };
        let (_, result) = timeout(QUERY_TIMEOUT, async { tokio::join!(serve, pg.connect_raw(client, connect(tls.clone(), "db.test"))) }).await.unwrap();
        result.unwrap().0.cancel_token()
    }

    #[tokio::test]
    async fn scram_with_and_without_tls_and_encrypted_cancel() {
        let db = Fixture::new(false, false);
        let (pg, tls) = settings("postgres://me:secret@db.test/app", &[]).unwrap().database.unwrap();
        scram(&db, &pg, &tls, false).await;
        let (pg, tls) = db.config("require");
        scram(&db, &pg, &tls, false).await;
        let token = scram(&db, &pg, &tls, true).await;
        let (socket, server) = duplex(65536);
        let cancel = token.cancel_query_raw(socket, connect(tls, "db.test"));
        let receive = async {
            let mut stream = upgrade(&db, server).await;
            assert_eq!(packet(&mut stream).await, [4, 210, 22, 46, 0, 0, 0, 1, 0, 0, 0, 2]);
        };
        let (_, result) = timeout(QUERY_TIMEOUT, async { tokio::join!(receive, cancel) }).await.unwrap();
        result.unwrap();
    }

    #[tokio::test(flavor = "multi_thread", worker_threads = 2)]
    #[ignore = "release timing only: cargo test --release postgres_room_ticks -- --ignored --nocapture"]
    async fn postgres_room_ticks() {
        use crate::room_tests::{join, room};
        use office_server::world::TICK_INTERVAL_MS;
        use std::time::Instant;

        const PEOPLE: usize = 140;
        const TICKS: usize = 500;
        for encrypted in [false, true] {
            let (mut room, mut records) = room();
            room.capacity = PEOPLE;
            let mut receivers = Vec::new();
            for i in 0..PEOPLE {
                receivers.push(join(&mut room, &format!("person{i}")).1);
                records.try_recv().unwrap();
            }
            room.tick(TICK_INTERVAL_MS);
            // Stress fresh logins off the room task. Production normally reuses pooled connections.
            let db = Fixture::new(false, false);
            let (pg, tls) = if encrypted { db.config("verify-full") } else { settings("postgres://me:secret@db.test/app", &[]).unwrap().database.unwrap() };
            let (started, ready) = tokio::sync::oneshot::channel();
            let logins = tokio::spawn(async move {
                let start = Instant::now();
                scram(&db, &pg, &tls, encrypted).await;
                started.send(()).unwrap();
                for _ in 1..PEOPLE {
                    scram(&db, &pg, &tls, encrypted).await;
                }
                start.elapsed()
            });
            ready.await.unwrap();
            let mut ticks = Vec::with_capacity(TICKS);
            let mut overlapping = 0;
            for tick in 0..TICKS {
                let start = Instant::now();
                room.tick((tick as u64 + 2) * TICK_INTERVAL_MS);
                ticks.push(start.elapsed().as_secs_f64() * 1000.);
                overlapping += usize::from(!logins.is_finished());
                for rx in &mut receivers {
                    while rx.packets.try_recv().is_ok() {}
                }
            }
            assert_eq!(room.seats.len(), PEOPLE);
            assert!(overlapping > 0);
            ticks.sort_unstable_by(f64::total_cmp);
            let mean = ticks.iter().sum::<f64>() / TICKS as f64;
            let p99 = ticks[TICKS * 99 / 100 - 1];
            let elapsed = logins.await.unwrap();
            println!("TLS={encrypted}, {PEOPLE} SCRAM logins in {elapsed:?}, {overlapping}/{TICKS} ticks during logins, mean {mean:.3} ms p99 {p99:.3} ms");
        }
    }

    #[tokio::test]
    #[ignore = "requires PostgreSQL with TLS, DATABASE_URL or PG* settings, and permission to read pg_stat_ssl"]
    async fn live_postgres_tls() -> Result<(), &'static str> {
        let settings = Settings::load()?;
        let (config, tls) = settings.database.as_ref().ok_or("Set DATABASE_URL or PGHOST and PGDATABASE.")?;
        if config.get_ssl_mode() != SslMode::Require {
            return Err("Set sslmode or PGSSLMODE to verify-full.");
        }
        let pool = database::pool(&settings).map_err(|_| "Cannot build pool.")?.ok_or("Missing database.")?;
        let db = pool.get().await.map_err(|e| database::startup_error(Box::new(e)))?;
        timeout(QUERY_TIMEOUT, async {
            let row = db.query_one("SELECT ssl FROM pg_stat_ssl WHERE pid=pg_backend_pid()", &[]).await.map_err(|_| "Cannot query pg_stat_ssl.")?;
            if !row.try_get::<_, bool>(0).map_err(|_| "Missing PostgreSQL SSL status.")? {
                return Err("PostgreSQL reported a plaintext connection.");
            }
            let cancel = async {
                tokio::time::sleep(std::time::Duration::from_millis(250)).await;
                db.cancel_token().cancel_query(tls.clone()).await.map_err(|_| "TLS cancellation failed.")
            };
            let (query, sent) = tokio::join!(db.simple_query("SELECT pg_sleep(3)"), cancel);
            sent?;
            if query.err().and_then(|e| e.code().cloned()) != Some(tokio_postgres::error::SqlState::QUERY_CANCELED) {
                return Err("PostgreSQL did not cancel the test query.");
            }
            Ok(())
        })
        .await
        .map_err(|_| "TLS test timed out.")?
    }
}
