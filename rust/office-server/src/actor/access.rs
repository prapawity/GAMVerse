//! Access reads are polled alongside ticks. In particular, an owner refresh
//! may wait on the exporter or the database. Membership must be read last.
use super::{Accounts, Pool, Room, Settings, Uuid, database, map, social, time};
use std::time::Duration;
#[derive(Debug)]
pub(super) enum Failure {
    MapUnavailable,
    StaleMap,
    AccessUnavailable,
}
pub(super) struct Verified {
    pub accounts: Accounts,
    pub owners: Option<social::Owners>,
    pub map: Option<map::PublicMap>,
}
pub(super) struct Read {
    pub office: Uuid,
    pub versions: map::Versions,
    pub sequence: u64,
    pub desks: bool,
    pub hashes: Vec<String>,
    pub extend: bool,
    pub limit: Duration,
}
impl Read {
    pub async fn check(&self, pool: &Pool, settings: &Settings) -> Result<Verified, Failure> {
        let deadline = time::Instant::now() + self.limit;
        let office = self.office;
        let current = time::timeout_at(deadline, map::Versions::read(pool, office))
            .await
            .ok()
            .and_then(Result::ok)
            .ok_or(Failure::MapUnavailable)?
            .filter(|v| self.versions.same_geometry(v))
            .ok_or(Failure::StaleMap)?;
        let map = if self.versions == current {
            None
        } else {
            let (next, _) = time::timeout_at(deadline, map::load(settings, office, self.sequence.saturating_add(1)))
                .await
                .ok()
                .and_then(Result::ok)
                .ok_or(Failure::MapUnavailable)?;
            if next.versions != current {
                return Err(Failure::MapUnavailable);
            }
            Some(next)
        };
        authorize(
            deadline,
            map,
            async { if self.desks { social::owners(pool, office).await.map(Some) } else { Ok(None) } },
            database::accounts(pool, office, &self.hashes, self.extend),
        )
        .await
    }
}
async fn authorize(
    deadline: time::Instant,
    map: Option<map::PublicMap>,
    owners: impl Future<Output = database::StoreResult<Option<social::Owners>>>,
    membership: impl Future<Output = database::StoreResult<Accounts>>,
) -> Result<Verified, Failure> {
    let owners = time::timeout_at(deadline, owners).await.ok().and_then(Result::ok).ok_or(Failure::AccessUnavailable)?;
    let accounts = time::timeout_at(deadline, membership).await.ok().and_then(Result::ok).ok_or(Failure::AccessUnavailable)?;
    Ok(Verified { accounts, owners, map })
}
pub(super) fn replace_map(room: &mut Room, map: map::PublicMap) {
    room.map = map;
    for seat in room.seats.values() {
        if let Some(line) = &seat.line {
            line.bytes(if seat.by_http { room.map.revision.clone() } else { room.map.event.clone() });
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{
        line,
        room_tests::{account, join, room},
    };
    use std::cell::Cell;
    use tokio::sync::oneshot;
    #[tokio::test]
    async fn a_slow_desk_read_cannot_restore_the_callers_old_role_or_a_removed_guest() {
        let (mut office, _records) = room();
        let (id, alice, _, _) = join(&mut office, "alice");
        let (_, bob, _, _) = join(&mut office, "bob");
        let current = Cell::new(false);
        let (release, hold) = oneshot::channel();
        let read = authorize(
            time::Instant::now() + Duration::from_secs(1),
            None,
            async {
                hold.await?;
                Ok(Some(social::Owners::new()))
            },
            async {
                let mut accounts = Accounts::new();
                accounts.insert("alice".into(), account("alice", Some(if current.get() { "admin" } else { "user" })));
                accounts.insert("bob".into(), account("bob", if current.get() { None } else { Some("user") }));
                Ok(accounts)
            },
        );
        tokio::pin!(read);
        tokio::select! {
            _=&mut read=>panic!("authorization completed before the owner read"),
            _=tokio::task::yield_now()=>{}
        }
        office.tick(50);
        current.set(true);
        release.send(()).unwrap();
        let checked = read.await.unwrap();
        office.recheck(None, &checked.accounts, 50);
        assert_eq!(office.seats[&id].role, "admin");
        assert_eq!(*alice.close.borrow(), None);
        assert_eq!(*bob.close.borrow(), Some(line::REVOKED));
        assert_eq!(office.seats.len(), 1);
    }
    #[tokio::test]
    async fn an_unanswered_storage_read_fails_closed_at_the_same_deadline() {
        for stall_owner in [true, false] {
            let result = authorize(
                time::Instant::now() + Duration::from_millis(5),
                None,
                async { if stall_owner { std::future::pending().await } else { Ok(None) } },
                std::future::pending(),
            )
            .await;
            assert!(matches!(result, Err(Failure::AccessUnavailable)));
        }
    }
}
