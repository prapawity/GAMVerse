//! `resolvePlayerFacing` and `shortestAngleDelta` of `packages/shared/src`.

use crate::movement::Intent;
use std::f64::consts::PI;

const FULL_TURN_RAD: f64 = 2.0 * PI;

/// Signed shortest turn, also for angles outside one revolution.
pub fn shortest_angle_delta(from: f64, to: f64) -> f64 {
    let delta = (to - from) % FULL_TURN_RAD;
    if delta > PI {
        delta - FULL_TURN_RAD
    } else if delta < -PI {
        delta + FULL_TURN_RAD
    } else {
        delta
    }
}

/// Where a person looks. Position and seat are decided elsewhere.
pub fn facing(intent: Intent, seated: bool, in_vehicle: bool, current: f64) -> f64 {
    if seated {
        return current;
    }
    if let Some(yaw) = intent.facing_yaw.filter(|_| !in_vehicle) {
        return shortest_angle_delta(0.0, yaw);
    }
    if intent.x != 0.0 || intent.z != 0.0 { intent.x.atan2(intent.z) } else { current }
}
