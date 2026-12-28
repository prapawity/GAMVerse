use super::*;
use crate::{actor::Command, config::QUERY_TIMEOUT, database::StoreResult, directory::Directory};
use tokio::{
    sync::oneshot,
    time::{MissedTickBehavior, timeout},
};
pub(super) const EMPTY_ROOM_WATCH_MS: u64 = 12 * 60_000;
const AUDIENCE_INTERVAL_MS: u64 = 3_000;
const VOICE_LOOK_MS: u64 = 10_000;
const CONTROL_LIMIT: Duration = Duration::from_secs(2);
pub(super) fn start(media: Arc<Media>, directory: Directory, mut stop: watch::Receiver<bool>) {
    tokio::spawn(async move {
        let mut interval = tokio::time::interval(Duration::from_millis(AUDIENCE_INTERVAL_MS));
        interval.set_missed_tick_behavior(MissedTickBehavior::Skip);
        let mut next_look_ms = 0;
        let mut next_counts_ms = unix_ms() + 60_000;
        let mut gaps = JoinGaps::default();
        let mut removals = BTreeMap::<(String, String), u64>::new();
        loop {
            tokio::select! {_ =stop.wait_for(|s|*s)=>break,_=interval.tick()=>{}}
            if unix_ms() >= next_look_ms {
                media.look().await;
                next_look_ms = unix_ms() + VOICE_LOOK_MS;
            }
            if unix_ms() >= next_counts_ms {
                next_counts_ms = unix_ms() + 60_000;
                if let Some(base) = &media.metrics_url {
                    let url = format!("{}/metrics", base.trim_end_matches('/'));
                    let result = timeout(REQUEST_TIMEOUT, async {
                        let _permit = media.permits.acquire().await.ok()?;
                        let response = media.client.get(url).send().await.ok()?.error_for_status().ok()?;
                        response.text().await.ok()
                    })
                    .await
                    .ok()
                    .flatten();
                    if let Some(text) = result {
                        let (tried, worked) = join_counts(&text);
                        if let Some(people) = gaps.read(tried, worked, unix_ms()) {
                            crate::log("info", "voice.join.gap", json!({"people":people}));
                        }
                    }
                }
            }
            if !media.configured() {
                continue;
            }
            tokio::select! {
                _=stop.wait_for(|s|*s)=>break,
                result=audience(&media,&directory,&mut removals)=>{
                    if result.is_err(){crate::log("error","media.audience.check.failed",json!({}));}
                }
            }
        }
    });
}
async fn audience(media: &Arc<Media>, directory: &Directory, removals: &mut BTreeMap<(String, String), u64>) -> StoreResult<()> {
    let names: Vec<String> = media.watched.lock().map(|m| m.keys().cloned().collect()).unwrap_or_default();
    if names.is_empty() {
        return Ok(());
    }
    let occupancy = media.rpc("ListRooms", json!({"names":names}), json!({"roomList":true})).await?;
    let occupied: Vec<String> = occupancy["rooms"]
        .as_array()
        .into_iter()
        .flatten()
        .filter(|r| r["numParticipants"].as_u64().unwrap_or(0) > 0)
        .filter_map(|r| r["name"].as_str().filter(|name| names.iter().any(|known| known == name)).map(String::from))
        .collect();
    if let Ok(mut watched) = media.watched.lock() {
        for name in &occupied {
            if watched.contains_key(name) {
                watched.insert(name.clone(), unix_ms() + EMPTY_ROOM_WATCH_MS);
            }
        }
        watched.retain(|_, until| *until > unix_ms());
        removals.retain(|(name, _), _| watched.contains_key(name));
    }
    let mut listing = tokio::task::JoinSet::new();
    for name in occupied {
        let service = media.clone();
        listing.spawn(async move {
            let result = service.rpc("ListParticipants", json!({"room":name}), json!({"roomAdmin":true,"room":name})).await;
            (name, result)
        });
    }
    let mut present = Vec::new();
    let mut failed = false;
    while let Some(result) = listing.join_next().await {
        match result {
            Ok((name, Ok(result))) => present.push((name, result)),
            _ => failed = true,
        }
    }
    // Membership is obtained after listing, so a newly admitted person stays.
    let Some(rooms) = directory.offices(None).await else { return Ok(()) };
    let mut allowed = BTreeMap::<String, Vec<String>>::new();
    for room in rooms {
        let (tx, rx) = oneshot::channel();
        if room.controls.try_send(Command::Audiences(tx)).is_err() {
            return Ok(());
        }
        let Ok(Ok(current)) = timeout(CONTROL_LIMIT, rx).await else { return Ok(()) };
        allowed.extend(current);
    }
    let mut deleting = tokio::task::JoinSet::new();
    for (name, result) in present {
        let strangers: Vec<String> = result["participants"]
            .as_array()
            .into_iter()
            .flatten()
            .filter_map(|p| p["identity"].as_str())
            .filter(|id| !allowed.get(&name).is_some_and(|ids| ids.iter().any(|a| a == id)))
            .map(String::from)
            .collect();
        if strangers.is_empty() {
            continue;
        }
        let service = media.clone();
        deleting.spawn(async move {
            let ok = service.remove(&name, &strangers).await;
            (name, strangers, ok)
        });
    }
    while let Some(result) = deleting.join_next().await {
        match result {
            Ok((name, ids, true)) => {
                for id in ids {
                    let count = removals.entry((name.clone(), id.clone())).or_default();
                    *count += 1;
                    if *count == 3 {
                        crate::log("error", "media.stranger.returns", json!({"roomName":name,"identity":id}));
                    }
                }
            }
            _ => failed = true,
        }
    }
    if failed { Err("Media audience check failed.".into()) } else { Ok(()) }
}
// Isolated from the actor and serialized per media service. Access is always
// read from PostgreSQL after listing LiveKit and never inferred from a ticket.
impl Media {
    pub fn begin_removal(self: &Arc<Self>, pool: Option<deadpool_postgres::Pool>, office: Option<uuid::Uuid>) {
        use std::sync::atomic::Ordering;
        if !self.configured() {
            return;
        }
        let Some(pool) = pool else { return };
        let launch = {
            let Ok(mut pending) = self.removals.lock() else { return };
            // A flooded control queue collapses into one database-backed office scan.
            let key = if pending.len() >= 1024 { None } else { office };
            pending.insert(key, unix_ms() + 30_000);
            !self.removal_running.swap(true, Ordering::AcqRel)
        };
        self.removal_wake.notify_one();
        if !launch {
            return;
        }
        let media = self.clone();
        tokio::spawn(async move {
            let mut failing = false;
            loop {
                let offices = {
                    let Ok(mut pending) = media.removals.lock() else {
                        media.removal_running.store(false, Ordering::Release);
                        break;
                    };
                    pending.retain(|_, until| *until > unix_ms());
                    if pending.is_empty() {
                        media.removal_running.store(false, Ordering::Release);
                        break;
                    }
                    if pending.contains_key(&None) { vec![None] } else { pending.keys().copied().collect::<Vec<_>>() }
                };
                for office in offices {
                    let result = remove_without_access(&media, &pool, office).await;
                    if result.is_err() && !failing {
                        crate::log("error", "voice.removal.failed", json!({}));
                    }
                    failing = result.is_err();
                }
                // A removal committed during the scan gets an immediate fresh read.
                tokio::select! {
                    _=media.removal_wake.notified()=>{},
                    _=tokio::time::sleep(Duration::from_secs(1))=>{},
                }
            }
        });
    }
}
fn office_of_room(name: &str) -> Option<uuid::Uuid> {
    let rest = name.strip_prefix("office-")?;
    let id = rest.get(..36)?;
    if rest.get(36..37)? != "-" {
        return None;
    }
    crate::config::office_id(id)
}
fn identity_parts(identity: &str) -> Option<(&str, &str)> {
    let (user, mark) = identity.rsplit_once('-')?;
    (!user.is_empty() && mark.len() == 16 && mark.bytes().all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b))).then_some((user, mark))
}
async fn remove_without_access(media: &Arc<Media>, pool: &deadpool_postgres::Pool, office: Option<uuid::Uuid>) -> StoreResult<()> {
    let rooms = media.rpc("ListRooms", json!({}), json!({"roomList":true})).await?;
    let mut listing = tokio::task::JoinSet::new();
    for room in rooms["rooms"].as_array().into_iter().flatten() {
        let Some(name) = room["name"].as_str() else { continue };
        let Some(id) = office_of_room(name).filter(|id| office.is_none_or(|wanted| *id == wanted)) else { continue };
        let name = name.to_owned();
        let service = media.clone();
        listing.spawn(async move {
            let result = service.rpc("ListParticipants", json!({"room":name}), json!({"roomAdmin":true,"room":name})).await;
            (id, name, result)
        });
    }
    let mut present = Vec::new();
    let mut failed = false;
    while let Some(result) = listing.join_next().await {
        match result {
            Ok((office, room, Ok(result))) => {
                for identity in result["participants"].as_array().into_iter().flatten().filter_map(|p| p["identity"].as_str()) {
                    if let Some((user, mark)) = identity_parts(identity) {
                        present.push((office, room.clone(), identity.to_owned(), user.to_owned(), mark.to_owned()));
                    }
                }
            }
            _ => failed = true,
        }
    }
    if present.is_empty() {
        return if failed { Err("Voice listing failed.".into()) } else { Ok(()) };
    }
    let strangers=timeout(QUERY_TIMEOUT,async{
        let db=pool.get().await?;
        let offices:Vec<uuid::Uuid>=present.iter().map(|p|p.0).collect();let users:Vec<String>=present.iter().map(|p|p.3.clone()).collect();let marks:Vec<String>=present.iter().map(|p|p.4.clone()).collect();
        let known=db.query("SELECT id FROM app_offices WHERE id=ANY($1::uuid[])",&[&offices]).await?;
        let known:Vec<uuid::Uuid>=known.iter().map(|r|r.try_get(0)).collect::<Result<_,_>>()?;
        let rows=db.query("SELECT o.id,u.username,left(s.token_hash,16) FROM app_users u JOIN app_sessions s USING(username) JOIN app_offices o ON o.id=ANY($1::uuid[]) AND o.archived_at IS NULL LEFT JOIN app_office_memberships m ON m.office_id=o.id AND m.username=u.username WHERE u.username=ANY($2::text[]) AND left(s.token_hash,16)=ANY($3::text[]) AND s.revoked_at IS NULL AND s.expires_at>now() AND u.suspended_at IS NULL AND (u.is_maintainer OR o.owner_username=u.username OR m.role IS NOT NULL)",&[&offices,&users,&marks]).await?;
        let allowed:Vec<(uuid::Uuid,String,String)>=rows.iter().map(|r|Ok((r.try_get(0)?,r.try_get(1)?,r.try_get(2)?))).collect::<Result<_,tokio_postgres::Error>>()?;
        Ok::<_,Box<dyn std::error::Error+Send+Sync>>(present.into_iter().filter(|p|known.contains(&p.0)&&!allowed.contains(&(p.0,p.3.clone(),p.4.clone()))).collect::<Vec<_>>())
    }).await??;
    let mut grouped = BTreeMap::<String, Vec<String>>::new();
    for (_, room, id, _, _) in strangers {
        grouped.entry(room).or_default().push(id);
    }
    let mut removing = tokio::task::JoinSet::new();
    for (room, ids) in grouped {
        let service = media.clone();
        removing.spawn(async move { service.end_access(&room, &ids).await });
    }
    while let Some(result) = removing.join_next().await {
        if !matches!(result, Ok(true)) {
            failed = true
        }
    }
    if failed { Err("Voice removal failed.".into()) } else { Ok(()) }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn unknown_rooms_and_foreign_identities_are_never_removed() {
        assert!(office_of_room("check-0123").is_none());
        assert!(office_of_room("office-abcdef00-0000-4000-8000-000000000001-zone-aa").is_some());
        assert_eq!(identity_parts("alice-0123456789abcdef"), Some(("alice", "0123456789abcdef")));
        assert!(identity_parts("alice-0123").is_none());
    }
}

