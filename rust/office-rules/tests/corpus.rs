//! The answers of the TypeScript rules. `RULES_CORPUS=<file>` reads another, larger file written by the same tool.

use office_rules::{
    Position,
    arrival::can_walk_away,
    collision::{Blocker, BlockerGrid, World},
    facing::facing,
    movement::{Intent, move_player},
    zones::{VoiceZone, zone_at},
};

/// `atan2` may differ in the last digit between systems. Positions must be exactly the same.
const TURN_TOLERANCE_RAD: f64 = 1e-12;

fn number(text: &str) -> f64 {
    text.parse().unwrap_or_else(|_| panic!("not a number: {text}"))
}

fn optional(text: &str) -> Option<&str> {
    (text != "-").then_some(text)
}

fn blocker(f: &[&str]) -> Blocker {
    Blocker {
        x: number(f[1]),
        z: number(f[2]),
        width: number(f[3]),
        depth: number(f[4]),
        player_clearance_radius_m: optional(f[5]).map(number),
        edge_clearance_m: optional(f[6]).map(number),
        vehicle_prop_id: optional(f[7]).map(str::to_owned),
    }
}

#[test]
fn gives_the_answers_of_the_typescript_rules() {
    let file = std::env::var("RULES_CORPUS").unwrap_or_else(|_| concat!(env!("CARGO_MANIFEST_DIR"), "/tests/corpus/rules.txt").into());
    let text = std::fs::read_to_string(&file).expect("the corpus can be read");
    let lines: Vec<Vec<&str>> = text.lines().map(|line| line.split(' ').collect()).collect();
    let of = |kind: &str| lines.iter().filter(|f| f[0] == kind).cloned().collect::<Vec<_>>();
    let size = &of("world")[0];
    let fixed = BlockerGrid::new(of("fixed").iter().map(|f| blocker(f)).collect());
    let moving = BlockerGrid::new(of("moving").iter().map(|f| blocker(f)).collect());
    let access: Vec<Blocker> = of("access").iter().map(|f| blocker(f)).collect();
    let zones: Vec<VoiceZone> =
        of("zone").iter().map(|f| VoiceZone { id: f[1].into(), x: number(f[2]), z: number(f[3]), width: number(f[4]), depth: number(f[5]) }).collect();
    let world = |radius_m, speed_mps, own_vehicle| World {
        width: number(size[1]),
        depth: number(size[2]),
        radius_m,
        speed_mps,
        fixed: &fixed,
        moving: Some(&moving),
        access: &access,
        own_vehicle,
    };

    let (mut wrong, mut asked) = (Vec::new(), [0_usize; 5]);
    for f in &lines {
        let (index, right) = match f[0] {
            "arrival" => (
                4,
                can_walk_away(Position { x: number(f[3]), z: number(f[4]) }, &world(number(f[1]), 0.0, optional(f[2])), &mut std::collections::HashSet::new())
                    == (f[6] == "1"),
            ),
            "stand" => (0, world(number(f[1]), 0.0, optional(f[2])).is_walkable(Position { x: number(f[3]), z: number(f[4]) }) == (f[6] == "1")),
            "move" => {
                let intent = Intent { x: number(f[6]), z: number(f[7]), facing_yaw: None };
                let to = move_player(Position { x: number(f[4]), z: number(f[5]) }, intent, number(f[8]), &world(number(f[1]), number(f[2]), optional(f[3])));
                (1, to == Position { x: number(f[10]), z: number(f[11]) })
            }
            "face" => {
                let intent = Intent { x: number(f[1]), z: number(f[2]), facing_yaw: optional(f[3]).map(number) };
                (2, (facing(intent, f[4] == "1", f[5] == "1", number(f[6])) - number(f[8])).abs() <= TURN_TOLERANCE_RAD)
            }
            "voice" => {
                let zone = zone_at(Position { x: number(f[1]), z: number(f[2]) }, &zones, optional(f[3]));
                (3, zone.map(|zone| zone.id.as_str()) == optional(f[5]))
            }
            _ => continue,
        };
        asked[index] += 1;
        if !right {
            wrong.push(f.join(" "));
        }
    }
    assert!(asked.iter().all(|&count| count > 0), "every rule is asked: {asked:?}");
    assert!(wrong.is_empty(), "{} of {asked:?} answers differ, the first: {:#?}", wrong.len(), &wrong[..wrong.len().min(5)]);
    println!("stand, move, face, voice, arrival: {asked:?} answers are the same");
}
