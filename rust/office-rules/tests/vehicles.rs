//! Golden answers from the actual TypeScript catalogue, collision and exit functions.
use office_rules::{
    Position,
    collision::{Blocker, BlockerGrid, World},
    vehicles::{exit_position, footprint},
};
fn number(v: &str) -> f64 {
    v.parse().expect("corpus number")
}
fn walls(kind: u8) -> Vec<Blocker> {
    let wall = |x, z, width, depth| Blocker { x, z, width, depth, ..Default::default() };
    match kind {
        1 => vec![wall(1., 0., 0.2, 8.)],
        2 => vec![wall(-1., 0., 0.2, 8.), wall(1., 0., 0.2, 8.)],
        3 => vec![wall(0., 0., 40., 40.)],
        _ => vec![],
    }
}
#[test]
fn typescript_vehicle_corpus() {
    let text = include_str!("corpus/vehicles.txt");
    let mut asked = [0; 3];
    for line in text.lines() {
        let f: Vec<_> = line.split_whitespace().collect();
        let (width, depth) = footprint(number(f[1]), number(f[2]), number(f[3]));
        let moving = BlockerGrid::new(vec![Blocker { x: 0., z: 0., width, depth, vehicle_prop_id: Some("mount".into()), ..Default::default() }]);
        let fixed = BlockerGrid::new(if f[0] == "exit" { walls(f[4].parse().expect("kind")) } else { vec![] });
        let world = World {
            width: 40.,
            depth: 40.,
            radius_m: if f[0] == "collision" { number(f[4]) } else { 0.25 },
            speed_mps: 0.,
            fixed: &fixed,
            moving: Some(&moving),
            access: &[],
            own_vehicle: if f[0] == "collision" && f[5] == "0" { None } else { Some("mount") },
        };
        match f[0] {
            "footprint" => {
                asked[0] += 1;
                assert!((width - number(f[5])).abs() < 1e-12 && (depth - number(f[6])).abs() < 1e-12, "{line}");
            }
            "collision" => {
                asked[1] += 1;
                assert_eq!(world.is_walkable(Position { x: number(f[6]), z: number(f[7]) }), f[9] == "1", "{line}");
            }
            "exit" => {
                asked[2] += 1;
                let exit = exit_position(Position { x: 0., z: 0. }, Some((width, depth)), &world, &fixed);
                let expected = (f[6] != "-").then(|| Position { x: number(f[6]), z: number(f[7]) });
                assert_eq!(exit.is_some(), expected.is_some(), "{line}");
                if let (Some(a), Some(b)) = (exit, expected) {
                    assert!((a.x - b.x).abs() < 1e-12 && (a.z - b.z).abs() < 1e-12, "{line}: {a:?}");
                }
            }
            _ => panic!("unknown corpus line {line}"),
        }
    }
    assert!(asked.iter().all(|n| *n > 0));
    println!("footprints, collision, exits: {asked:?} TypeScript answers agree");
}