#[derive(Default)]
struct JoinGaps {
    looks: Vec<(u64, u64, u64)>,
}
impl JoinGaps {
    fn read(&mut self, tried: u64, worked: u64, now: u64) -> Option<u64> {
        if self.looks.last().is_some_and(|(_, t, w)| tried < *t || worked < *w) {
            self.looks.clear();
        }
        self.looks.retain(|(at, _, _)| now.saturating_sub(*at) <= 600_000);
        self.looks.push((now, tried, worked));
        let first = *self.looks.first()?;
        let previous = self.looks.get(self.looks.len().saturating_sub(2)).copied().unwrap_or(first);
        let gap = previous.1.saturating_sub(first.1).saturating_sub(worked.saturating_sub(first.2));
        if gap < 5 {
            None
        } else {
            self.looks = vec![(now, tried, worked)];
            Some(gap)
        }
    }
}
fn join_counts(metrics: &str) -> (u64, u64) {
    let (mut tried, mut worked) = (0, 0);
    for line in metrics.lines() {
        let Some(line) = line.strip_prefix("livekit_participant_join_total{") else { continue };
        let Some((labels, value)) = line.split_once("} ") else { continue };
        let Ok(value) = value.parse::<u64>() else { continue };
        if labels.split(',').any(|s| s == "state=\"rtc_init\"") {
            tried += value
        } else if labels.split(',').any(|s| s == "state=\"rtc_active\"") {
            worked += value
        }
    }
    (tried, worked)
}

