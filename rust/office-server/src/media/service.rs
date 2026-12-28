use super::*;
use crate::database::StoreResult;
use tokio::time::timeout;
const SPOTLIGHT_REVOKE_DEADLINE_MS: u64 = 2_000;
const SPOTLIGHT_REVOKE_ATTEMPTS_COUNT: usize = 2;
const TOKEN_TIMESTAMP_DIVISOR_MS: u64 = 1_000;
impl Media {
    pub(super) async fn rpc(&self, method: &str, body: Value, grant: Value) -> StoreResult<Value> {
        timeout(REQUEST_TIMEOUT, async {
            let _permit = self.permits.acquire().await?;
            let c = self.credentials.as_ref().ok_or("LiveKit is not configured.")?;
            let token = jwt::sign(&c.key, &c.secret, json!({"video":grant.clone()}), unix_ms() / 1000, 600)?;
            let url = format!("{}/twirp/livekit.RoomService/{method}", self.internal_url.trim_end_matches('/'));
            #[cfg(test)]
            if let Some((code, bytes)) = self.mock_reply(method, body.clone(), grant.clone()).await {
                return decode_reply(code, &bytes);
            }
            let mut reply = self.client.post(url).bearer_auth(token).json(&body).send().await?;
            let code = reply.status();
            let mut bytes = Vec::new();
            while let Some(chunk) = reply.chunk().await? {
                if bytes.len() + chunk.len() > MAX_RESPONSE_BYTES {
                    return Err("Media response too large.".into());
                }
                bytes.extend_from_slice(&chunk);
            }
            decode_reply(code.as_u16(), &bytes)
        })
        .await?
    }
    pub async fn delete_room(&self, room: &str) -> bool {
        for _ in 0..2 {
            if self.rpc("DeleteRoom", json!({"room":room}), json!({"roomCreate":true})).await.is_ok() {
                return true;
            }
        }
        false
    }
    pub async fn remove(self: &Arc<Self>, room: &str, identities: &[String]) -> bool {
        let mut ok = true;
        let mut removing = tokio::task::JoinSet::new();
        for identity in identities {
            if removing.len() >= MAX_REQUESTS {
                ok &= matches!(removing.join_next().await, Some(Ok(true)));
            }
            let service = self.clone();
            let body = json!({"room":room,"identity":identity});
            let grant = json!({"roomAdmin":true,"room":room});
            removing.spawn(async move { service.rpc("RemoveParticipant", body, grant).await.is_ok() });
        }
        while let Some(done) = removing.join_next().await {
            ok &= matches!(done, Ok(true));
        }
        ok
    }
    pub async fn revoke_spotlight(self: &Arc<Self>, room: &str, identities: &[String]) -> bool {
        for attempt in 0..SPOTLIGHT_REVOKE_ATTEMPTS_COUNT {
            let revoke = async {
                let mut ok = true;
                let mut removing = tokio::task::JoinSet::new();
                for identity in identities {
                    if removing.len() >= MAX_REQUESTS {
                        ok &= matches!(removing.join_next().await, Some(Ok(true)));
                    }
                    let service = self.clone();
                    let body = json!({"room":room,"identity":identity,"revokeTokenTs":(unix_ms()/TOKEN_TIMESTAMP_DIVISOR_MS).to_string()});
                    let grant = json!({"roomAdmin":true,"room":room});
                    removing.spawn(async move { service.rpc("RemoveParticipant", body, grant).await.is_ok() });
                }
                while let Some(done) = removing.join_next().await {
                    ok &= matches!(done, Ok(true));
                }
                ok
            };
            if matches!(timeout(Duration::from_millis(SPOTLIGHT_REVOKE_DEADLINE_MS), revoke).await, Ok(true)) {
                return true;
            }
            if attempt == 0 {
                crate::log(
                    "error",
                    "spotlight.revoke.retry",
                    json!({"officeId":room.strip_prefix("office-").and_then(|s|s.split_once("-spotlight-")).map(|(office,_)|office)}),
                );
            }
        }
        false
    }
    pub async fn end_access(self: &Arc<Self>, room: &str, identities: &[String]) -> bool {
        // The reliable server data signal updates the audience of every publisher.
        let data = serde_json::to_vec(&json!({"identities":identities})).ok();
        let told = async {
            match data {
                Some(bytes) => self
                    .rpc(
                        "SendData",
                        json!({"room":room,"data":standard_base64(&bytes),"kind":"RELIABLE","topic":"voice-access-ended"}),
                        json!({"roomAdmin":true,"room":room}),
                    )
                    .await
                    .is_ok(),
                None => false,
            }
        };
        let (removed, told) = tokio::join!(self.remove(room, identities), told);
        removed && told
    }
    pub async fn tracks(&self, room: &str, identities: &[String], source: &str) -> StoreResult<Vec<(String, String)>> {
        if identities.is_empty() {
            return Ok(vec![]);
        }
        let rooms = self.rpc("ListRooms", json!({"names":[room]}), json!({"roomList":true})).await?;
        if rooms["rooms"].as_array().is_none_or(Vec::is_empty) {
            return Ok(vec![]);
        }
        let people = self.rpc("ListParticipants", json!({"room":room}), json!({"roomAdmin":true,"room":room})).await?;
        let mut selected_tracks = vec![];
        for p in people["participants"].as_array().into_iter().flatten() {
            let Some(identity) = p["identity"].as_str().filter(|id| identities.iter().any(|allowed| allowed == id)) else { continue };
            for track in p["tracks"].as_array().into_iter().flatten() {
                let selected = match source {
                    "microphone" => track["source"] == "MICROPHONE" || track["source"] == 2,
                    "camera" => track["source"] == "CAMERA" || track["source"] == 1,
                    _ => matches!(track["source"].as_str(), Some("SCREEN_SHARE" | "SCREEN_SHARE_AUDIO")) || matches!(track["source"].as_u64(), Some(3 | 4)),
                };
                if !selected || track["muted"] == true {
                    continue;
                }
                let Some(sid) = track["sid"].as_str() else { return Err("Invalid media track.".into()) };
                selected_tracks.push((identity.to_owned(), sid.to_owned()));
            }
        }
        Ok(selected_tracks)
    }
    pub async fn mute(&self, room: &str, tracks: &[(String, String)]) -> StoreResult<usize> {
        for (identity, sid) in tracks {
            self.rpc("MutePublishedTrack", json!({"room":room,"identity":identity,"trackSid":sid,"muted":true}), json!({"roomAdmin":true,"room":room})).await?;
        }
        Ok(tracks.len())
    }
    pub async fn look(&self) {
        let ok = timeout(REQUEST_TIMEOUT, async {
            let _permit = self.permits.acquire().await.ok()?;
            #[cfg(test)]
            if let Some((code, _)) = self.mock_reply("health", json!({}), json!({})).await {
                return (200..300).contains(&code).then_some(());
            }
            self.client.get(&self.internal_url).send().await.ok()?.error_for_status().ok().map(|_| ())
        })
        .await
        .ok()
        .flatten()
        .is_some();
        if let Ok(mut state) = self.state.lock() {
            let previous = state.answers;
            if ok {
                if previous == Some(false) {
                    crate::log("info", "voice.server.answers", json!({"silentForMs":state.silent_since_ms.map(|t|unix_ms().saturating_sub(t))}));
                }
                *state = VoiceState { answers: Some(true), silent_since_ms: None };
            } else if previous != Some(false) {
                crate::log("error", "voice.server.silent", json!({}));
                *state = VoiceState { answers: Some(false), silent_since_ms: Some(unix_ms()) };
            }
        }
    }
}
fn standard_base64(bytes: &[u8]) -> String {
    let mut s = jwt::base64url(bytes).replace('-', "+").replace('_', "/");
    while !s.len().is_multiple_of(4) {
        s.push('=');
    }
    s
}

