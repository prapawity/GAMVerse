//! Bounded, ordered role checks. Late replies cannot act on a replacement line.
use super::{Input, Pool, Room, Uuid, now_ms};
use crate::{
    config::QUERY_TIMEOUT,
    database::{self, Accounts},
};
use office_server::world::SpotlightCheck;
use serde_json::json;
use std::collections::{BTreeMap, VecDeque};
use tokio::{task::JoinSet, time::timeout};
const MAX_PENDING_COUNT: usize = 256;
const COMMAND_FAILED: &str = "Spotlight command failed.";
struct Action {
    id: String,
    line: Uuid,
    hash: String,
    check: SpotlightCheck,
    deadline: u64,
    revisions: Vec<(String, u64)>,
}
pub(super) struct Completion {
    action: Action,
    answer: Option<(Accounts, BTreeMap<String, String>)>,
    asked_ms: u64,
}
pub(super) struct Jobs {
    pool: Pool,
    office: Uuid,
    waiting: VecDeque<Action>,
    active: JoinSet<Completion>,
    revisions: BTreeMap<String, u64>,
}
fn error(room: &Room, id: &str, line: Uuid) {
    if let Some(l) = room.seats.get(id).and_then(|s| s.line.as_ref()).filter(|l| l.id == line && !l.gone() && !l.consented()) {
        l.send(&json!({"type":"event","event":"spotlight-error","payload":{"error":COMMAND_FAILED}}));
    }
}
impl Jobs {
    pub fn new(pool: Pool, office: Uuid) -> Self {
        Self { pool, office, waiting: VecDeque::new(), active: JoinSet::new(), revisions: BTreeMap::new() }
    }
    pub fn active(&self) -> bool {
        !self.active.is_empty()
    }
    pub async fn next(&mut self) -> Option<Completion> {
        self.active.join_next().await.and_then(Result::ok)
    }
    pub fn receive(&mut self, room: &mut Room, input: Input, now: u64) -> Option<Input> {
        let name = input.frame["event"].as_str().unwrap_or_default();
        if !matches!(name, "spotlight" | "spotlight-sync") {
            return Some(input);
        }
        let seat = room.seats.get(&input.session).filter(|s| s.line.as_ref().is_some_and(|l| l.id == input.line_id && !l.gone() && !l.consented()))?;
        if name == "spotlight-sync" {
            if let Some(frame) = room.world.spotlight_sync(&input.session)
                && let Some(line) = &seat.line
            {
                line.send(&frame);
            }
            return None;
        }
        let Some(check) = room.world.spotlight_prepare(&input.session, &input.frame["payload"]) else {
            error(room, &input.session, input.line_id);
            return None;
        };
        if self.waiting.len() >= MAX_PENDING_COUNT {
            error(room, &input.session, input.line_id);
            return None;
        }
        let revisions = check.users.iter().map(|u| (u.clone(), *self.revisions.entry(u.clone()).or_default())).collect();
        self.waiting.push_back(Action {
            id: input.session,
            line: input.line_id,
            hash: seat.hash.clone(),
            check,
            revisions,
            deadline: now.saturating_add(QUERY_TIMEOUT.as_millis() as u64),
        });
        None
    }
    pub fn recheck(&mut self, room: &mut Room, user: &str) {
        if let Some(revision) = self.revisions.get_mut(user) {
            *revision = revision.wrapping_add(1);
        }
        self.waiting.retain(|a| {
            let keep = !a.check.users.iter().any(|u| u == user);
            if !keep {
                error(room, &a.id, a.line);
            }
            keep
        });
    }
    pub fn pump(&mut self, room: &mut Room) {
        if self.active() {
            return;
        }
        // Revisions fence only jobs which have already captured one.
        // At most the bounded queue and one running job can hold a name.
        self.revisions.retain(|name, _| self.waiting.iter().any(|a| a.check.users.contains(name)));
        let Some(action) = self.waiting.pop_front() else { return };
        let now = now_ms();
        if now >= action.deadline {
            error(room, &action.id, action.line);
            return;
        }
        let pool = self.pool.clone();
        let office = self.office;
        self.active.spawn(async move {
            let read = async {
                let accounts = database::accounts(&pool, office, std::slice::from_ref(&action.hash), false).await?;
                // Both ordinary office roles must describe one revision. Platform
                // maintainers need an actual office role, as in getOfficeRole.
                let db = pool.get().await?;
                let rows = db
                    .query(
                        "SELECT person.username, CASE WHEN o.owner_username=person.username THEN 'owner' ELSE m.role END
                     FROM unnest($2::text[]) AS person(username)
                     JOIN app_offices o ON o.id=$1 AND o.archived_at IS NULL
                     LEFT JOIN app_office_memberships m ON m.office_id=o.id AND m.username=person.username",
                        &[&office, &action.check.users],
                    )
                    .await?;
                let mut roles = BTreeMap::new();
                for row in rows {
                    if let Some(role) = row.try_get::<_, Option<String>>(1)? {
                        roles.insert(row.try_get::<_, String>(0)?, role);
                    }
                }
                Ok::<_, Box<dyn std::error::Error + Send + Sync>>((accounts, roles))
            };
            let remaining = std::time::Duration::from_millis(action.deadline.saturating_sub(now_ms()));
            let answer = timeout(remaining, read).await.ok().and_then(Result::ok);
            Completion { action, answer, asked_ms: now }
        });
    }
    pub fn apply(&mut self, room: &mut Room, done: Option<Completion>) {
        let Some(Completion { action, answer, asked_ms }) = done else { return };
        if action.revisions.iter().any(|(u, r)| self.revisions.get(u).copied().unwrap_or(0) != *r) {
            error(room, &action.id, action.line);
            return;
        }
        let Some((accounts, roles)) = answer else {
            error(room, &action.id, action.line);
            return;
        };
        if !room
            .seats
            .get(&action.id)
            .is_some_and(|s| s.hash == action.hash && s.line.as_ref().is_some_and(|l| l.id == action.line && !l.gone() && !l.consented()))
        {
            return;
        }
        let user = room.seats.get(&action.id).map(|s| s.user.clone());
        room.recheck(user.as_deref(), &accounts, asked_ms);
        let Some(seat) = room.seats.get(&action.id) else { return };
        if seat.checked_ms > asked_ms && seat.role != "maintainer" && roles.get(&seat.user) != Some(&seat.role) {
            error(room, &action.id, action.line);
            return;
        }
        let stop = room.world.spotlight_stop_pending(&action.check);
        if now_ms() >= action.deadline || !room.world.spotlight_apply(&action.id, action.check, &roles, room.epoch_ms.saturating_add(now_ms())) {
            error(room, &action.id, action.line);
        } else if let Some(index) = stop {
            room.world.spotlight_stop_reply(&action.id, action.line, index);
        }
        room.broadcast();
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    use crate::{
        line::Receiver,
        room_tests::{account, join, room},
    };
    use office_server::protocol::decode_server;
    fn jobs(room: &Room) -> Jobs {
        let manager = deadpool_postgres::Manager::new(tokio_postgres::Config::new(), tokio_postgres::NoTls);
        Jobs::new(Pool::builder(manager).runtime(deadpool_postgres::Runtime::Tokio1).build().unwrap(), room.office)
    }
    fn input(id: &str, line: Uuid) -> Input {
        Input { session: id.into(), line_id: line, frame: json!({"event":"spotlight","payload":{"action":"request","targetUsername":"target"}}) }
    }
    fn errors(rx: &mut Receiver) -> usize {
        std::iter::from_fn(|| rx.packets.try_recv().ok()).filter_map(|p| decode_server(&p.bytes)).filter(|f| f["event"] == "spotlight-error").count()
    }
    fn done(action: Action) -> Completion {
        let accounts = [(action.hash.clone(), account("alice", Some("admin")))].into_iter().collect();
        let roles = [("alice".into(), "admin".into()), ("target".into(), "user".into())].into_iter().collect();
        Completion { action, answer: Some((accounts, roles)), asked_ms: now_ms() }
    }
    #[test]
    fn queue_is_bounded_and_every_refused_command_gets_the_reference_error() {
        let (mut room, _records) = room();
        let (id, mut rx, _, line) = join(&mut room, "alice");
        let mut jobs = jobs(&room);
        for _ in 0..=MAX_PENDING_COUNT {
            assert!(jobs.receive(&mut room, input(&id, line), now_ms()).is_none());
        }
        assert_eq!(jobs.waiting.len(), MAX_PENDING_COUNT);
        assert_eq!(errors(&mut rx), 1);
        jobs.recheck(&mut room, "target");
        assert!(jobs.waiting.is_empty());
        assert_eq!(errors(&mut rx), MAX_PENDING_COUNT);
    }
    #[test]
    fn role_change_drop_takeover_and_timeout_cannot_apply_a_late_role_read() {
        for reason in ["recheck", "drop", "takeover", "timeout"] {
            let (mut room, _records) = room();
            let (id, mut rx, _, line) = join(&mut room, "alice");
            let mut jobs = jobs(&room);
            jobs.receive(&mut room, input(&id, line), now_ms());
            let mut action = jobs.waiting.pop_front().unwrap();
            match reason {
                "recheck" => jobs.recheck(&mut room, "target"),
                "drop" => room.world.drop_input(&id),
                "takeover" => {
                    let _ = join(&mut room, "alice");
                }
                "timeout" => action.deadline = 0,
                _ => unreachable!(),
            }
            jobs.apply(&mut room, Some(done(action)));
            assert!(room.world.spotlight_sync(&id).is_none_or(|f| f["payload"]["outgoing"].as_array().is_none_or(|a| a.is_empty())), "{reason}");
            if reason != "takeover" {
                assert_eq!(errors(&mut rx), 1, "{reason}");
            }
        }
    }
    #[test]
    fn a_newer_demotion_wins_over_an_in_flight_admin_read() {
        let (mut room, _records) = room();
        let (id, mut rx, _, line) = join(&mut room, "alice");
        let mut jobs = jobs(&room);
        jobs.receive(&mut room, input(&id, line), now_ms());
        let action = jobs.waiting.pop_front().unwrap();
        let result = done(action);
        room.seats.get_mut(&id).unwrap().checked_ms = result.asked_ms + 1;
        jobs.apply(&mut room, Some(result));
        assert_eq!(errors(&mut rx), 1);
        assert_eq!(room.world.spotlight_sync(&id).unwrap()["payload"]["outgoing"], json!([]));
    }
    #[test]
    fn failed_database_answer_returns_the_reference_status_without_mutating_consent() {
        let (mut room, _records) = room();
        let (id, mut rx, _, line) = join(&mut room, "alice");
        let mut jobs = jobs(&room);
        jobs.receive(&mut room, input(&id, line), now_ms());
        let action = jobs.waiting.pop_front().unwrap();
        jobs.apply(&mut room, Some(Completion { action, answer: None, asked_ms: now_ms() }));
        assert_eq!(errors(&mut rx), 1);
        assert_eq!(room.world.spotlight_sync(&id).unwrap()["payload"], json!({"incoming":[],"outgoing":[]}));
    }
}
