//! A successful observation request advances exactly one end of a covered interval.
//! Store that interval separately from MIN/MAX(ts): a silent hub, a late UDP packet,
//! and a genuine day without observations say nothing about cloud coverage.
use super::{insert_checked, meta_get, Connection, FIELDS, SRC_BACKFILL};
use serde_json::Value;
use std::{io::Read, time::Duration};

const DAY: i64 = 86_400;
const OVERLAP: i64 = 15 * 60;
const INVALID: &str = "invalid response";
const STORAGE: &str = "storage";

#[derive(PartialEq, Eq)]
pub struct Settings {
    token: String,
    station: String,
    pub device: String,
    years: i64,
}

impl Settings {
    pub fn read(cfg: &Value) -> Option<Self> {
        let s = &cfg["settings"];
        if !matches!(s["stationSource"].as_str(), None | Some("" | "tempest")) {
            return None;
        }
        let device = s["deviceId"].as_str()?;
        let station = s["stationId"].as_str().unwrap_or("");
        let token = s["token"].as_str()?.trim();
        if token.is_empty()
            || device.parse::<u64>().is_err()
            || (!station.is_empty() && station.parse::<u64>().is_err())
            || !device
                .bytes()
                .chain(station.bytes())
                .all(|c| c.is_ascii_digit())
        {
            return None;
        }
        let years = s["retentionYears"]
            .as_i64()
            .or_else(|| s["retentionYears"].as_str()?.parse().ok())
            .unwrap_or(0);
        Some(Self {
            token: token.into(),
            station: station.into(),
            device: device.into(),
            years,
        })
    }
}

#[derive(Clone, Copy, Debug, PartialEq)]
enum Request {
    Station,
    Window(i64, i64),
}

pub fn agent() -> ureq::Agent {
    ureq::AgentBuilder::new()
        .timeout(Duration::from_secs(25))
        .redirects(0)
        .build()
}

fn fetch(agent: &ureq::Agent, cfg: &Settings, request: Request) -> Result<Value, &'static str> {
    const API: &str = "https://swd.weatherflow.com/swd/rest";
    let req = match request {
        Request::Station if cfg.station.is_empty() => agent.get(&format!("{API}/stations")),
        Request::Station => agent.get(&format!("{API}/stations/{}", cfg.station)),
        Request::Window(start, end) => agent
            .get(&format!("{API}/observations/device/{}", cfg.device))
            .query("time_start", &start.to_string())
            .query("time_end", &end.to_string()),
    };
    // ureq errors can include the entire URL, including the private token.
    let resp = req
        .query("token", &cfg.token)
        .call()
        .map_err(|err| match err {
            ureq::Error::Status(401 | 403, _) => "authorization",
            ureq::Error::Status(429, _) => "rate limit",
            ureq::Error::Status(_, _) => "upstream",
            _ => "network",
        })?;
    const LIMIT: u64 = 4 * 1024 * 1024;
    let mut bytes = Vec::new();
    resp.into_reader()
        .take(LIMIT + 1)
        .read_to_end(&mut bytes)
        .map_err(|_| "network")?;
    if bytes.len() as u64 > LIMIT {
        return Err(INVALID);
    }
    serde_json::from_slice(&bytes).map_err(|_| INVALID)
}

fn station_start(j: &Value, cfg: &Settings, now: i64) -> Result<i64, &'static str> {
    let station = j["stations"]
        .as_array()
        .ok_or(INVALID)?
        .iter()
        .find(|s| {
            (cfg.station.is_empty() || s["station_id"].as_u64() == cfg.station.parse().ok())
                && s["devices"].as_array().is_some_and(|devices| {
                    devices.iter().any(|d| {
                        d["device_type"] == "ST"
                            && d["device_id"].as_u64() == cfg.device.parse().ok()
                    })
                })
        })
        .ok_or(INVALID)?;
    let created = station["created_epoch"]
        .as_i64()
        .filter(|t| (946684800..=now).contains(t))
        .ok_or(INVALID)?;
    // The station's first minute can be timestamped just before registration.
    Ok((created / DAY - 1) * DAY)
}

