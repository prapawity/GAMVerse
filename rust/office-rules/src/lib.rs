//! The movement rules of `packages/shared/src`, for a realtime server in Rust.
//!
//! The browser predicts movement with the TypeScript rules, so both sides must agree on every step. TypeScript is the
//! reference: `packages/shared/tools/rulesCorpus.ts` writes its answers to `tests/corpus`, and the tests here must give
//! the same ones. Change a rule there first, write the corpus again, then change it here.

pub mod arrival;
pub mod collision;
pub mod facing;
pub mod ground;
pub mod js_math;
pub mod movement;
pub mod routes;
pub mod vehicles;
pub mod walk_grid;
pub mod zones;

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Position {
    pub x: f64,
    pub z: f64,
}
