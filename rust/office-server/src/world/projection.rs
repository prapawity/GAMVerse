use super::{World, person::DETAIL_FIELDS};
use serde_json::{Value, json};
use std::{collections::BTreeMap, sync::Arc};

const DETAIL_RADIUS_M: f64 = 100.0;
const DETAIL_EXIT_MARGIN_M: f64 = 0.5;
#[derive(Default)]
pub(super) struct Projection {
    known: BTreeMap<String, (u16, Arc<Value>)>,
    free: Vec<u16>,
}
impl World {
    pub fn frame(&mut self, id: &str, full: bool) -> Option<Value> {
        let observer = self.people.get(id)?;
        let mut projection = if full { Projection::default() } else { self.projections.remove(id).unwrap_or_default() };
        let mut changes = Vec::new();
        let removed: Vec<_> = projection.known.keys().filter(|id| !self.people.contains_key(*id)).cloned().collect();
        for id in removed {
            if let Some((slot, _)) = projection.known.remove(&id) {
                changes.push(json!({"op":"remove","slot":slot}));
                projection.free.push(slot);
            }
        }
        for (session, person) in &self.people {
            let last = projection.known.get(session);
            let radius = DETAIL_RADIUS_M + if last.is_some_and(|(_, v)| v["hasDetailedPosition"] == true) { DETAIL_EXIT_MARGIN_M } else { 0.0 };
            let distance = office_rules::js_math::hypot(observer.position.x - person.position.x, observer.position.z - person.position.z);
            let fields = person.image(session == id || distance <= radius);
            if let Some((slot, before)) = last {
                if Arc::ptr_eq(before, &fields) {
                    continue;
                }

                let mut diff = serde_json::Map::new();
                let visibility_changed = before["hasDetailedPosition"] != fields["hasDetailedPosition"];
                if let Some(object) = fields.as_object() {
                    for (key, value) in object {
                        if before.get(key) != Some(value) || (visibility_changed && DETAIL_FIELDS.contains(&key.as_str())) {
                            diff.insert(key.clone(), value.clone());
                        }
                    }
                }
                if !diff.is_empty() {
                    changes.push(json!({"op":"update","slot":slot,"fields":diff}));
                }
                let slot = *slot;
                projection.known.insert(session.clone(), (slot, fields));
            } else {
                let slot = match projection.free.pop() {
                    Some(slot) => slot,
                    None => u16::try_from(projection.known.len()).ok()?,
                };
                changes.push(json!({"op":"add","slot":slot,"sessionId":session,"fields":fields.as_ref()}));
                projection.known.insert(session.clone(), (slot, fields));
            }
        }
        self.projections.insert(id.into(), projection);
        if !full && changes.is_empty() {
            None
        } else {
            let mut frame = json!({"type":if full {"full"} else {"patch"},"changes":changes});
            if full {
                frame["spotlight"] = json!({"epoch":"","usernames":[]});
            }
            Some(frame)
        }
    }
}
