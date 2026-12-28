use super::{World, fields, person::Image, spotlight::SpotlightImage};
use crate::protocol::{MAX_PEOPLE, SERVER_FRAME_BYTES};
use office_rules::{Position, js_math::hypot};
use std::{collections::BTreeMap, sync::Arc};

const DETAIL_RADIUS_M: f64 = 100.0;
const DETAIL_EXIT_MARGIN_M: f64 = 0.5;
const ADD: u16 = 0x4000;
const REMOVE: u16 = 0x8000;

#[derive(Default)]
struct Known {
    slot: u16,
    detailed: bool,
    image: Option<Arc<Image>>,
}

/// One baseline per line. A new socket, including a return, starts with a full frame.
#[derive(Default)]
pub struct Projection {
    roster: Option<Arc<[String]>>,
    spotlight: Option<Arc<SpotlightImage>>,
    observer: usize,
    known: Vec<Known>,
    free: Vec<u16>,
}

struct Delta {
    before: Option<Arc<Image>>,
    was_detailed: bool,
    detailed: bool,
    bytes: Vec<u8>,
}

struct Target<'a> {
    session: &'a str,
    position: Position,
    image: &'a Arc<Image>,
    deltas: Vec<Delta>,
}

impl Target<'_> {
    fn bytes(&mut self, last: &Known, detailed: bool) -> &[u8] {
        // Usually one earlier image and one or two visibility pairs. A socket
        // that missed a publication must diff against its actual older image.
        let index = self
            .deltas
            .iter()
            .position(|d| {
                d.detailed == detailed
                    && d.was_detailed == last.detailed
                    && match (&d.before, &last.image) {
                        (Some(a), Some(b)) => Arc::ptr_eq(a, b),
                        (None, None) => true,
                        _ => false,
                    }
            })
            .unwrap_or_else(|| {
                let bytes = fields::encode(last.image.as_deref(), last.detailed, self.image, detailed);
                self.deltas.push(Delta { before: last.image.clone(), was_detailed: last.detailed, detailed, bytes });
                self.deltas.len() - 1
            });
        &self.deltas[index].bytes
    }
}

/// Captured once for the entire tick. A join can also capture a full between ticks.
pub struct Snapshot<'a> {
    roster: &'a Arc<[String]>,
    spotlight: &'a Arc<SpotlightImage>,
    people: Vec<Target<'a>>,
}

impl World {
    pub fn capture(&mut self) -> Snapshot<'_> {
        let roster = self.roster.get_or_insert_with(|| self.people.keys().cloned().collect());
        let people = self.people.iter_mut().map(|(id, p)| Target { session: id, position: p.position, image: p.publish(), deltas: Vec::new() }).collect();
        Snapshot { roster, people, spotlight: &self.spotlight.image }
    }
}

#[cfg(test)]
impl Snapshot<'_> {
    pub(super) fn encoded_pairs(&self, session: &str) -> usize {
        self.people.iter().find(|p| p.session == session).unwrap().deltas.len()
    }
}

#[derive(Debug)]
pub struct InvalidFrame;

impl Projection {
    // Only membership changes need session lookups. Keep both vectors in the
    // world's sorted order even when an observer has its own slot numbers.
    fn reconcile(&mut self, snapshot: &Snapshot<'_>, id: &str, out: &mut Vec<u8>) -> Result<usize, InvalidFrame> {
        self.observer = snapshot.people.binary_search_by_key(&id, |p| p.session).map_err(|_| InvalidFrame)?;
        let sessions = self.roster.as_deref().unwrap_or_default();
        let mut old: BTreeMap<_, _> = sessions.iter().map(String::as_str).zip(self.known.drain(..)).collect();
        for person in &snapshot.people {
            self.known.push(old.remove(person.session).unwrap_or_default());
        }
        let removed = old.len();
        for k in old.into_values() {
            out.extend((REMOVE | k.slot).to_le_bytes());
            self.free.push(k.slot);
        }
        let mut next = self.known.iter().filter(|k| k.image.is_some()).count() as u16;
        for k in &mut self.known {
            if k.image.is_none() {
                k.slot = self.free.pop().unwrap_or(next);
                next += 1;
            }
        }
        self.roster = Some(snapshot.roster.clone());
        Ok(removed)
    }

    pub fn frame(&mut self, snapshot: &mut Snapshot<'_>, id: &str) -> Result<Option<Vec<u8>>, InvalidFrame> {
        let full = self.roster.is_none();
        let mut out = Vec::new();
        let mut count = 0;
        if self.roster.as_ref().is_none_or(|r| !Arc::ptr_eq(r, snapshot.roster)) {
            out.extend([1, if full { 2 } else { 3 }, 0, 0]);
            count = self.reconcile(snapshot, id, &mut out)?;
        }
        let observer = &snapshot.people[self.observer];
        if observer.session != id {
            return Err(InvalidFrame);
        }
        let from = observer.position;
        let people = snapshot.people.len();
        for (last, person) in self.known.iter_mut().zip(&mut snapshot.people) {
            let radius = DETAIL_RADIUS_M + if last.detailed { DETAIL_EXIT_MARGIN_M } else { 0.0 };
            let detailed = hypot(from.x - person.position.x, from.z - person.position.z) <= radius;
            if last.detailed == detailed && last.image.as_ref().is_some_and(|i| Arc::ptr_eq(i, person.image)) {
                continue;
            }
            let session = person.session;
            let bytes = person.bytes(last, detailed);
            if !bytes.is_empty() {
                if out.is_empty() {
                    // Two coordinates, a sequence and a slot/mask per walker.
                    out.reserve(5 + people * 15);
                    out.extend([1, 3, 0, 0]);
                }
                if last.image.is_none() {
                    out.extend((ADD | last.slot).to_le_bytes());
                    out.extend((session.len() as u16).to_le_bytes());
                    out.extend_from_slice(session.as_bytes());
                } else {
                    out.extend(last.slot.to_le_bytes());
                }
                out.extend_from_slice(bytes);
                count += 1;
                if out.len() > SERVER_FRAME_BYTES {
                    return Err(InvalidFrame);
                }
            }
            last.image = Some(person.image.clone());
            last.detailed = detailed;
        }
        let spotlight_changed = self.spotlight.as_ref().is_none_or(|s| !Arc::ptr_eq(s, snapshot.spotlight));
        if count == 0 && !full && !spotlight_changed {
            return Ok(None);
        }
        // At most one removal per previous slot, one add/update per current slot.
        if count > MAX_PEOPLE * if full { 1 } else { 2 } {
            return Err(InvalidFrame);
        }
        if out.is_empty() {
            out.extend([1, 3, 0, 0]);
        }
        out[2..4].copy_from_slice(&(count as u16).to_le_bytes());
        if spotlight_changed {
            let image = snapshot.spotlight;
            out.push(1);
            out.extend((image.epoch.len() as u16).to_le_bytes());
            out.extend(image.epoch.as_bytes());
            out.extend((image.usernames.len() as u16).to_le_bytes());
            for name in &image.usernames {
                out.extend((name.len() as u16).to_le_bytes());
                out.extend(name.as_bytes());
                out.push(1);
            }
            self.spotlight = Some(image.clone());
        } else {
            out.push(0);
        }
        if out.len() > SERVER_FRAME_BYTES {
            return Err(InvalidFrame);
        }
        Ok(Some(out))
    }
}
