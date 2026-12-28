//! Finished floor levels from TypeScript. Catalogue definitions never enter Rust.
#[derive(Clone, Debug)]
pub struct Floor {
    pub left: f64,
    pub right: f64,
    pub top: f64,
    pub bottom: f64,
    pub round: bool,
    pub rise: Option<f64>,
    pub relief: f64,
    pub stand_relief: f64,
    pub carries: bool,
    pub shore: bool,
    pub from: f64,
    pub steps: String,
    pub mates: Vec<usize>,
}
#[derive(Clone, Debug, Default)]
pub struct Ground {
    pub width_px: f64,
    pub depth_px: f64,
    pub pixels_per_metre: f64,
    pub floors: Vec<Floor>,
}
fn depth(f: &Floor, x: f64, y: f64) -> f64 {
    if x < f.left || x >= f.right || y < f.top || y >= f.bottom {
        return -1.0;
    }
    if !f.round {
        return (x - f.left).min(f.right - 1.0 - x).min(y - f.top).min(f.bottom - 1.0 - y);
    }
    let rx = (f.right - f.left) / 2.0;
    let ry = (f.bottom - f.top) / 2.0;
    let nx = (x + 0.5 - f.left - rx) / rx;
    let ny = (y + 0.5 - f.top - ry) / ry;
    ((1.0 - (nx * nx + ny * ny).sqrt()) * rx.min(ry)).floor()
}
fn rise(f: &Floor, x: f64, y: f64) -> f64 {
    let climbed = match f.steps.as_str() {
        "north" => (f.bottom - 1.0 - y) / (f.bottom - f.top),
        "south" => (y - f.top) / (f.bottom - f.top),
        "west" => (f.right - 1.0 - x) / (f.right - f.left),
        "east" => (x - f.left) / (f.right - f.left),
        _ => return f.rise.unwrap_or(0.0),
    };
    let climb = f.rise.unwrap_or(0.0) - f.from;
    let count = (climb.abs() / 5.0 + 0.5).floor().max(1.0);
    let tread = ((climbed * count).floor() + 1.0).min(count).max(1.0);
    (f.from + climb * tread / count + 0.5).floor()
}
impl Ground {
    fn continues(&self, f: &Floor, x: f64, y: f64) -> bool {
        if f.round {
            return f.mates.iter().filter_map(|i| self.floors.get(*i)).any(|f| depth(f, x, y) >= 30.0);
        }
        let edges = [x - f.left, f.right - 1.0 - x, y - f.top, f.bottom - 1.0 - y];
        let nearest = edges.iter().enumerate().min_by(|a, b| a.1.total_cmp(b.1)).map_or(0, |v| v.0);
        let x = x + if nearest == 0 {
            -30.0
        } else if nearest == 1 {
            30.0
        } else {
            0.0
        };
        let y = y + if nearest == 2 {
            -30.0
        } else if nearest == 3 {
            30.0
        } else {
            0.0
        };
        f.mates.iter().filter_map(|i| self.floors.get(*i)).any(|f| depth(f, x, y) >= 0.0)
    }
    fn below(&self, above: usize, x: f64, y: f64) -> f64 {
        let mut sum = 0.0;
        for floor in self.floors[..above].iter().rev() {
            if !floor.carries || depth(floor, x, y) < 0.0 {
                continue;
            }
            if floor.rise.is_some() {
                return sum + rise(floor, x, y);
            }
            sum += floor.relief;
        }
        sum
    }
    pub fn height(&self, x: f64, z: f64) -> f64 {
        if self.pixels_per_metre == 0.0 {
            return 0.0;
        }
        let px = (x * self.pixels_per_metre + self.width_px / 2.0).floor();
        let py = (z * self.pixels_per_metre + self.depth_px / 2.0).floor();
        for (i, floor) in self.floors.iter().enumerate().rev() {
            let inside = depth(floor, px, py);
            if inside < 0.0 {
                continue;
            }
            let base = if floor.rise.is_some() { rise(floor, px, py) } else { self.below(i, px, py) };
            let relief = if floor.shore && inside < 5.0 && !self.continues(floor, px, py) { 1.0 } else { floor.stand_relief };
            return (base + relief) / self.pixels_per_metre;
        }
        0.0
    }
}
