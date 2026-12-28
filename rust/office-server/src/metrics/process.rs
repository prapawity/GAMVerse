//! The workspace forbids unsafe FFI. Read native cumulative process accounting
//! off the async executor. An unavailable sample must not look like zero load.
#[derive(Clone, Copy)]
pub(super) struct Usage {
    pub rss_bytes: u64,
    pub user_us: u64,
    pub system_us: u64,
}

pub(super) async fn sample() -> Option<Usage> {
    static READING: tokio::sync::Mutex<()> = tokio::sync::Mutex::const_new(());
    static LAST: std::sync::Mutex<Option<Usage>> = std::sync::Mutex::new(None);
    if let Ok(guard) = READING.try_lock() {
        let task = tokio::task::spawn_blocking(move || {
            let _guard = guard;
            if let Some(usage) = read() {
                *LAST.lock().unwrap_or_else(|e| e.into_inner()) = Some(usage);
            }
        });
        let _ = tokio::time::timeout(std::time::Duration::from_millis(250), task).await;
    }
    *LAST.lock().unwrap_or_else(|e| e.into_inner())
}

#[cfg(target_os = "linux")]
fn read() -> Option<Usage> {
    use std::sync::LazyLock;
    static HZ: LazyLock<Option<u64>> = LazyLock::new(|| {
        let out = std::process::Command::new("getconf").arg("CLK_TCK").output().ok()?;
        std::str::from_utf8(&out.stdout).ok()?.trim().parse::<u64>().ok().filter(|v| *v > 0)
    });
    linux(&std::fs::read_to_string("/proc/self/stat").ok()?, &std::fs::read_to_string("/proc/self/status").ok()?, (*HZ)?)
}
#[cfg(any(target_os = "linux", test))]
fn linux(stat: &str, status: &str, hz: u64) -> Option<Usage> {
    // The process name (field 2) may itself contain spaces or parentheses.
    let mut fields = stat.rsplit_once(')')?.1.split_whitespace();
    let user = fields.nth(11)?.parse::<u64>().ok()?;
    let system = fields.next()?.parse::<u64>().ok()?;
    let kb = status.lines().find_map(|line| line.strip_prefix("VmRSS:"))?.split_whitespace().next()?.parse::<u64>().ok()?;
    Some(Usage {
        rss_bytes: kb.checked_mul(1024)?,
        user_us: user.checked_mul(1_000_000)?.checked_div(hz)?,
        system_us: system.checked_mul(1_000_000)?.checked_div(hz)?,
    })
}

#[cfg(target_os = "macos")]
fn read() -> Option<Usage> {
    let out =
        std::process::Command::new("/bin/ps").env("LC_ALL", "C").args(["-p", &std::process::id().to_string(), "-o", "rss=,utime=,time="]).output().ok()?;
    mac(std::str::from_utf8(&out.stdout).ok()?)
}
#[cfg(any(target_os = "macos", test))]
fn mac(ps: &str) -> Option<Usage> {
    fn micros(time: &str) -> Option<u64> {
        let (days, clock) = time.split_once('-').map_or((Some(0), time), |(d, t)| (d.parse::<u64>().ok(), t));
        let seconds = days? as f64 * 86400. + clock.split(':').try_fold(0., |acc, s| Some(acc * 60. + s.parse::<f64>().ok()?))?;
        (seconds.is_finite() && seconds >= 0.).then_some((seconds * 1_000_000.).round() as u64)
    }
    let mut fields = ps.split_whitespace();
    let rss_bytes = fields.next()?.parse::<u64>().ok()?.checked_mul(1024)?;
    let user_us = micros(fields.next()?)?;
    Some(Usage { rss_bytes, user_us, system_us: micros(fields.next()?)?.saturating_sub(user_us) })
}
#[cfg(not(any(target_os = "macos", target_os = "linux")))]
fn read() -> Option<Usage> {
    None
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn native_units_become_bytes_and_microseconds() {
        let l = linux("27 (worker (a)) R 1 2 3 4 5 6 7 8 9 10 157 12 0 0", "State: S\nVmRSS: 512 kB", 100).unwrap();
        let m = mac("  512  0:01.57  0:01.69").unwrap();
        for u in [l, m] {
            assert_eq!((u.rss_bytes, u.user_us, u.system_us), (524288, 1570000, 120000));
        }
        assert_eq!(mac("512 1-01:00:00 1-01:00:02").unwrap().user_us, 90_000_000_000);
        assert!(mac("n/a").is_none());
        assert!(linux("", "", 0).is_none());
    }
}
