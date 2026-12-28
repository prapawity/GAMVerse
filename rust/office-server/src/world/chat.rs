//! Typed chat routing and reference text/rate rules. Persistence belongs to the actor worker.
use super::World;
use std::collections::BTreeMap;

pub const CHAT_MIN_INTERVAL_MS: u64 = 500;
pub const CHAT_BURST_WINDOW_MS: u64 = 5_000;
pub const CHAT_BURST_CAP: usize = 5;

fn js_whitespace(c: char) -> bool {
    matches!(c, '\u{9}'..='\u{d}' | '\u{20}' | '\u{a0}' | '\u{1680}' | '\u{2000}'..='\u{200a}' | '\u{2028}' | '\u{2029}' | '\u{202f}' | '\u{205f}' | '\u{3000}' | '\u{feff}')
}
pub fn normalize(text: &str) -> String {
    text.replace("\r\n", "\n")
        .replace('\r', "\n")
        .chars()
        .filter(|c| !matches!(c, '\u{0}'..='\u{8}' | '\u{b}' | '\u{c}' | '\u{e}'..='\u{1f}' | '\u{7f}'))
        .collect::<String>()
        .trim_matches(js_whitespace)
        .to_owned()
}
#[derive(Default)]
pub struct RateLimiter(BTreeMap<String, Vec<u64>>);
impl RateLimiter {
    pub fn accept(&mut self, user: &str, now: u64) -> bool {
        self.0.retain(|_, times| times.last().is_some_and(|last| now.saturating_sub(*last) < CHAT_BURST_WINDOW_MS));
        let times = self.0.entry(user.into()).or_default();
        times.retain(|at| now.saturating_sub(*at) < CHAT_BURST_WINDOW_MS);
        if times.last().is_some_and(|last| now.saturating_sub(*last) < CHAT_MIN_INTERVAL_MS) || times.len() >= CHAT_BURST_CAP {
            return false;
        }
        times.push(now);
        true
    }
}
#[derive(Clone, PartialEq, Eq)]
enum Channel<'a> {
    Solo(&'a str),
    Zone(&'a str),
    Proximity(&'a str),
}
impl World {
    fn chat_channel<'a>(&'a self, id: &'a str) -> Channel<'a> {
        let Some(person) = self.people.get(id) else { return Channel::Solo(id) };
        if let Some(zone) = &person.zone_id {
            return if self.may_hear(id, zone) { Channel::Zone(zone) } else { Channel::Solo(id) };
        }
        self.talk
            .groups
            .iter()
            .find(|g| g.kind == "proximity" && g.members.iter().any(|m| m.session_id == id))
            .map_or(Channel::Solo(id), |g| Channel::Proximity(&g.id))
    }
    pub fn chat_recipients(&self, scope: &str, sender: &str, target: Option<&str>) -> Vec<String> {
        let Some(person) = self.people.get(sender).filter(|p| p.online()) else { return vec![] };
        let channel = self.chat_channel(sender);
        self.people
            .iter()
            .filter(|(id, p)| {
                p.online()
                    && match scope {
                        "office" => true,
                        "dm" => p.profile.username == person.profile.username || Some(p.profile.username.as_str()) == target,
                        "nearby" => self.chat_channel(id) == channel,
                        _ => false,
                    }
            })
            .map(|(id, _)| id.clone())
            .collect()
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn reference_corpus() {
        let cases: serde_json::Value = serde_json::from_str(include_str!("../../tests/chat.json")).unwrap();
        for case in cases["text"].as_array().unwrap() {
            assert_eq!(normalize(case["input"].as_str().unwrap()), case["output"].as_str().unwrap());
        }
        for case in cases["rates"].as_array().unwrap() {
            let mut rate = RateLimiter::default();
            for row in case.as_array().unwrap() {
                assert_eq!(rate.accept(row["user"].as_str().unwrap(), row["at"].as_u64().unwrap()), row["accepted"].as_bool().unwrap());
            }
        }
    }
    #[test]
    fn routing_obeys_current_zone_and_online_state() {
        let mut world = super::super::tests::world();
        for (id, x, z) in [("alice", 12., 0.), ("bob", 12., 1.), ("other", -20., 0.)] {
            super::super::tests::join(&mut world, id, x, z);
            world.bind_voice(id, id, 0);
        }
        world.refresh_voice(50);
        assert_eq!(world.chat_recipients("nearby", "alice", None), ["alice", "bob"]);
        assert_eq!(world.chat_recipients("dm", "alice", Some("other")), ["alice", "other"]);
        world.access.zones.get_mut("meeting").unwrap().locked = true;
        assert_eq!(world.chat_recipients("nearby", "alice", None), ["alice"]);
        assert_eq!(world.chat_recipients("nearby", "bob", None), ["bob"]);
        world.away("bob");
        assert_eq!(world.chat_recipients("office", "alice", None), ["alice", "other"]);
        world.remove("alice");
        assert!(world.chat_recipients("office", "alice", None).is_empty());
    }
}
