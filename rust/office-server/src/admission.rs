use crate::config::{Settings, TOKEN_MIN_BYTES};
use axum::http::HeaderMap;
use sha2::{Digest, Sha256};
use std::{collections::HashMap, net::Ipv6Addr};
use subtle::ConstantTimeEq;

const JOIN_WINDOW_MS: u64 = 60_000;
pub const ACCOUNT_JOINS: usize = 30;
pub const ADDRESS_JOINS: usize = 1200;
const MAX_KEYS: usize = 65_536;
pub const MAX_MESSAGES_PER_SECOND: usize = 240;

#[derive(Debug, PartialEq)]
pub struct Refusal(pub u16, pub String);
pub const EXPIRED: &str = "This session can no longer return. Join the office again.";
pub const SIGN_IN: &str = "Authentication required. Please sign in.";
pub const NO_ACCESS: &str = "You need an invitation to join this office.";
pub const BUSY: &str = "The office is not available right now. Please try again.";
impl Refusal {
    pub fn access(message: &str) -> Self {
        Self(403, message.into())
    }
    pub fn expired() -> Self {
        Self(410, EXPIRED.into())
    }
    pub fn unavailable() -> Self {
        Self(503, BUSY.into())
    }
    pub fn too_many() -> Self {
        Self(429, "Too many tries to enter the office. Wait a minute.".into())
    }
}

pub fn internal(headers: &HeaderMap, secret: &str) -> bool {
    secret.len() >= TOKEN_MIN_BYTES && headers.get("x-internal-service-token").is_some_and(|v| bool::from(v.as_bytes().ct_eq(secret.as_bytes())))
}

pub fn cookie_hash(headers: &HeaderMap) -> Option<String> {
    let raw = headers.get("cookie")?.to_str().ok()?.split(';').find_map(|s| s.trim().strip_prefix("gv_session="))?;
    (!raw.is_empty()).then(|| hex::encode(Sha256::digest(raw.as_bytes())))
}

pub fn authenticate(headers: &HeaderMap, config: &Settings) -> Result<String, Refusal> {
    if !headers.get("origin").and_then(|h| h.to_str().ok()).is_some_and(|s| config.origins.contains(s)) {
        return Err(Refusal::access("Origin is not allowed."));
    }
    cookie_hash(headers).ok_or_else(|| Refusal(401, SIGN_IN.into()))
}

pub fn forwarded(headers: &HeaderMap) -> Option<String> {
    let address = headers.get("x-forwarded-for")?.to_str().ok()?.split(',').next()?.trim().split('%').next()?;
    if let Ok(ip) = address.parse::<Ipv6Addr>() {
        if let Some(ipv4) = ip.to_ipv4_mapped() {
            return Some(ipv4.to_string());
        }
        return Some(format!("{:x}/64", u128::from(ip) >> 64));
    }
    (!address.is_empty()).then(|| address.to_owned())
}

#[derive(Default)]
pub struct Window {
    started_ms: u64,
    count: usize,
}
impl Window {
    fn take(&mut self, now_ms: u64, period_ms: u64, limit: usize) -> bool {
        if self.count == 0 || now_ms.saturating_sub(self.started_ms) >= period_ms {
            self.started_ms = now_ms;
            self.count = 0;
        }
        if self.count >= limit {
            return false;
        }
        self.count += 1;
        true
    }
    pub fn traffic(&self, now: u64, accepted: bool) -> crate::line::Traffic {
        crate::line::Traffic {
            count: self.count + usize::from(!accepted),
            reset_ms: self.started_ms.saturating_add(1000),
            last_ms: Some(now),
            code: if accepted { crate::line::ABORT.0 } else { 4002 },
        }
    }
    pub fn message(&mut self, now_ms: u64) -> bool {
        self.take(now_ms, 1000, MAX_MESSAGES_PER_SECOND)
    }
}

#[derive(Default)]
pub struct Attempts {
    windows: HashMap<String, Window>,
    next_sweep_ms: u64,
}
impl Attempts {
    pub fn take(&mut self, key: String, now_ms: u64, limit: usize) -> bool {
        if now_ms >= self.next_sweep_ms {
            self.windows.retain(|_, w| now_ms.saturating_sub(w.started_ms) < JOIN_WINDOW_MS);
            self.next_sweep_ms = now_ms.saturating_add(JOIN_WINDOW_MS);
        }
        if self.windows.len() >= MAX_KEYS && !self.windows.contains_key(&key) {
            return false;
        }
        self.windows.entry(key).or_default().take(now_ms, JOIN_WINDOW_MS, limit)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn independent_limits() {
        let mut w = Window::default();
        for _ in 0..240 {
            assert!(w.message(100));
        }
        assert!(!w.message(1099));
        assert!(w.message(1100));
        let mut joins = Attempts::default();
        for _ in 0..30 {
            assert!(joins.take("alice".into(), 0, ACCOUNT_JOINS));
        }
        assert!(!joins.take("alice".into(), 59999, ACCOUNT_JOINS));
        assert!(joins.take("bob".into(), 59999, ACCOUNT_JOINS));
        assert!(joins.take("alice".into(), 60000, ACCOUNT_JOINS));
    }
    #[test]
    fn cookie_and_service_boundaries() {
        let mut h = HeaderMap::new();
        h.insert("cookie", "other=1; gv_session=abc; gv_session=wrong".parse().unwrap());
        assert_eq!(cookie_hash(&h).as_deref(), Some("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"));
        let token = "z".repeat(32);
        assert!(!internal(&h, &token));
        h.insert("x-internal-service-token", token.parse().unwrap());
        assert!(internal(&h, &token));
        assert!(!internal(&h, &"x".repeat(32)));
        h.insert("x-internal-service-token", "short".parse().unwrap());
        assert!(!internal(&h, "short"));
        h.insert("x-forwarded-for", "::ffff:10.0.0.1, 127.0.0.1".parse().unwrap());
        assert_eq!(forwarded(&h).as_deref(), Some("10.0.0.1"));
        h.insert("x-forwarded-for", "2001:db8::5".parse().unwrap());
        let first = forwarded(&h);
        h.insert("x-forwarded-for", "2001:db8::ff".parse().unwrap());
        assert_eq!(first, forwarded(&h));
    }
}

#[test]
fn origin_precedes_cookie_and_matches_exactly() {
    let settings = Settings::read(|k| (k == "CLIENT_ORIGIN").then(|| "http://localhost:5173, https://office.invalid".into())).unwrap();
    let mut headers = HeaderMap::new();
    assert_eq!(authenticate(&headers, &settings), Err(Refusal::access("Origin is not allowed.")));
    headers.insert("origin", "https://office.invalid".parse().unwrap());
    assert_eq!(authenticate(&headers, &settings), Err(Refusal(401, SIGN_IN.into())));
    headers.insert("cookie", "gv_session=valid".parse().unwrap());
    assert!(authenticate(&headers, &settings).is_ok());
    headers.insert("origin", "https://office.invalid.example".parse().unwrap());
    assert_eq!(authenticate(&headers, &settings).unwrap_err().0, 403);
}
