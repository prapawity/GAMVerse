//! A slow socket cannot stall a tick. Limit queued bytes as well as the number of frames.
//! Closing is out of band, so revoked sessions never drain a backlog of private messages.
use axum::body::Bytes;
use office_server::protocol::{SERVER_FRAME_BYTES, encode_server};
use serde_json::Value;
use std::sync::{
    Arc,
    atomic::{AtomicBool, Ordering},
};
use tokio::sync::{OwnedSemaphorePermit, Semaphore, mpsc, watch};
use uuid::Uuid;

const MAX_QUEUED_FRAMES: usize = 256;
const MAX_QUEUED_BYTES: usize = SERVER_FRAME_BYTES + 64 * 1024;
pub type End = (u16, &'static str);
pub const ABORT: End = (1006, "");
pub const RESTART: End = (4001, "");
pub const REPLACED: End = (4011, "This account connected from another session.");
pub const REVOKED: End = (4012, "Office access changed. Reopen the office.");
pub const UNCHECKED: End = (4013, "Your access could not be checked. Please try again.");
pub const SIGNED_OUT: End = (4013, "This sign-in has ended.");
pub const DELETED: End = (4004, "This office was deleted.");

pub struct Packet {
    pub bytes: Bytes,
    _permit: OwnedSemaphorePermit,
}
#[derive(Clone, Copy)]
pub struct Traffic {
    pub count: usize,
    pub reset_ms: u64,
    pub last_ms: Option<u64>,
    pub code: u16,
}
pub struct Receiver {
    pub traffic: watch::Sender<Traffic>,
    pub packets: mpsc::Receiver<Packet>,
    pub close: watch::Receiver<Option<End>>,
    consented: Arc<AtomicBool>,
}
impl Receiver {
    // The peer can close before the room next polls its input queue.
    pub fn consent(&self) {
        self.consented.store(true, Ordering::Release);
    }
}

pub struct Line {
    pub traffic: watch::Receiver<Traffic>,
    pub id: Uuid,
    queue: mpsc::Sender<Packet>,
    budget: Arc<Semaphore>,
    close: watch::Sender<Option<End>>,
    consented: Arc<AtomicBool>,
}
impl Line {
    pub fn pair() -> (Self, Receiver) {
        let (events, traffic) = watch::channel(Traffic { count: 0, reset_ms: crate::now_ms() + 1000, last_ms: None, code: ABORT.0 });
        let (queue, packets) = mpsc::channel(MAX_QUEUED_FRAMES);
        let (close, signal) = watch::channel(None);
        let consented = Arc::new(AtomicBool::new(false));
        (
            Self { traffic, id: Uuid::new_v4(), queue, budget: Arc::new(Semaphore::new(MAX_QUEUED_BYTES)), close, consented: consented.clone() },
            Receiver { traffic: events, packets, close: signal, consented },
        )
    }
    pub fn consented(&self) -> bool {
        self.consented.load(Ordering::Acquire)
    }
    pub fn close(&self, end: End) {
        self.close.send_if_modified(|state| {
            if state.is_none() {
                *state = Some(end);
                true
            } else {
                false
            }
        });
    }
    pub fn gone(&self) -> bool {
        self.queue.is_closed() || self.close.borrow().is_some()
    }
    pub fn send(&self, frame: &Value) {
        if let Some(bytes) = encode_server(frame) {
            self.bytes(bytes.into());
        } else {
            self.close((4002, ""));
        }
    }
    pub fn bytes(&self, bytes: Bytes) {
        if self.gone() {
            return;
        }
        if let Ok(permit) = self.budget.clone().try_acquire_many_owned(bytes.len() as u32)
            && self.queue.try_send(Packet { bytes, _permit: permit }).is_ok()
        {
            return;
        }
        self.close(ABORT);
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn a_full_queue_aborts_without_waiting() {
        let (line, receiver) = Line::pair();
        for _ in 0..MAX_QUEUED_FRAMES {
            line.bytes(Bytes::from_static(b"x"));
        }
        assert!(!line.gone());
        line.bytes(Bytes::from_static(b"x"));
        assert_eq!(*receiver.close.borrow(), Some(ABORT));
        let (line, _receiver) = Line::pair();
        let frame = Bytes::from(vec![0; SERVER_FRAME_BYTES]);
        line.bytes(frame.clone());
        line.bytes(frame);
        assert!(line.gone());
    }
}
