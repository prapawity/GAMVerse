//! Non-blocking commands share the same dispatch and invalidation paths both
//! while the room is idle and while an admission or map read is in flight.
use super::{Command, Input, Pool, Room, Uuid, chat, desks, now_ms, signals, social, spotlight};
use tokio::task::JoinError;

pub(super) struct Actions {
    chat: chat::Commands,
    pub signals: signals::Commands,
    spotlight: spotlight::Jobs,
    pub desks: desks::Commands,
    pub pending: social::Queue,
}
pub(super) enum Completed {
    Chat(Option<Result<chat::Completion, JoinError>>),
    Signal(Option<Result<signals::Completion, JoinError>>),
    Spotlight(Option<spotlight::Completion>),
    Desk(Option<Result<desks::Completion, JoinError>>),
}

impl Actions {
    pub fn new(pool: &Pool, office: Uuid) -> Self {
        Self {
            chat: chat::Commands::new(pool.clone(), office),
            signals: signals::Commands::new(pool.clone(), office),
            spotlight: spotlight::Jobs::new(pool.clone(), office),
            desks: desks::Commands::new(pool.clone(), office),
            pending: social::Queue::default(),
        }
    }

    pub fn receive(&mut self, room: &mut Room, input: Input) {
        let now = now_ms();
        let Some(input) = self.signals.receive(room, input, now) else { return };
        let Some(input) = self.chat.receive(room, input, now) else { return };
        let Some(input) = self.spotlight.receive(room, input, now) else { return };
        let Some(input) = self.desks.receive(room, input, now) else { return };
        self.pending.receive(room, input, now);
    }

    pub fn invalidate(&mut self, room: &mut Room, command: &Command) {
        if let Command::Check(user, _) | Command::Kick(user, _) = command {
            self.desks.recheck(room, user);
            self.chat.recheck(room, user);
            self.spotlight.recheck(room, user);
            self.signals.recheck(room, user);
        }
    }

    pub fn opening_user<'a>(room: &'a Room, open: &'a super::Opening) -> Option<&'a str> {
        open.username.as_deref().or_else(|| room.seats.get(open.frame["sessionId"].as_str()?).map(|s| s.user.as_str()))
    }

    // Preserve the per-user ordering between availability saves and loads.
    // Never let a slow save hold up a different member or a revocation.
    pub fn waiting(&self, room: &Room, command: &Command) -> bool {
        let Command::Enter(open, reply) = command else {
            return false;
        };
        let user = Self::opening_user(room, open);
        !reply.is_closed() && user.is_some_and(|u| self.signals.status_pending_for(u))
    }
    pub fn pump(&mut self, room: &mut Room) {
        self.pending.expire(room, now_ms());
        self.chat.pump(room);
        self.spotlight.pump(room);
        self.signals.pump(room);
        self.desks.pump(room);
    }
    pub async fn next(&mut self) -> Completed {
        tokio::select! {
            r=self.chat.next(), if self.chat.active()=>Completed::Chat(r),
            r=self.spotlight.next(), if self.spotlight.active()=>Completed::Spotlight(r),
            r=self.signals.next(), if self.signals.active()=>Completed::Signal(r),
            r=self.desks.next(), if self.desks.active()=>Completed::Desk(r),
            else=>std::future::pending().await,
        }
    }
    pub fn apply(&mut self, room: &mut Room, done: Completed) {
        match done {
            Completed::Chat(r) => self.chat.apply(room, r),
            Completed::Spotlight(r) => self.spotlight.apply(room, r),
            Completed::Signal(r) => self.signals.apply(room, r),
            Completed::Desk(r) => self.desks.apply(room, r),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{
        config::Settings,
        room_tests::{join, room},
    };
    use office_server::protocol::decode_server;
    use tokio::sync::oneshot;

    #[test]
    fn booking_notices_follow_the_active_line_for_the_named_account_only() {
        let (mut room, _records) = room();
        let (_id, mut first, _, _) = join(&mut room, "alice");
        let (_, mut other, _, _) = join(&mut room, "bob");
        let send = |room: &mut Room| {
            let (reply, mut response) = oneshot::channel();
            let result = super::super::begin(
                room,
                Command::Bookings("alice".into(), reply),
                &mut Default::default(),
                &mut Default::default(),
                &Settings::read(|_| None).unwrap(),
            );
            assert!(matches!(result, Ok(None)));
            assert!(response.try_recv().is_ok());
        };
        let count = |rx: &mut crate::line::Receiver| {
            std::iter::from_fn(|| rx.packets.try_recv().ok())
                .filter_map(|p| decode_server(&p.bytes))
                .filter(|f| f["event"] == "booking-notices" && f["payload"] == serde_json::json!({}))
                .count()
        };
        send(&mut room);
        assert_eq!(count(&mut first), 1);
        let (id, mut next, _, _) = join(&mut room, "alice");
        send(&mut room);
        assert_eq!(count(&mut next), 1);
        room.remove(&id, crate::line::SIGNED_OUT);
        send(&mut room);
        assert_eq!((count(&mut first), count(&mut next), count(&mut other)), (0, 0, 0));
    }
}