fn decode_reply(code: u16, bytes: &[u8]) -> StoreResult<Value> {
    let result: Value = serde_json::from_slice(bytes)?;
    if (200..300).contains(&code) {
        Ok(result)
    } else if result["code"] == "not_found" {
        Ok(json!({}))
    } else {
        Err("LiveKit request failed.".into())
    }
}
#[cfg(test)]
impl Media {
    async fn mock_reply(&self, method: &str, body: Value, grant: Value) -> Option<(u16, Vec<u8>)> {
        let queued = {
            let mut state = self.mock.lock().ok()?;
            let mock = state.as_mut()?;
            mock.requests.push((method.into(), body, grant));
            Some((mock.delay, mock.replies.pop_front().unwrap_or((503, b"{}".to_vec()))))
        }?;
        tokio::time::sleep(queued.0).await;
        Some(queued.1)
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    fn fixture(replies: &[(u16, &str)]) -> Arc<Media> {
        let media = Media::new(&|key| match key {
            "LIVEKIT_URL" => Some("wss://fixture.test".into()),
            "LIVEKIT_INTERNAL_URL" => Some("http://127.0.0.1:1".into()),
            "LIVEKIT_API_KEY" => Some("fixture-key".into()),
            "LIVEKIT_API_SECRET" => Some("fixture-signing-secret-for-parity".into()),
            _ => None,
        })
        .unwrap();
        *media.mock.lock().unwrap() =
            Some(MockTransport { replies: replies.iter().map(|(code, body)| (*code, body.as_bytes().to_vec())).collect(), ..Default::default() });
        Arc::new(media)
    }
    #[tokio::test]
    async fn spotlight_revoke_retries_with_the_token_timestamp_and_a_total_deadline() {
        let media = fixture(&[(503, "{}"), (200, "{}")]);
        assert!(media.revoke_spotlight("old-spotlight", &["alice".into()]).await);
        {
            let state = media.mock.lock().unwrap();
            let requests = &state.as_ref().unwrap().requests;
            assert_eq!(requests.len(), 2);
            assert!(requests.iter().all(|r| r.0 == "RemoveParticipant" && r.1["revokeTokenTs"].as_str().is_some()));
        }
        media.mock.lock().unwrap().as_mut().unwrap().delay = Duration::from_secs(3);
        let start = std::time::Instant::now();
        assert!(!media.revoke_spotlight("retired", &["bob".into()]).await);
        assert!(start.elapsed() < Duration::from_millis(4_500));
    }
    #[tokio::test]
    async fn spotlight_revoke_attempts_all_140_delayed_identities_with_shared_permits() {
        const LISTENERS_COUNT: usize = 140;
        const REPLY_DELAY_MS: u64 = 100;
        const HELD_PERMITS_COUNT: usize = 4;
        let replies = vec![(200, "{}"); LISTENERS_COUNT];
        let media = fixture(&replies);
        media.mock.lock().unwrap().as_mut().unwrap().delay = Duration::from_millis(REPLY_DELAY_MS);
        let held = media.permits.acquire_many(HELD_PERMITS_COUNT as u32).await.unwrap();
        let identities: Vec<_> = (0..LISTENERS_COUNT).map(|i| format!("listener-{i}")).collect();
        let service = media.clone();
        let expected = identities.clone();
        let started = std::time::Instant::now();
        let task = tokio::spawn(async move { service.revoke_spotlight("office-fixture-spotlight-retired", &identities).await });
        tokio::time::sleep(Duration::from_millis(40)).await;
        let initial_calls = media.mock.lock().unwrap().as_ref().unwrap().requests.len();
        assert!(initial_calls <= MAX_REQUESTS);
        assert_eq!(media.permits.available_permits(), 0);
        drop(held);
        let ok = task.await.unwrap();
        let state = media.mock.lock().unwrap();
        let requests = &state.as_ref().unwrap().requests;
        let actual: std::collections::BTreeSet<_> = requests.iter().map(|(_, body, _)| body["identity"].as_str().unwrap()).collect();
        assert_eq!(actual, expected.iter().map(String::as_str).collect());
        assert!(ok);
        assert_eq!(initial_calls, MAX_REQUESTS - HELD_PERMITS_COUNT);
        assert_eq!(requests.len(), LISTENERS_COUNT);
        assert_eq!(media.permits.available_permits(), MAX_REQUESTS);
        assert!(started.elapsed() < Duration::from_millis(SPOTLIGHT_REVOKE_DEADLINE_MS));
    }
    #[tokio::test]
    async fn unavailable_deletion_retries_twice_and_not_found_is_idempotent() {
        let media = fixture(&[(503, r#"{"code":"unavailable"}"#), (503, r#"{"code":"unavailable"}"#), (404, r#"{"code":"not_found"}"#)]);
        assert!(!media.delete_room("old-zone").await);
        assert!(media.remove("missing", &["alice".into()]).await);
        let state = media.mock.lock().unwrap();
        let requests = &state.as_ref().unwrap().requests;
        assert_eq!(requests.len(), 3);
        assert_eq!(requests[0].0, "DeleteRoom");
        assert_eq!(requests[0].1, json!({"room":"old-zone"}));
        assert_eq!(requests[0].2, json!({"roomCreate":true}));
        assert_eq!(requests[2].1, json!({"room":"missing","identity":"alice"}));
    }
    #[tokio::test]
    async fn stalled_livekit_has_a_total_deadline_including_permit_wait() {
        let media = fixture(&[]);
        let _held = media.permits.acquire_many(MAX_REQUESTS as u32).await.unwrap();
        let start = std::time::Instant::now();
        assert!(!media.remove("zone", &["alice".into()]).await);
        assert!(start.elapsed() < REQUEST_TIMEOUT + Duration::from_millis(500));
        assert!(media.mock.lock().unwrap().as_ref().unwrap().requests.is_empty());
    }
    #[tokio::test]
    async fn stalled_reply_times_out_and_cleanup_attempts_continue() {
        let media = fixture(&[(200, "{}"), (200, "{}")]);
        media.mock.lock().unwrap().as_mut().unwrap().delay = Duration::from_secs(3);
        let start = std::time::Instant::now();
        assert!(!media.delete_room("zone").await);
        assert!(start.elapsed() < REQUEST_TIMEOUT * 2 + Duration::from_millis(500));
        assert_eq!(media.mock.lock().unwrap().as_ref().unwrap().requests.len(), 2);
    }
    #[tokio::test]
    async fn failed_readiness_keeps_the_first_silent_time_and_recovers() {
        let media = fixture(&[(503, "{}"), (503, "{}"), (200, "{}")]);
        assert_eq!(media.word(), "unknown");
        media.look().await;
        let first = media.current().silent_since_ms;
        assert_eq!(media.word(), "unavailable");
        media.look().await;
        assert_eq!(media.current().silent_since_ms, first);
        media.look().await;
        assert_eq!(media.word(), "ready");
        assert_eq!(media.current().silent_since_ms, None);
    }
}

#[cfg(test)]
mod concurrency_tests {
    use super::*;
    #[tokio::test]
    async fn concurrent_work_shares_sixteen_permits() {
        let media = Arc::new(
            Media::new(&|key| match key {
                "LIVEKIT_URL" => Some("wss://fixture.test".into()),
                "LIVEKIT_API_KEY" => Some("fixture-key".into()),
                "LIVEKIT_API_SECRET" => Some("fixture-signing-secret-for-parity".into()),
                _ => None,
            })
            .unwrap(),
        );
        *media.mock.lock().unwrap() =
            Some(MockTransport { replies: (0..32).map(|_| (200, b"{}".to_vec())).collect(), delay: Duration::from_millis(150), ..Default::default() });
        let mut calls = tokio::task::JoinSet::new();
        for _ in 0..32 {
            let service = media.clone();
            calls.spawn(async move { service.remove("zone", &["alice".into()]).await });
        }
        tokio::time::sleep(Duration::from_millis(40)).await;
        assert_eq!(media.mock.lock().unwrap().as_ref().unwrap().requests.len(), MAX_REQUESTS);
        assert_eq!(media.permits.available_permits(), 0);
        while let Some(result) = calls.join_next().await {
            assert!(result.unwrap());
        }
        assert_eq!(media.permits.available_permits(), MAX_REQUESTS);
        assert_eq!(media.mock.lock().unwrap().as_ref().unwrap().requests.len(), 32);
    }
}
