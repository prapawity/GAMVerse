use url::Url;

#[derive(Debug)]
pub struct Origin {
    pub home: Url,
    pub host: String,
    pub port: u16,
}

impl Origin {
    pub fn parse(address: &str) -> Option<Self> {
        // Check the input before WHATWG parsing can erase credentials, dot
        // segments, escaped hosts, backslashes or an empty port.
        let (scheme, rest) = address.split_once("://")?;
        let authority = rest.strip_suffix('/').unwrap_or(rest);
        if !scheme.eq_ignore_ascii_case("https")
            || authority.is_empty()
            || authority.ends_with(':')
            || authority.contains(['/', '\\', '@', '%', '?', '#'])
            || authority
                .chars()
                .any(|c| c.is_control() || c.is_whitespace())
        {
            return None;
        }
        let home = Url::parse(address).ok()?;
        let host = match home.host()? {
            url::Host::Ipv6(ip) => ip.to_string(),
            host => host.to_string(),
        };
        let port = home.port_or_known_default()?;
        (port != 0).then_some(Self { home, host, port })
    }

    pub fn contains(&self, url: &Url) -> bool {
        url.scheme() == "https"
            && web_link(url)
            && url.host() == self.home.host()
            && url.port_or_known_default() == Some(self.port)
    }

    pub fn matches_server(&self, host: &str, port: isize) -> bool {
        if port != self.port as isize {
            return false;
        }
        match self.home.host() {
            Some(url::Host::Ipv6(ip)) => {
                let address = host
                    .strip_prefix('[')
                    .and_then(|s| s.strip_suffix(']'))
                    .unwrap_or(host);
                address.parse::<std::net::Ipv6Addr>() == Ok(ip)
            }
            _ => self.host.eq_ignore_ascii_case(host),
        }
    }

    pub fn may_prompt(&self, main: bool, scheme: &str, host: &str, port: isize) -> bool {
        main && scheme == "https" && self.matches_server(host, if port == 0 { 443 } else { port })
    }
}

pub fn web_link(url: &Url) -> bool {
    matches!(url.scheme(), "http" | "https")
        && url.has_host()
        && url.username().is_empty()
        && url.password().is_none()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn exact_https_origin() {
        let office = Origin::parse("https://Office.example:5173/").unwrap();
        assert!(office.contains(&Url::parse("https://office.example:5173/office/team").unwrap()));
        let secure = Origin::parse("https://office.example").unwrap();
        assert!(secure.contains(&Url::parse("https://office.example:443/home").unwrap()));
        for bad in [
            "http://office.example:5173",
            "https://office.example:5174",
            "https://office.example",
            "https://office.example.evil.test:5173",
            "https://user@office.example:5173",
            "file:///",
        ] {
            assert!(!office.contains(&Url::parse(bad).unwrap()), "{bad}");
        }
    }

    #[test]
    fn reject_invalid_configuration_before_normalization() {
        for bad in [
            "http://localhost",
            "file:///Users",
            "https://name:pass@office.example",
            "https://example.org/?login=1",
            "https://example.org/#home",
            "https://example.org/office",
            "https://example.org:0",
            "https://example.org:65536",
            "https://",
            "https://@office",
            "https://%65xample.org",
            "https://example.org:",
            "https://example.org/a/..",
            "https:///example.org",
            "https://example.org\\",
            "https://example.org\n",
            "https://example.org//",
            "https://example.org?",
        ] {
            assert!(Origin::parse(bad).is_none(), "{bad}");
        }
        assert!(Origin::parse("HTTPS://localhost:65535").is_some());
        assert!(Origin::parse("https://[::1]:5173").is_some());
    }

    #[test]
    fn ipv6_brackets_are_url_syntax_only() {
        let office = Origin::parse("https://[::1]:5173").unwrap();
        assert_eq!(office.host, "::1");
        assert!(office.contains(&Url::parse("https://[::1]:5173/office/team").unwrap()));
        assert!(office.matches_server("::1", 5173));
        assert!(office.may_prompt(true, "https", "[::1]", 5173));
        assert!(!office.matches_server("::2", 5173));
        assert!(!office.matches_server("[::1]", 443));
    }

    #[test]
    fn capture_and_tls_have_different_default_port_rules() {
        let office = Origin::parse("https://office.example").unwrap();
        assert!(office.may_prompt(true, "https", "OFFICE.EXAMPLE", 0));
        assert!(!office.matches_server("office.example", 0));
        assert!(office.matches_server("office.example", 443));
        assert!(!office.may_prompt(false, "https", "office.example", 443));
        assert!(!office.may_prompt(true, "http", "office.example", 443));
        assert!(!office.may_prompt(true, "https", "office.example", 5173));
        assert!(!office.may_prompt(true, "https", "other.example", 443));
    }
}