fn rows(
    j: &Value,
    cfg: &Settings,
    start: i64,
    end: i64,
) -> Result<Vec<[Option<f64>; 19]>, &'static str> {
    if j["device_id"].as_u64() != cfg.device.parse().ok()
        || j["type"] != "obs_st"
        || j["bucket_step_minutes"] != 1
    {
        return Err(INVALID);
    }
    // Tempest sends an explicit null for dates before registration. A missing
    // field or an unsuccessful response must still leave the window pending.
    if j.get("obs") == Some(&Value::Null) {
        return Ok(Vec::new());
    }
    j["obs"]
        .as_array()
        .ok_or(INVALID)?
        .iter()
        .map(|row| {
            let raw = row.as_array().ok_or(INVALID)?;
            if raw.len() < 18
                || !raw[0]
                    .as_i64()
                    .is_some_and(|ts| (start..=end).contains(&ts))
            {
                return Err(INVALID);
            }
            let mut obs = [None; FIELDS.len() + 1];
            for (dst, v) in obs.iter_mut().zip(raw) {
                if !v.is_null() {
                    *dst = Some(v.as_f64().ok_or(INVALID)?);
                }
            }
            Ok(obs)
        })
        .collect()
}

#[derive(PartialEq, Debug)]
pub enum Progress {
    Cancelled,
    More,
    Current,
}

pub fn sync<G>(
    conn: &Connection,
    cfg: &Settings,
    now: i64,
    gate: impl Fn() -> Option<G>,
    client: &ureq::Agent,
) -> Result<Progress, &'static str> {
    step(conn, cfg, now, gate, |request| fetch(client, cfg, request))
}