#[cfg(test)]
mod cleanup_tests {
    use super::*;
    #[tokio::test]
    async fn repeated_access_changes_coalesce_and_finished_watchers_stop() {
        let settings = crate::config::Settings::read(|key| match key {
            "PGHOST" => Some("127.0.0.1".into()),
            "LIVEKIT_URL" => Some("wss://fixture.test".into()),
            "LIVEKIT_API_KEY" => Some("fixture-key".into()),
            "LIVEKIT_API_SECRET" => Some("fixture-signing-secret-for-parity".into()),
            _ => None,
        })
        .unwrap();
        let pool = crate::database::pool(&settings).unwrap();
        let media = settings.media;
        *media.mock.lock().unwrap() = Some(MockTransport {
            replies: (0..4).map(|_| (200, b"{\"rooms\":[]}".to_vec())).collect(),
            delay: Duration::from_millis(20),
            ..Default::default()
        });
        let office = Some(uuid::Uuid::new_v4());
        for _ in 0..100 {
            media.begin_removal(pool.clone(), office);
        }
        assert_eq!(media.removals.lock().unwrap().len(), 1);
        tokio::time::sleep(Duration::from_millis(100)).await;
        assert!(media.mock.lock().unwrap().as_ref().unwrap().requests.len() <= 2);
        for until in media.removals.lock().unwrap().values_mut() {
            *until = 0;
        }
        media.removal_wake.notify_one();
        tokio::time::sleep(Duration::from_millis(20)).await;
        assert!(!media.removal_running.load(std::sync::atomic::Ordering::Acquire));
        assert!(media.removals.lock().unwrap().is_empty());
    }
    #[test]
    fn join_counter_gap_resets_after_recovery_and_restart() {
        let counts = join_counts(
            "livekit_participant_join_total{node=\"a\",state=\"rtc_init\"} 7\nlivekit_participant_join_total{node=\"b\",state=\"rtc_init\"} 2\nlivekit_participant_join_total{state=\"rtc_active\"} 6\nlivekit_participant_join_total{state=\"rtc_connected\"} 99",
        );
        assert_eq!(counts, (9, 6));
        let mut gaps = JoinGaps::default();
        assert_eq!(gaps.read(100, 90, 0), None);
        assert_eq!(gaps.read(105, 90, 60_000), None);
        assert_eq!(gaps.read(105, 90, 120_000), Some(5));
        assert_eq!(gaps.read(105, 90, 180_000), None);
        assert_eq!(gaps.read(1, 1, 240_000), None);
    }
}
