//! Arithmetic that gives the same last digit as V8, where the standard library of Rust may not.

/// `Math.hypot(x, z)` as V8 computes it: scaled by the larger value, with Kahan summation.
pub fn hypot(x: f64, z: f64) -> f64 {
    let (x, z) = (x.abs(), z.abs());
    if x.is_infinite() || z.is_infinite() {
        return f64::INFINITY;
    }
    if x.is_nan() || z.is_nan() {
        return f64::NAN;
    }
    let largest = x.max(z);
    if largest == 0.0 {
        return 0.0;
    }
    let (mut sum, mut compensation) = (0.0, 0.0);
    for value in [x, z] {
        let scaled = value / largest;
        let summand = scaled * scaled - compensation;
        let next = sum + summand;
        compensation = (next - sum) - summand;
        sum = next;
    }
    sum.sqrt() * largest
}