fn step<G>(
    conn: &Connection,
    cfg: &Settings,
    now: i64,
    gate: impl Fn() -> Option<G>,
    get: impl FnOnce(Request) -> Result<Value, &'static str>,
) -> Result<Progress, &'static str> {
    if gate().is_none() {
        return Ok(Progress::Cancelled);
    }
    let read = |key| meta_get(conn, key).and_then(|s| s.parse::<i64>().ok());
    let cutoff = if cfg.years > 0 {
        crate::ingest::retention_cutoff(now, cfg.years).max(0)
    } else {
        0
    };
    let mut floor = read("tempest_floor");
    // If retention is shortened and then relaxed, fetch the pruned interval again.
    let mut before = read("tempest_before").map(|ts| ts.max(cutoff));
    let mut through = read("tempest_forward");
    let mut checked = read("tempest_recheck").unwrap_or(0);
    let lower = floor.unwrap_or(0).max(cutoff);
    // Older builds saved five-minute cloud buckets. Preserve those readings and
    // extend their range without mixing minute rainfall into the same old buckets.
    if before.is_none()
        && (meta_get(conn, "backfill_cursor").is_some()
            || meta_get(conn, "backfill_done").is_some())
    {
        // Only legacy cloud buckets establish prior coverage. A fresh UDP
        // reading at startup must not hide a gap while the host was offline.
        let bounds: (Option<i64>, Option<i64>) = conn
            .query_row(
                "SELECT MIN(ts), MAX(ts) FROM obs WHERE src=?1 AND report_interval=5",
                [SRC_BACKFILL],
                |r| Ok((r.get(0)?, r.get(1)?)),
            )
            .map_err(|_| STORAGE)?;
        if let (Some(first), Some(last)) = (
            bounds.0.filter(|ts| *ts > 240),
            bounds.1.filter(|ts| *ts <= now),
        ) {
            before = Some((first - 240).max(cutoff));
            through = Some(last);
        }
    }
    let request = match through {
        None => Request::Window((now - DAY + 1).max(cutoff), now),
        Some(last) if last < now - DAY + 1 => {
            let start = (last - OVERLAP).max(lower);
            Request::Window(start, (start + DAY - 1).min(now))
        }
        Some(last) if last <= now - 60 || last > now => {
            // Revisit yesterday periodically for uploads delayed at the hub.
            let start = if checked <= now - 6 * 3600 {
                now - DAY + 1
            } else {
                last.min(now) - OVERLAP
            };
            Request::Window(start.max(now - DAY + 1).max(lower), now)
        }
        _ if floor.is_none() => Request::Station,
        _ if before.is_some_and(|ts| ts > lower) => {
            let end = before.unwrap() - 1;
            Request::Window((end - DAY + 1).max(lower), end)
        }
        _ => return Ok(Progress::Current),
    };
    // No settings lock or SQLite transaction during I/O. Discard the entire
    // response if the station, credentials, retention or restore generation changed.
    let reply = get(request);
    let Some(_guard) = gate() else {
        return Ok(Progress::Cancelled);
    };
    let j = reply?;
    if j["status"]["status_code"] != 0 {
        return Err(INVALID);
    }
    let batch = match request {
        Request::Station => {
            floor = Some(station_start(&j, cfg, now)?);
            Vec::new()
        }
        Request::Window(start, end) => {
            let batch = rows(&j, cfg, start, end)?;
            before = Some(before.unwrap_or(start).min(start));
            through = Some(through.unwrap_or(end).min(now).max(end));
            if end == now && start <= now - DAY + 1 {
                checked = now;
            }
            batch
        }
    };
    let complete = floor.is_some_and(|f| before.is_some_and(|start| start <= f.max(cutoff)))
        && through.is_some_and(|last| last > now - 60);
    let tx = conn.unchecked_transaction().map_err(|_| STORAGE)?;
    // Old cloud buckets are timestamped at the end of the five minutes.
    // Do not count their rain or strikes twice when a rolling check overlaps
    // them. Scan just the requested day, including buckets ending beyond it.
    let mut covered = std::collections::HashSet::new();
    if let Request::Window(start, end) = request {
        let mut stmt = tx
            .prepare(
                "SELECT ts FROM obs WHERE ts BETWEEN ?1 AND ?2 AND src=?3 AND report_interval=5",
            )
            .map_err(|_| STORAGE)?;
        let buckets = stmt
            .query_map([start, end + 240, SRC_BACKFILL], |r| r.get::<_, i64>(0))
            .map_err(|_| STORAGE)?;
        for bucket in buckets {
            let ts = bucket.map_err(|_| STORAGE)?;
            covered.extend((0..5).map(|i| ts - i * 60));
        }
    }
    for obs in batch {
        if obs[0].is_some_and(|ts| covered.contains(&(ts as i64))) {
            continue;
        }
        insert_checked(&tx, &obs, SRC_BACKFILL).map_err(|_| STORAGE)?;
    }
    for (key, value) in [
        ("tempest_before", before),
        ("tempest_forward", through),
        ("tempest_floor", floor),
        ("tempest_recheck", Some(checked)),
        ("backfill_done", complete.then_some(1)),
    ] {
        if let Some(v) = value {
            tx.execute(
                "INSERT OR REPLACE INTO meta(key,value) VALUES (?1,?2)",
                [key, &v.to_string()],
            )
            .map_err(|_| STORAGE)?;
        } else if key == "backfill_done" {
            tx.execute("DELETE FROM meta WHERE key='backfill_done'", [])
                .map_err(|_| STORAGE)?;
        }
    }
    tx.execute("DELETE FROM meta WHERE key='backfill_error'", [])
        .map_err(|_| STORAGE)?;
    tx.commit().map_err(|_| STORAGE)?;
    Ok(if complete {
        Progress::Current
    } else {
        Progress::More
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::store::{meta_set, open, stamp, SRC_UDP};
    use serde_json::json;
    use std::{cell::Cell, path::Path};

    const NOW: i64 = 20_000 * DAY;

    fn fixture() -> (Connection, Settings) {
        let cfg =
            Settings::read(&json!({"settings":{"deviceId":"7","stationId":"55","token":"test"}}))
                .unwrap();
        (open(Path::new(":memory:")).unwrap(), cfg)
    }
    fn data(times: &[i64]) -> Value {
        let obs: Vec<_> = times
            .iter()
            .map(|ts| {
                json!([ts, 0, 5, 9, 180, 6, 998, 21, 90, 1000, 2, 50, 0, 0, null, 0, 2.5, 1, 0])
            })
            .collect();
        json!({"status":{"status_code":0},"type":"obs_st","bucket_step_minutes":1,"device_id":7,"obs":obs})
    }
    fn metadata(t: i64) -> Value {
        json!({"status":{"status_code":0},"stations":[{"station_id":55,"created_epoch":t,"devices":[{"device_id":7,"device_type":"ST"}]}]})
    }
    fn tick(conn: &Connection, cfg: &Settings, t: i64, expected: Request, j: Value) -> Progress {
        step(
            conn,
            cfg,
            t,
            || Some(()),
            |request| {
                assert_eq!(request, expected);
                Ok(j)
            },
        )
        .unwrap()
    }
    #[test]
    fn sync_is_automatic_for_configured_tempest_hosts_only() {
        let mut app = json!({"settings":{"deviceId":"7","stationId":"55","token":"test"}});
        for source in ["", "tempest"] {
            app["settings"]["stationSource"] = json!(source);
            assert_eq!(Settings::read(&app).unwrap().years, 0);
        }
        app["settings"]["stationSource"] = json!("ecowitt");
        assert!(Settings::read(&app).is_none());
        app["settings"]["stationSource"] = json!("");
        app["settings"]["token"] = json!("");
        assert!(Settings::read(&app).is_none());
    }

    #[test]
    fn upgrading_preserves_bucket_totals_during_rolling_checks() {
        let (c, cfg) = fixture();
        meta_set(&c, "backfill_done", "1");
        let mut old = [None; 19];
        old[0] = Some((NOW - 300) as f64);
        old[12] = Some(2.5);
        old[15] = Some(10.);
        old[17] = Some(5.);
        insert_checked(&c, &old, SRC_BACKFILL).unwrap();
        insert_checked(&c, &[Some(NOW as f64)], SRC_UDP).unwrap();
        let mut reply = data(&(1..=10).map(|i| NOW - 60 * i).collect::<Vec<_>>());
        for row in reply["obs"].as_array_mut().unwrap() {
            row[12] = json!(0.5);
            row[15] = json!(2);
        }
        tick(&c, &cfg, NOW, Request::Window(NOW - DAY + 1, NOW), reply);
        let summary: (i64, f64, i64) = c
            .query_row(
                "SELECT count(*),sum(rain),CAST(sum(strikes) AS INT) FROM obs",
                [],
                |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)),
            )
            .unwrap();
        assert_eq!(summary, (7, 5., 20));
    }

    #[test]
    fn empty_archive_can_cross_silent_days_and_continue_after_completion() {
        let (c, cfg) = fixture();
        meta_set(&c, "backfill_done", "1");
        assert_eq!(
            tick(
                &c,
                &cfg,
                NOW,
                Request::Window(NOW - DAY + 1, NOW),
                data(&[])
            ),
            Progress::More
        );
        tick(&c, &cfg, NOW, Request::Station, metadata(NOW - 4 * DAY));
        for i in 1..5 {
            let end = NOW - i * DAY;
            let rows = if i == 4 { data(&[end]) } else { data(&[]) };
            assert_eq!(
                tick(&c, &cfg, NOW, Request::Window(end - DAY + 1, end), rows),
                Progress::More
            );
        }
        let first = NOW - 5 * DAY;
        assert_eq!(
            tick(&c, &cfg, NOW, Request::Window(first, first), data(&[first])),
            Progress::Current
        );
        let received = NOW - 60;
        insert_checked(&c, &[Some(received as f64), Some(9.)], SRC_UDP).unwrap();
        assert_eq!(
            tick(
                &c,
                &cfg,
                NOW + 60,
                Request::Window(NOW - OVERLAP, NOW + 60),
                data(&[received, NOW, NOW + 60])
            ),
            Progress::Current
        );
        assert_eq!(stamp(&c), (first, NOW + 60));
        assert_eq!(
            c.query_row("SELECT src FROM obs WHERE ts=?1", [received], |r| r
                .get::<_, i64>(0))
                .unwrap(),
            SRC_UDP
        );
        assert_eq!(
            tick(
                &c,
                &cfg,
                NOW + 6 * 3600,
                Request::Window(NOW + 6 * 3600 - DAY + 1, NOW + 6 * 3600),
                data(&[NOW - 7200, NOW])
            ),
            Progress::Current
        );
        assert_eq!(
            c.query_row("SELECT count(*) FROM obs", [], |r| r.get::<_, i64>(0))
                .unwrap(),
            6
        );
    }
    #[test]
    fn resumes_offline_window_even_if_udp_is_already_current() {
        let (c, cfg) = fixture();
        meta_set(&c, "tempest_before", &(NOW - 9 * DAY).to_string());
        meta_set(&c, "tempest_floor", &(NOW - 9 * DAY).to_string());
        meta_set(&c, "tempest_forward", &(NOW - 2 * DAY).to_string());
        meta_set(&c, "backfill_done", "1");
        insert_checked(&c, &[Some(NOW as f64)], SRC_UDP).unwrap();
        let from = NOW - 2 * DAY - OVERLAP;
        assert_eq!(
            tick(
                &c,
                &cfg,
                NOW,
                Request::Window(from, from + DAY - 1),
                data(&[NOW - 2 * DAY + 60])
            ),
            Progress::More
        );
        let second = from + DAY - 1 - OVERLAP;
        assert_eq!(
            tick(
                &c,
                &cfg,
                NOW,
                Request::Window(second, second + DAY - 1),
                data(&[NOW - DAY])
            ),
            Progress::More
        );
        assert_eq!(
            tick(
                &c,
                &cfg,
                NOW,
                Request::Window(NOW - DAY + 1, NOW),
                data(&[NOW - 60])
            ),
            Progress::Current
        );
        assert_eq!(stamp(&c), (NOW - 2 * DAY + 60, NOW));
    }
    #[test]
    fn retention_bounds_the_last_batch() {
        let (c, mut cfg) = fixture();
        cfg.years = 1;
        let cutoff = NOW - 365 * DAY;
        meta_set(&c, "tempest_before", &(cutoff + 800).to_string());
        meta_set(&c, "tempest_floor", &(cutoff - DAY).to_string());
        meta_set(&c, "tempest_forward", &NOW.to_string());
        assert_eq!(
            tick(
                &c,
                &cfg,
                NOW,
                Request::Window(cutoff, cutoff + 799),
                data(&[cutoff])
            ),
            Progress::Current
        );
        cfg.years = 0;
        assert_eq!(
            tick(
                &c,
                &cfg,
                NOW,
                Request::Window(cutoff - DAY, cutoff - 1),
                data(&[])
            ),
            Progress::Current
        );
    }
    #[test]
    fn null_observations_mean_no_records_only_for_valid_responses() {
        let (c, cfg) = fixture();
        let mut reply = data(&[]);
        reply["obs"] = Value::Null;
        let mut missing = reply.clone();
        missing.as_object_mut().unwrap().remove("obs");
        assert_eq!(
            step(&c, &cfg, NOW, || Some(()), |_| Ok(missing)),
            Err(INVALID)
        );
        let mut failed = reply.clone();
        failed["status"]["status_code"] = json!(1);
        assert_eq!(
            step(&c, &cfg, NOW, || Some(()), |_| Ok(failed)),
            Err(INVALID)
        );
        assert!(meta_get(&c, "tempest_forward").is_none());
        assert_eq!(
            tick(&c, &cfg, NOW, Request::Window(NOW - DAY + 1, NOW), reply),
            Progress::More
        );
        assert_eq!(meta_get(&c, "tempest_forward"), Some(NOW.to_string()));
        assert_eq!(stamp(&c), (0, 0));
    }
    #[test]
    fn cancelled_backfill_never_requests_or_writes() {
        let (c, cfg) = fixture();
        assert_eq!(
            step(&c, &cfg, NOW, || None::<()>, |_| panic!("cancelled")),
            Ok(Progress::Cancelled)
        );
        let active = Cell::new(true);
        assert_eq!(
            step(
                &c,
                &cfg,
                NOW,
                || active.get().then_some(()),
                |_| {
                    active.set(false);
                    Ok(data(&[NOW]))
                }
            ),
            Ok(Progress::Cancelled)
        );
        assert_eq!(stamp(&c), (0, 0));
        assert!(meta_get(&c, "tempest_forward").is_none());
    }
    #[test]
    fn failure_rolls_back_records_and_cursors() {
        let (c, cfg) = fixture();
        for (field, bad) in [
            ("status", json!({"status_code":1})),
            ("device_id", json!(8)),
            ("type", json!("obs_air")),
            ("obs", json!([[NOW]])),
            ("bucket_step_minutes", json!(5)),
        ] {
            let mut j = data(&[NOW]);
            j[field] = bad;
            assert_eq!(step(&c, &cfg, NOW, || Some(()), |_| Ok(j)), Err(INVALID));
        }
        assert_eq!(
            step(&c, &cfg, NOW, || Some(()), |_| Ok(data(&[NOW, NOW + 60]))),
            Err(INVALID)
        );
        assert_eq!(
            step(&c, &cfg, NOW, || Some(()), |_| Err("network")),
            Err("network")
        );
        c.execute_batch("CREATE TRIGGER fail BEFORE INSERT ON meta WHEN NEW.key='tempest_forward' BEGIN SELECT RAISE(ABORT, 'simulated failure'); END;").unwrap();
        assert_eq!(
            step(&c, &cfg, NOW, || Some(()), |_| Ok(data(&[NOW]))),
            Err(STORAGE)
        );
        assert_eq!(stamp(&c), (0, 0));
        assert!(
            meta_get(&c, "tempest_forward").is_none() && meta_get(&c, "tempest_before").is_none()
        );
    }
}
