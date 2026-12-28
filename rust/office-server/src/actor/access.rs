//! Access reads are polled alongside ticks. In particular, an owner refresh
//! may wait on the exporter or the database. Membership must be read last.
use super::{Accounts, Pool, Settings, Uuid, database, map, social, time};
use office_server::world::MapOccupants;
use std::time::Duration;
use tokio::sync::oneshot;
pub(super) type Snapshot = oneshot::Sender<oneshot::Sender<MapOccupants>>;

#[derive(Debug)]
pub(super) enum Failure {
    MapUnavailable,
    AccessUnavailable,
}
pub(super) struct Verified {
    pub accounts: Accounts,
    pub owners: Option<social::Owners>,
    pub map: Option<map::Update>,
    pub retry_map: bool,
}
pub(super) struct Read {
    pub office: Uuid,
    pub previous: map::PublicMap,
    pub refresh: bool,
    pub verify: bool,
    pub occupants: Vec<String>,
    pub desks: bool,
    pub hashes: Vec<String>,
    pub extend: bool,
    pub limit: Duration,
}
impl Read {
    pub async fn check(&self, pool: &Pool, settings: &Settings, snapshot: Snapshot) -> Result<Verified, Failure> {
        let result = self.read(pool, settings, snapshot).await;
        if !self.verify || !matches!(result, Err(Failure::MapUnavailable)) {
            return result;
        }
        // An unavailable exporter must not prevent revocation or expire
        // everyone on a healthy database. Never use this for a new grant,
        // admission, return or any action against an unverified map.
        let accounts = time::timeout(self.limit, database::accounts(pool, self.office, &self.hashes, self.extend))
            .await
            .ok()
            .and_then(Result::ok)
            .ok_or(Failure::MapUnavailable)?;
        Ok(Verified { accounts, owners: None, map: None, retry_map: true })
    }
    async fn read(&self, pool: &Pool, settings: &Settings, snapshot: Snapshot) -> Result<Verified, Failure> {
        let deadline = time::Instant::now() + self.limit;
        let office = self.office;
        let versions =
            || async { time::timeout_at(deadline, map::Versions::read(pool, office)).await.ok().and_then(Result::ok).flatten().ok_or(Failure::MapUnavailable) };
        let current = versions().await?;
        let map = if self.refresh || current != self.previous.versions {
            let update = time::timeout_at(deadline, map::refresh(settings, office, self.previous.clone()))
                .await
                .ok()
                .and_then(Result::ok)
                .ok_or(Failure::MapUnavailable)?;
            Some(update)
        } else {
            None
        };
        let expected = map.as_ref().map_or(&self.previous.versions, |m| &m.public.versions).clone();
        let reread_all = map.is_some() && !self.occupants.is_empty();
        let changing = map.is_some();
        let desks = self.desks || changing;
        let mut checked = authorize(deadline, map, async { if desks { social::owners(pool, office).await.map(Some) } else { Ok(None) } }, async {
            let mut accounts = if self.hashes.is_empty() { Accounts::new() } else { database::accounts(pool, office, &self.hashes, self.extend).await? };
            if reread_all {
                accounts.extend(database::accounts(pool, office, &self.occupants, false).await?);
            }
            Ok(accounts)
        })
        .await
        .map_err(|err| if changing { Failure::MapUnavailable } else { err })?;
        // A save can commit between the exporter snapshot and either of
        // the authorization reads. Never combine two different revisions.
        if (desks || checked.map.is_some()) && versions().await? != expected {
            return Err(Failure::MapUnavailable);
        }
        if checked.map.as_ref().is_some_and(map::Update::needs_plan)
            && let Some(mut update) = checked.map.take()
        {
            // Capture live poses after the possibly slow reads. A moving
            // driver must not make every subsequent export stale.
            let (tx, rx) = oneshot::channel();
            snapshot.send(tx).map_err(|_| Failure::MapUnavailable)?;
            let poses = time::timeout_at(deadline, rx).await.ok().and_then(Result::ok).ok_or(Failure::MapUnavailable)?;
            update.prepared = time::timeout_at(deadline, tokio::task::spawn_blocking(move || update.prepared.plan(poses)))
                .await
                .ok()
                .and_then(Result::ok)
                .ok_or(Failure::MapUnavailable)?;
            checked.map = Some(update);
        }
        Ok(checked)
    }
}
async fn authorize(
    deadline: time::Instant,
    map: Option<map::Update>,
    owners: impl Future<Output = database::StoreResult<Option<social::Owners>>>,
    membership: impl Future<Output = database::StoreResult<Accounts>>,
) -> Result<Verified, Failure> {
    let owners = time::timeout_at(deadline, owners).await.ok().and_then(Result::ok).ok_or(Failure::AccessUnavailable)?;
    let accounts = time::timeout_at(deadline, membership).await.ok().and_then(Result::ok).ok_or(Failure::AccessUnavailable)?;
    Ok(Verified { accounts, owners, map, retry_map: false })
}
#[cfg(test)]
mod tests {
    use super::*;
    use crate::{
        line,
        room_tests::{account, join, room},
    };
    use std::cell::Cell;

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
