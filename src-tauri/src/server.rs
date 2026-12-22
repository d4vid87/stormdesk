// The LAN server: the dashboard, the hub's broadcasts, the archive and the settings blob, for
// every other screen in the house.
//
// v2 ran one thread over `incoming_requests()`, which meant a slow route stalled the page's own
// assets and ruled out anything long-lived. v3 runs a small pool and hands streams (SSE, CSV,
// database backups) to threads of their own. Request bodies have a separate bounded pool.
//
// Viewer weather routes stay open on the LAN. Configuration and maintenance routes are
// authenticated below; `/config-public` is the redacted viewer bootstrap.

use crate::ingest;
use crate::store;
use include_dir::{include_dir, Dir};
use sha2::{Digest, Sha256};
use std::collections::HashMap;
use std::io::{Read, Write};
use std::net::UdpSocket;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering};
use std::sync::mpsc::{sync_channel, SyncSender, TrySendError};
use std::sync::{Arc, Mutex};
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tiny_http::{Header, Request, Response, ResponseBox, Server};

/// The dashboard is embedded rather than resolved through Tauri: the headless build has no
/// Tauri to ask, and one source beats two that can disagree.
static SITE: Dir<'_> = include_dir!("$CARGO_MANIFEST_DIR/../site");

pub const DEFAULT_PORT: u16 = 8088;
const HUB_PORT: u16 = 50222;
/// Streams cost a thread each. Eight is more screens than any house has; the ninth is told so.
const MAX_SSE: usize = 8;
const MAX_DOWNLOADS: usize = 4;
const WORKERS: usize = 4;
const UPLOAD_WORKERS: usize = 2;
const BODY_DEADLINE: Duration = Duration::from_secs(30);
const RESTORE_DEADLINE: Duration = Duration::from_secs(30 * 60);
static TEMP_N: AtomicUsize = AtomicUsize::new(0);

pub struct State {
    /// Latest broadcast per packet type, as received. Raw JSON: the page already knows the
    /// Tempest tuple layouts, so re-modelling them in Rust would be two copies to keep in sync.
    pub packets: Mutex<HashMap<String, String>>,
    pub cfg_path: PathBuf,
    pub data_dir: PathBuf,
    /// The ingest path's connection, opened once and kept. Every reading used to open a fresh
    /// SQLite handle (file open, WAL header read, pragmas, schema check) a few times a second.
    /// ponytail: one writer mutex; per-thread connections if ingest ever exceeds a few rows/s.
    writer: Mutex<Option<rusqlite::Connection>>,
    sse: Mutex<Vec<(usize, SyncSender<String>)>>,
    sse_n: AtomicUsize,
    downloads: AtomicUsize,
    pub backfill: Mutex<&'static str>,
    pub(crate) config_write: Mutex<()>,
    pairing: Mutex<Option<PairCode>>,
    pair_failures: Mutex<HashMap<String, (u64, u8)>>,
    started: u64,
    pub maintenance: AtomicBool,
    archive_generation: AtomicUsize,
    // Do not let several cold daily aggregates occupy every ordinary HTTP worker.
    daily_build: Mutex<()>,
}

impl State {
    pub fn new(data_dir: PathBuf, cfg_path: PathBuf) -> Arc<State> {
        ensure_access(&cfg_path);
        Arc::new(State {
            packets: Mutex::new(HashMap::new()),
            cfg_path,
            data_dir,
            writer: Mutex::new(None),
            sse: Mutex::new(Vec::new()),
            sse_n: AtomicUsize::new(0),
            downloads: AtomicUsize::new(0),
            backfill: Mutex::new("off"),
            config_write: Mutex::new(()),
            pairing: Mutex::new(None),
            pair_failures: Mutex::new(HashMap::new()),
            started: now(),
            maintenance: AtomicBool::new(false),
            archive_generation: AtomicUsize::new(0),
            daily_build: Mutex::new(()),
        })
    }

    /// Fan one event out to every listening screen. A client that can't keep up with 64 queued
    /// events is gone or wedged — drop it rather than grow a queue nobody reads.
    pub fn broadcast(&self, event: &str, data: &str) {
        let frame = format!("event: {event}\ndata: {data}\n\n");
        if let Ok(mut subs) = self.sse.lock() {
            subs.retain(|(_, tx)| tx.try_send(frame.clone()).is_ok());
        }
    }

    pub fn db(&self) -> Option<rusqlite::Connection> {
        store::open(&store::station_db_path(&self.data_dir, &self.cfg_path)).ok()
    }

    pub fn archive_accepts(&self, conn: &rusqlite::Connection) -> bool {
        self.archive_accepts_as(conn, &station_fingerprint(&self.cfg_path))
    }

    pub fn archive_accepts_as(&self, conn: &rusqlite::Connection, fallback: &str) -> bool {
        let configured = station_fingerprint(&self.cfg_path);
        let wanted = if configured == "none" { fallback } else { &configured };
        if wanted == "none" {
            return false;
        }
        match store::meta_get(conn, "station_fingerprint") {
            Some(bound) => bound == wanted,
            None => {
                store::meta_set(conn, "station_fingerprint", wanted);
                true
            }
        }
    }

    /// Run one write against the kept-open writer connection, opening it on first use.
    pub fn with_db<T>(&self, f: impl FnOnce(&mut rusqlite::Connection) -> T) -> Option<T> {
        let mut slot = self.writer.lock().ok()?;
        let path = store::station_db_path(&self.data_dir, &self.cfg_path);
        if slot.as_ref().and_then(|c| c.path()).map(Path::new) != Some(path.as_path()) {
            *slot = store::open(&path).ok();
        }
        slot.as_mut().map(f)
    }
}

pub(crate) fn station_fingerprint(path: &Path) -> String {
    let cfg: serde_json::Value = serde_json::from_str(&read_config(path)).unwrap_or_default();
    station_fingerprint_value(&cfg)
}

fn station_fingerprint_value(cfg: &serde_json::Value) -> String {
    let s = &cfg["settings"];
    let get = |key: &str| s[key].as_str().filter(|v| !v.trim().is_empty());
    let source = get("stationSource").unwrap_or("tempest");
    let id = match source {
        "tempest" => get("deviceId").or_else(|| get("stationId")),
        "wll" => get("wllHost"),
        "lacrosse" => get("lacrosseEmail"),
        _ => get("stationId").or_else(|| get("ingestKey")),
    }.unwrap_or("");
    if id.is_empty() && matches!(source, "ecowitt" | "push") {
        if let Some(mac) = get("ecowittMac") { return format!("{source}:mac:{}", mac.trim().replace([':', '-'], "").to_ascii_uppercase()); }
    }
    if id.is_empty() && source == "awn" {
        if let Some(key) = get("awnApiKey") { return format!("awn:{}", token_hash(key)); }
    }
    if id.is_empty() { "none".into() } else { format!("{source}:{id}") }
}

fn accepts_udp(cfg: &serde_json::Value, packet: &serde_json::Value) -> bool {
    if !matches!(packet["type"].as_str(), Some("obs_st" | "rapid_wind" | "evt_strike" | "evt_precip" | "device_status" | "hub_status" | "obs_air" | "obs_sky")) {
        return false;
    }
    let s = &cfg["settings"];
    if s["stationSource"].as_str().is_some_and(|v| !v.is_empty() && v != "tempest") { return false; }
    let configured = s["deviceId"].as_str().filter(|v| !v.is_empty());
    let Some(id) = configured else { return station_fingerprint_value(cfg) == "none"; };
    // Numeric REST device IDs are absent from real UDP broadcasts. Only metadata obtained for
    // the selected device may bind its serial; never learn an identity from a nearby hub.
    if s["serialDeviceId"].as_str() != Some(id) { return false; }
    let serial = packet["serial_number"].as_str().filter(|v| !v.is_empty());
    let device = s["deviceSerial"].as_str().filter(|v| !v.is_empty());
    let hub = s["hubSerial"].as_str().filter(|v| !v.is_empty());
    if packet["type"] == "hub_status" { return hub.is_some() && serial == hub; }
    device.is_some() && serial == device
        && hub.map(|expected| packet["hub_sn"].as_str() == Some(expected)).unwrap_or(true)
}

// Runs outside the receiver: old/headless installations can resolve the binding without a
// dashboard open, and a slow cloud lookup cannot stall local UDP observations.
fn resolve_udp_serials(state: &Arc<State>, fetch: impl FnOnce(&str, &str) -> Option<serde_json::Value>) {
    let before: serde_json::Value = serde_json::from_str(&read_config(&state.cfg_path)).unwrap_or_default();
    let s = &before["settings"];
    if s["stationSource"].as_str().is_some_and(|v| !v.is_empty() && v != "tempest") { return; }
    let Some(device) = s["deviceId"].as_str().filter(|v| !v.is_empty()) else { return; };
    if s["serialDeviceId"].as_str() == Some(device) && s["deviceSerial"].as_str().is_some_and(|v| !v.is_empty()) { return; }
    let Some(station) = s["stationId"].as_str().filter(|v| !v.is_empty() && v.bytes().all(|b| b.is_ascii_digit())) else { return; };
    let Some(token) = s["token"].as_str().filter(|v| !v.is_empty()) else { return; };
    let Some(body) = fetch(station, token) else { return; };
    let Some(devices) = body["stations"].as_array().and_then(|stations| stations.iter().find(|st| st["station_id"].as_i64().map(|id| id.to_string()).as_deref() == Some(station)))
        .and_then(|st| st["devices"].as_array()) else { return; };
    let Some(selected) = devices.iter().find(|d| d["device_id"].as_i64().map(|id| id.to_string()).as_deref() == Some(device)) else { return; };
    let Some(serial) = selected["serial_number"].as_str().filter(|v| !v.is_empty()) else { return; };
    let hubs: Vec<&str> = devices.iter().filter(|d| d["device_type"] == "HB").filter_map(|d| d["serial_number"].as_str()).collect();
    let hub = selected["hub_sn"].as_str().filter(|v| !v.is_empty())
        .or_else(|| if hubs.len() == 1 { Some(hubs[0]) } else { None }).unwrap_or("");
    let _config = state.config_write.lock().unwrap_or_else(|e| e.into_inner());
    let mut current: serde_json::Value = serde_json::from_str(&read_config(&state.cfg_path)).unwrap_or_default();
    // A request started before a station/credential change may not update the new selection.
    for key in ["stationSource", "stationId", "deviceId", "token"] {
        if current["settings"][key] != before["settings"][key] { return; }
    }
    current["settings"]["deviceSerial"] = serial.into();
    current["settings"]["hubSerial"] = hub.into();
    current["settings"]["serialDeviceId"] = device.into();
    let _ = write_atomic(&state.cfg_path, &current.to_string());
}

#[derive(Clone)]
struct PairCode {
    code: String,
    expires: u64,
}

fn consume_pair(active: &mut Option<PairCode>, code: &str, at: u64) -> bool {
    let matches = active.as_ref().is_some_and(|p| p.expires >= at && p.code == code);
    if matches { active.take(); }
    matches
}

fn permit_pair_attempt(attempts: &mut HashMap<String, (u64, u8)>, source: &str, at: u64) -> bool {
    attempts.retain(|_, (started, _)| at.saturating_sub(*started) <= 600);
    // Never evict an active limit to make room: an IP flood cannot reset a previous limit.
    if !attempts.contains_key(source) && attempts.len() >= 1024 { return false; }
    let entry = attempts.entry(source.to_owned()).or_insert((at, 0));
    if entry.1 >= 8 { return false; }
    entry.1 += 1;
    true
}

struct DownloadPermit(Arc<State>);

impl DownloadPermit {
    fn acquire(state: &Arc<State>) -> Option<Self> {
        state.downloads.fetch_update(Ordering::Relaxed, Ordering::Relaxed,
            |n| (n < MAX_DOWNLOADS).then_some(n + 1)).ok()?;
        Some(Self(state.clone()))
    }
}

impl Drop for DownloadPermit {
    fn drop(&mut self) { self.0.downloads.fetch_sub(1, Ordering::Relaxed); }
}

fn random_hex(bytes: usize) -> Option<String> {
    let mut raw = vec![0u8; bytes];
    getrandom::getrandom(&mut raw).ok()?;
    Some(raw.iter().map(|b| format!("{b:02x}")).collect())
}

fn token_hash(token: &str) -> String {
    format!("{:x}", Sha256::digest(token.as_bytes()))
}

fn bearer(req: &Request) -> Option<&str> {
    req.headers()
        .iter()
        .find(|h| h.field.equiv("Authorization"))
        .and_then(|h| h.value.as_str().strip_prefix("Bearer "))
}

fn loopback(req: &Request) -> bool {
    req.remote_addr()
        .map(|a| a.ip().is_loopback())
        .unwrap_or(false)
}

fn loopback_host(req: &Request) -> bool {
    let Some(host) = req.headers().iter().find(|h| h.field.equiv("Host")).map(|h| h.value.as_str()) else { return false; };
    let authority = host.to_ascii_lowercase();
    if authority == "localhost" || authority.strip_prefix("localhost:").is_some_and(|port| port.parse::<u16>().is_ok()) {
        return true;
    }
    authority.parse::<std::net::SocketAddr>().map(|addr| addr.ip().is_loopback())
        .or_else(|_| authority.trim_start_matches('[').trim_end_matches(']').parse::<std::net::IpAddr>().map(|ip| ip.is_loopback()))
        .unwrap_or(false)
}

fn editor_allowed(cfg: &serde_json::Value, token: &str) -> bool {
    let hash = token_hash(token);
    cfg.pointer("/_access/editors").and_then(|v| v.as_array()).is_some_and(|list| {
        list.iter().any(|e| e["hash"].as_str() == Some(hash.as_str()) && e["revoked"].as_bool() != Some(true))
    })
}

// A web page does not inherit the owner's authority just because its request reaches loopback.
fn trusted_browser(req: &Request) -> bool {
    let value = |name: &str| req.headers().iter()
        .find(|h| h.field.as_str().as_str().eq_ignore_ascii_case(name))
        .map(|h| h.value.as_str());
    match value("Origin") {
        Some("tauri://localhost" | "http://tauri.localhost" | "https://tauri.localhost") => true,
        Some(origin) => origin.strip_prefix("http://").or_else(|| origin.strip_prefix("https://"))
            .zip(value("Host"))
            .is_some_and(|(authority, host)| !authority.contains(['/', '?', '#', '@']) && authority.eq_ignore_ascii_case(host)),
        None => !matches!(value("Sec-Fetch-Site"), Some("cross-site" | "same-site")),
    }
}

fn authorized(state: &State, req: &Request) -> bool {
    let browser_trusted = trusted_browser(req);
    // Host is independent of Origin: matching attacker-controlled headers are a DNS-rebinding
    // request, not the local owner. A custom reverse proxy must use an explicit editor token.
    let local_owner = loopback(req) && loopback_host(req);
    if local_owner && browser_trusted {
        return true;
    }
    let cfg: serde_json::Value =
        serde_json::from_str(&read_config(&state.cfg_path)).unwrap_or_default();
    if cfg
        .pointer("/settings/legacyLanAccess")
        .and_then(|v| v.as_bool())
        == Some(true) && browser_trusted && (!loopback(req) || local_owner)
    {
        return true;
    }
    let Some(token) = bearer(req) else {
        return false;
    };
    let hash = token_hash(token);
    let ok = editor_allowed(&cfg, token);
    if ok {
        let _guard = state.config_write.lock().unwrap_or_else(|e| e.into_inner());
        let mut current: serde_json::Value = serde_json::from_str(&read_config(&state.cfg_path)).unwrap_or_default();
        if let Some(editor) = current.pointer_mut("/_access/editors").and_then(|v| v.as_array_mut())
            .and_then(|list| list.iter_mut().find(|e| e["hash"].as_str() == Some(hash.as_str()))) {
            let seen = editor["lastSeen"].as_u64().unwrap_or(0);
            if now().saturating_sub(seen) >= 300 {
                editor["lastSeen"] = now().into();
                let _ = write_atomic(&state.cfg_path, &current.to_string());
            }
        }
    }
    ok
}

fn private_route(path: &str, method: &tiny_http::Method) -> bool {
    path == "/history/review"
        || path == "/diag"
        || path == "/health"
        || path == "/health/action"
        || path.starts_with("/ha/")
        || path == "/alerts/test"
        || path.starts_with("/discover/")
        || path.starts_with("/backup")
        || path.starts_with("/restore/")
        || path.starts_with("/archive/")
        || path == "/history.csv"
        || path == "/pair/start"
        || path.starts_with("/pair/devices")
        || (path == "/config" && *method != tiny_http::Method::Options)
}

fn now() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

pub fn epoch() -> u64 {
    now()
}

/// Day of month, hour and minute in UTC, which is the only calendar arithmetic left outside
/// SQLite — CWOP timestamps its reports this way. Howard Hinnant's civil-from-days, because std
/// has no calendar and a date crate for six lines would be a dependency to keep updated forever.
pub fn utc_dhm(epoch: i64) -> (u32, u32, u32) {
    let (_, _, d, h, mi, _) = utc_ymdhms(epoch);
    (d, h, mi)
}

/// The same civil-from-days, with the year and month the Weather Underground protocol wants in
/// its `dateutc` (`YYYY-MM-DD HH:MM:SS`).
pub fn utc_ymdhms(epoch: i64) -> (i64, u32, u32, u32, u32, u32) {
    let days = epoch.div_euclid(86_400);
    let secs = epoch.rem_euclid(86_400);
    let z = days + 719_468;
    let era = if z >= 0 { z } else { z - 146_096 } / 146_097;
    let doe = (z - era * 146_097) as u64;
    let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146_096) / 365;
    let y = yoe as i64 + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = (doy - (153 * mp + 2) / 5 + 1) as u32;
    let m = if mp < 10 { mp + 3 } else { mp - 9 } as u32;
    (
        if m <= 2 { y + 1 } else { y },
        m,
        d,
        (secs / 3600) as u32,
        ((secs % 3600) / 60) as u32,
        (secs % 60) as u32,
    )
}

fn header(k: &str, v: &str) -> Header {
    Header::from_bytes(k.as_bytes(), v.as_bytes()).unwrap()
}

fn json(body: String) -> ResponseBox {
    Response::from_string(body)
        .with_header(header("Content-Type", "application/json"))
        .with_header(header("Access-Control-Allow-Origin", "*"))
        .boxed()
}

// --- Config ---

/// Strip every credential out of the settings blob for the public dashboard.
///
/// Deny by key name, and the keys are listed here rather than derived: a future setting that
/// holds a secret has to be added to this list, and a test below fails loudly if the token ever
/// survives. Anything not recognised is kept — the public page still needs the station's
/// coordinates and units to render.
///
/// `cwopId` is deliberately absent: a CWOP callsign is public by design (the network's passcode
/// for receive-only stations is the constant -1), and redacting it would only break the badge.
const SECRET_KEYS: [&str; 16] = [
    "token",
    "ecowittAppKey",
    "ecowittApiKey",
    "ecowittMac",
    "mqttUser",
    "mqttPass",
    "haToken",
    "ntfyTopic",
    "webhookUrl",
    // The other brands' credentials: two Ambient Weather Network keys, a La Crosse account,
    // and the shared secret a console puts in its upload path.
    "awnApiKey",
    "awnAppKey",
    "lacrosseEmail",
    "lacrossePass",
    "ingestKey",
    // Upload keys for the relay. The station ids are public (they name your station on both
    // sites); the keys are what stop anyone else from posting as you.
    "wuKey",
    "pwsKey",
];

fn redact(config_json: &str) -> String {
    let Ok(mut v) = serde_json::from_str::<serde_json::Value>(config_json) else {
        return "{}".into();
    };
    if let Some(s) = v.get_mut("settings").and_then(|s| s.as_object_mut()) {
        if let Some(profiles)=s.get_mut("savedStations").and_then(|v|v.as_array_mut()) {
            for profile in profiles { if let Some(p)=profile.get_mut("profile").and_then(|v|v.as_object_mut()) { for k in SECRET_KEYS { p.remove(k); } } }
        }
        for k in SECRET_KEYS {
            if s.contains_key(k) {
                s.insert(k.into(), serde_json::Value::String(String::new()));
            }
        }
    }
    v.as_object_mut().map(|o| o.remove("_access"));
    v.to_string()
}

fn read_config(path: &Path) -> String {
    std::fs::read_to_string(path).unwrap_or_else(|_| "{}".into())
}

fn ensure_access(path: &Path) {
    #[cfg(unix)]
    { use std::os::unix::fs::PermissionsExt; let _ = std::fs::set_permissions(path, std::fs::Permissions::from_mode(0o600)); }
    let existed = path.is_file();
    let mut cfg: serde_json::Value =
        serde_json::from_str(&read_config(path)).unwrap_or_else(|_| serde_json::json!({}));
    if !cfg.is_object() {
        cfg = serde_json::json!({});
    }
    if cfg.pointer("/_access/adminHash").is_some() {
        return;
    }
    let Some(admin) = random_hex(32) else { return };
    let root = cfg.as_object_mut().unwrap();
    root.insert(
        "_access".into(),
        serde_json::json!({"adminHash": token_hash(&admin), "editors": []}),
    );
    let settings = root
        .entry("settings")
        .or_insert_with(|| serde_json::json!({}))
        .as_object_mut()
        .unwrap();
    settings
        .entry("legacyLanAccess")
        .or_insert((existed).into());
    let _ = write_atomic(path, &cfg.to_string());
}

fn save_editor(state: &State, name: &str, token: &str) -> Option<String> {
    let _guard = state.config_write.lock().ok()?;
    let mut cfg: serde_json::Value = serde_json::from_str(&read_config(&state.cfg_path)).ok()?;
    let editors = cfg.pointer_mut("/_access/editors")?.as_array_mut()?;
    let id = random_hex(8)?;
    editors.push(serde_json::json!({
        "id": id, "name": name.chars().take(80).collect::<String>(),
        "hash": token_hash(token), "paired": now(), "lastSeen": now(), "revoked": false
    }));
    write_atomic(&state.cfg_path, &cfg.to_string()).ok()?;
    Some(id)
}

fn pairing_response(state: &State, req: &Request, body: &str) -> ResponseBox {
    let source = req
        .remote_addr()
        .map(|a| a.ip().to_string())
        .unwrap_or_else(|| "unknown".into());
    let input: serde_json::Value = serde_json::from_str(body).unwrap_or_default();
    let code = input["code"].as_str().unwrap_or("");
    let name = input["name"].as_str().unwrap_or("Household device");
    {
        let mut failures = state
            .pair_failures
            .lock()
            .unwrap_or_else(|e| e.into_inner());
        if !permit_pair_attempt(&mut failures, &source, now()) {
            return Response::empty(429).boxed();
        }
    }
    let valid = state.pairing.lock().ok()
        .map(|mut active| consume_pair(&mut active, code, now()))
        .unwrap_or(false);
    if !valid {
        return Response::empty(401).boxed();
    }
    let Some(token) = random_hex(32) else {
        return Response::empty(500).boxed();
    };
    let Some(id) = save_editor(state, name, &token) else {
        return Response::empty(500).boxed();
    };
    json(serde_json::json!({"token":token,"id":id}).to_string())
}

fn devices_json(state: &State) -> String {
    let cfg: serde_json::Value =
        serde_json::from_str(&read_config(&state.cfg_path)).unwrap_or_default();
    let devices = cfg
        .pointer("/_access/editors")
        .and_then(|v| v.as_array())
        .cloned()
        .unwrap_or_default()
        .into_iter()
        .filter(|e| e["revoked"].as_bool() != Some(true))
        .map(|e| {
            serde_json::json!({
                "id": e["id"], "name": e["name"], "paired": e["paired"], "lastSeen": e["lastSeen"]
            })
        })
        .collect::<Vec<_>>();
    serde_json::json!({"devices":devices}).to_string()
}

fn write_atomic(path: &Path, text: &str) -> std::io::Result<()> {
    if let Some(d) = path.parent() {
        std::fs::create_dir_all(d)?;
    }
    let tmp = path.with_extension(format!(
        "json.tmp.{}.{}", std::process::id(),
        TEMP_N.fetch_add(1, Ordering::Relaxed)
    ));
    let mut file = crate::private_file(&tmp)?;
    file.write_all(text.as_bytes())?;
    file.sync_all()?;
    drop(file);
    match std::fs::rename(&tmp, path) {
        Ok(()) => Ok(()),
        // Windows does not replace an existing destination. Keep the old file until the new one
        // is in place, and put it back if that second rename fails.
        Err(_) if path.exists() => {
            let old = path.with_extension("json.prev");
            let _ = std::fs::remove_file(&old);
            std::fs::rename(path, &old)?;
            match std::fs::rename(&tmp, path) {
                Ok(()) => {
                    let _ = std::fs::remove_file(old);
                    Ok(())
                }
                Err(next) => {
                    let _ = std::fs::rename(old, path);
                    Err(next)
                }
            }
        }
        Err(e) => Err(e),
    }
}

/// Merge a settings write.
///
/// A v3 client sends only what it changed, tagged with the `_rev` it last saw, and gets the
/// merged blob back. A v2 client sends the whole blob with no `_rev` and gets its 204 — that
/// path has to keep working unchanged, because those clients are already installed and their
/// window into this house is this one route.
fn write_config(path: &Path, body: &str) -> Option<(u16, String, u64)> {
    let incoming = serde_json::from_str::<serde_json::Value>(body).ok()?;
    let obj = incoming.as_object()?;
    let mut current: serde_json::Value =
        serde_json::from_str(&read_config(path)).unwrap_or_else(|_| serde_json::json!({}));
    if !current.is_object() {
        current = serde_json::json!({});
    }
    let delta = obj.contains_key("_rev");
    let current_rev = current.get("_rev").and_then(|r| r.as_u64()).unwrap_or(0);
    if delta && obj.get("_rev").and_then(|r| r.as_u64()) != Some(current_rev) {
        return Some((409, current.to_string(), current_rev));
    }
    let rev = current_rev + 1;
    let merged = if delta {
        let target = current.as_object_mut().unwrap();
        for (k, v) in obj {
            if k != "_rev" {
                if k == "settings" {
                    let shared = target
                        .entry(k.clone())
                        .or_insert_with(|| serde_json::json!({}));
                    if let (Some(dst), Some(src)) = (shared.as_object_mut(), v.as_object()) {
                        for (field, value) in src {
                            dst.insert(field.clone(), value.clone());
                        }
                    }
                } else {
                    target.insert(k.clone(), v.clone());
                }
            }
        }
        current
    } else {
        let mut replacement = incoming.clone();
        if let Some(access) = current.get("_access").cloned() {
            replacement
                .as_object_mut()?
                .insert("_access".into(), access);
        }
        replacement
    };
    let mut merged = merged;
    merged.as_object_mut()?.insert("_rev".into(), rev.into());
    let text = merged.to_string();
    write_atomic(path, &text).ok()?;
    Some(if delta {
        (200, text, rev)
    } else {
        (204, String::new(), rev)
    })
}

// --- Server-sent events ---

/// One screen's event stream.
///
/// The socket is written by hand rather than through a `Response`: tiny_http chunk-encodes a
/// body of unknown length through a buffer it only flushes when the response ends, which for a
/// stream that never ends means nothing is ever delivered. Identity encoding terminated by the
/// close is what EventSource wants anyway.
///
/// The 15-second comment is the keepalive: without a write, a peer that vanished behind a NAT
/// sits here holding a thread and a slot until the kernel gives up on the socket.
fn sse(state: &Arc<State>, req: Request) {
    sse_with_heartbeat(state, req, Duration::from_secs(15));
}

fn sse_with_heartbeat(state: &Arc<State>, req: Request, heartbeat: Duration) {
    if state.sse_n.fetch_add(1, Ordering::Relaxed) >= MAX_SSE {
        state.sse_n.fetch_sub(1, Ordering::Relaxed);
        let _ = req.respond(Response::empty(503));
        return;
    }
    let (tx, rx) = sync_channel::<String>(64);
    let id = TEMP_N.fetch_add(1, Ordering::Relaxed);
    if let Ok(mut subs) = state.sse.lock() {
        subs.push((id, tx));
    }
    let state = state.clone();
    // Its own thread for as long as the screen is open — a worker parked here would be a
    // quarter of the pool gone until someone closed a tab.
    std::thread::spawn(move || {
        let mut w = req.into_writer();
        let ok = w
            .write_all(
                b"HTTP/1.1 200 OK\r\nContent-Type: text/event-stream\r\nCache-Control: no-cache\r\n\
                  Access-Control-Allow-Origin: *\r\nConnection: close\r\n\r\n",
            )
            .and_then(|_| w.flush())
            .is_ok();
        if ok {
            loop {
                let frame = match rx.recv_timeout(heartbeat) {
                    Ok(f) => f,
                    Err(std::sync::mpsc::RecvTimeoutError::Timeout) => ": ping\n\n".into(),
                    Err(_) => break,
                };
                if w.write_all(frame.as_bytes())
                    .and_then(|_| w.flush())
                    .is_err()
                {
                    break;
                }
            }
        }
        // Quiet stations may never broadcast again; retire the queue when its client leaves.
        if let Ok(mut subs) = state.sse.lock() { subs.retain(|(other, _)| *other != id); }
        state.sse_n.fetch_sub(1, Ordering::Relaxed);
    });
}

// --- Routes ---

pub fn query(url: &str, key: &str) -> Option<String> {
    url.split('?')
        .nth(1)?
        .split('&')
        .find_map(|kv| kv.strip_prefix(&format!("{key}=")))
        .map(String::from)
}

/// The archive window a `/history/tuples` request is asking for.
///
/// `hours` is the old contract and still the default; `from`+`to` is what a click on a chart
/// point sends. A week is the cap either way — the page draws pixels, not a data dump — and an
/// explicit range keeps its `to` end, because that is the moment the viewer clicked. Without a
/// `to` there is no upper bound at all: a hub whose clock runs a few seconds fast would otherwise
/// lose the newest row it just wrote.
pub fn window(url: &str, now: u64) -> (i64, i64) {
    let n = |k| query(url, k).and_then(|v| v.parse::<i64>().ok());
    match (n("from"), n("to")) {
        (Some(from), Some(to)) => (to.saturating_sub(168 * 3600).max(from), to),
        _ => {
            let hours = n("hours").unwrap_or(3).clamp(1, 168);
            (now as i64 - hours * 3600, i64::MAX)
        }
    }
}

fn asset(path: &str) -> Option<(Vec<u8>, &'static str)> {
    let rel = path.trim_start_matches('/');
    let rel = if rel.is_empty() { "index.html".to_owned() }
        else if rel.ends_with('/') { format!("{rel}index.html") }
        else { rel.to_owned() };
    // The site is baked in at compile time, so editing a file would otherwise mean rebuilding
    // the binary to see it. `WD_SITE_DIR` serves from disk instead — development only; nothing
    // sets it in a release.
    let live = std::env::var("WD_SITE_DIR")
        .ok()
        .map(|d| Path::new(&d).join(&rel));
    let bytes = match live {
        Some(p) if p.is_file() => std::fs::read(p).ok()?,
        _ => SITE.get_file(&rel)?.contents().to_vec(),
    };
    let mime = match Path::new(&rel)
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("")
    {
        "html" => "text/html",
        "js" | "mjs" => "text/javascript",
        "css" => "text/css",
        "svg" => "image/svg+xml",
        "json" => "application/json",
        "webmanifest" => "application/manifest+json",
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "ico" => "image/x-icon",
        "woff2" => "font/woff2",
        _ => "application/octet-stream",
    };
    Some((bytes, mime))
}

/// Version plus length: the site is baked into the binary, so a file can only change when the
/// binary does — and a length catches a `WD_SITE_DIR` edit during development.
pub fn etag(len: usize) -> String {
    format!("\"{}-{}\"", env!("CARGO_PKG_VERSION"), len)
}

/// Fonts and icons never change under a given URL and a week is invisible to anyone. Code and
/// markup must always be revalidated, or a fixed bug would stay fixed only on the machines that
/// happened to go offline.
pub fn cache_policy(mime: &str) -> &'static str {
    match mime {
        "font/woff2" | "image/png" | "image/x-icon" | "image/jpeg" => "public, max-age=604800",
        _ => "no-cache",
    }
}

fn if_none_match(req: &tiny_http::Request) -> Option<String> {
    req.headers()
        .iter()
        .find(|h| h.field.equiv("If-None-Match"))
        .map(|h| h.value.as_str().to_string())
}

fn not_modified(tag: &str, mime: &str) -> ResponseBox {
    Response::empty(304)
        .with_header(header("ETag", tag))
        .with_header(header("Cache-Control", cache_policy(mime)))
        .boxed()
}

/// The one place the running version comes from. Injected into every page we serve, and into
/// the desktop window separately (`gui.rs`) — that window loads the site over Tauri's asset
/// protocol and never touches this server.
pub fn ver_script() -> String {
    format!("window.__WD_VER='{}';", env!("CARGO_PKG_VERSION"))
}

/// Where this page should send its own requests.
///
/// Normally nowhere in particular: the page is served from the same origin as `/config` and
/// `/history`, so a bare path works and `__WD_SRV` stays empty. Home Assistant's Ingress is the
/// exception — it serves the add-on under `/api/hassio_ingress/<token>/` and tells us so in a
/// header, so a request to `/config` would leave the add-on entirely and 404 against Home
/// Assistant itself. Handing the page the prefix is the whole of Ingress support; every asset in
/// `index.html` is already a relative URL.
///
/// The token is Home Assistant's, changes per session, and is only ever echoed back into the page
/// that was served with it.
fn srv_script(req: &tiny_http::Request) -> String {
    req.headers()
        .iter()
        .find(|h| h.field.equiv("X-Ingress-Path"))
        .and_then(|h| ingress_prefix(h.value.as_str()))
        .map(|p| format!("window.__WD_SRV='{p}';"))
        .unwrap_or_default()
}

/// A path prefix we are willing to write into a `<script>`, or nothing.
///
/// It goes inside a single-quoted JavaScript string, so anything that could end that string early
/// is refused outright rather than escaped: this value arrives in a header, and a header is
/// whatever the other end felt like sending. Ingress paths are `/api/hassio_ingress/<token>` and
/// contain none of it.
fn ingress_prefix(raw: &str) -> Option<String> {
    let p = raw.trim().trim_end_matches('/');
    if p.is_empty() || !p.starts_with('/') {
        return None;
    }
    if p.contains(['"', '\'', '\\', '<', '>', '\n', '\r']) {
        return None;
    }
    Some(p.to_string())
}

/// Every spelling a console might report on. Firmware varies more than the protocols do: some
/// Weather Underground clones post to `/updateweatherstation.php` with no prefix, some to
/// `/weatherstation/updateweatherstation.php?...`, and Ecowitt's `/data/report/` shows up with
/// and without its trailing slash. Answering all of them is free — `ingest::accept` rejects
/// anything that isn't a weather report, and `ingestKey` still applies.
fn is_ingest_path(path: &str) -> bool {
    path == "/ingest"
        || path.starts_with("/ingest/")
        || path.trim_end_matches('/') == "/data/report"
        || path.starts_with("/weatherstation/")
        || path == "/updateweatherstation.php"
}

fn restore_bundle(state: &State, path: &Path, recovery: &Path) -> Result<(), String> {
    store::inspect_bundle(path)?;
    let config = store::bundle_config(path)?;
    let parsed: serde_json::Value = serde_json::from_str(&config).map_err(|_|"Invalid settings")?;
    let backup = rusqlite::Connection::open_with_flags(path,rusqlite::OpenFlags::SQLITE_OPEN_READ_ONLY).map_err(|_|"Backup unavailable")?;
    let configured = station_fingerprint_value(&parsed);
    let identity = store::meta_get(&backup,"station_fingerprint").unwrap_or_else(||configured.clone());
    if configured != "none" && identity != configured { return Err("Backup station and settings disagree".into()); }
    let _config = state.config_write.lock().unwrap_or_else(|e|e.into_inner());
    state.maintenance.store(true, Ordering::SeqCst);
    state.archive_generation.fetch_add(1, Ordering::SeqCst);
    let result = (|| {
        let old_config = read_config(&state.cfg_path);
        let _current_path = store::station_db_path(&state.data_dir, &state.cfg_path);
        let target_path = store::station_db_path_for(&state.data_dir, &identity);
        let target = store::open(&target_path).map_err(|_|"Target archive unavailable")?;
        let target_recovery = recovery.with_extension("target.wdbak");
        // Keep the active station and the overwritten target independently recoverable.
        let ok = state.with_db(|current| {
            store::bundle_to(current,recovery,&old_config)?;
            store::bundle_to(&target,&target_recovery,&config)?;
            store::replace_from_bundle(&target,path)?;
            if write_atomic(&state.cfg_path,&config).is_err() {
                store::replace_from_bundle(&target,&target_recovery)?;
                return Err(rusqlite::Error::InvalidQuery);
            }
            Ok::<(),rusqlite::Error>(())
        }).ok_or("Archive unavailable")?;
        ok.map_err(|_|"Restore failed; recovery backups were retained")?;
        let kept_target = state.data_dir.join("pre-restore-target.wdbak");
        let _ = std::fs::remove_file(&kept_target);
        let _ = std::fs::rename(&target_recovery, kept_target);
        state.packets.lock().unwrap_or_else(|e|e.into_inner()).clear();
        *state.backfill.lock().unwrap_or_else(|e|e.into_inner()) = "off";
        Ok(())
    })();
    state.maintenance.store(false, Ordering::SeqCst);
    result
}

fn staged_restore(state: &State, id: &str) -> Option<PathBuf> {
    if id.is_empty() || !id.bytes().all(|b| b.is_ascii_digit() || b == b'-') {
        return None;
    }
    Some(state.data_dir.join(format!("restore-{id}.wdbak")))
}

fn cleanup_restores(state: &State) {
    let Ok(files) = std::fs::read_dir(&state.data_dir) else {
        return;
    };
    for entry in files.flatten() {
        let path = entry.path();
        let old = entry
            .metadata()
            .ok()
            .and_then(|m| m.modified().ok())
            .and_then(|t| SystemTime::now().duration_since(t).ok())
            .map(|d| d.as_secs() > 3600)
            .unwrap_or(false);
        if old
            && path
                .file_name()
                .and_then(|n| n.to_str())
                .map(|n| n.starts_with("restore-") && n.ends_with(".wdbak"))
                .unwrap_or(false)
        {
            let _ = std::fs::remove_file(path);
        }
    }
}

fn health_json(state: &State) -> String {
    let db = state.db();
    let archive = db
        .as_ref()
        .map(|c| store::health(c, &store::station_db_path(&state.data_dir, &state.cfg_path)))
        .unwrap_or_else(|| serde_json::json!({ "ok": false, "check": "unavailable" }));
    let diag = serde_json::from_str::<serde_json::Value>(&ingest::diag_json()).unwrap_or_default();
    let cfg = serde_json::from_str::<serde_json::Value>(&read_config(&state.cfg_path))
        .unwrap_or_default();
    let configured = |k: &str| {
        cfg.pointer(&format!("/settings/{k}"))
            .and_then(|v| v.as_str())
            .map(|v| !v.is_empty())
            .unwrap_or(false)
    };
    serde_json::json!({
        "version": env!("CARGO_PKG_VERSION"), "uptime": now().saturating_sub(state.started),
        "archive": { "health": archive, "stationFingerprint": db.as_ref().and_then(|c| store::meta_get(c, "station_fingerprint")),
            "configuredFingerprint": station_fingerprint(&state.cfg_path),
            "identityMatches": db.as_ref().map(|c| state.archive_accepts(c)).unwrap_or(false) }, "ingest": diag,
        "integrations": {
            "mqtt": { "configured": configured("mqttUrl"), "ok": diag.pointer("/mqtt/ok").and_then(|v| v.as_bool()) },
            "homeAssistant": { "configured": configured("haUrl") && configured("haToken") },
            "push": { "configured": configured("ntfyTopic") || configured("webhookUrl") || configured("mqttUrl"),
                "ok": diag.pointer("/alerts/ok").and_then(|v| v.as_bool()) }
        },
        "backfill": *state.backfill.lock().unwrap_or_else(|e| e.into_inner())
    }).to_string()
}

/// An incomplete body can contain valid JSON. Never apply that prefix after a read failure.
fn read_body(req: &mut Request, limit: u64) -> Option<String> {
    let expected = req.body_length();
    if expected.is_some_and(|n| n as u64 > limit) { return None; }
    let mut body = String::new();
    req.as_reader().take(limit + 1).read_to_string(&mut body).ok()?;
    (body.len() as u64 <= limit && expected.is_none_or(|n| n == body.len())).then_some(body)
}

fn handle(state: &Arc<State>, mut req: Request) {
    let url = req.url().to_string();
    let path = url.split('?').next().unwrap_or("/").to_string();

    if *req.method() == tiny_http::Method::Options {
        let _ = req.respond(
            Response::empty(204)
                .with_header(header("Access-Control-Allow-Origin", "*"))
                .with_header(header("Access-Control-Allow-Methods", "GET, POST, PUT, OPTIONS"))
                .with_header(header("Access-Control-Allow-Headers", "Authorization, Content-Type"))
                .boxed(),
        );
        return;
    }

    if path == "/pair/claim" {
        let response = if *req.method() == tiny_http::Method::Post {
            let Some(body) = read_body(&mut req, 4096) else { return req.abort(); };
            pairing_response(state, &req, &body)
        } else {
            Response::empty(405).boxed()
        };
        let _ = req.respond(response);
        return;
    }
    if private_route(&path, req.method()) && !authorized(state, &req) {
        let _ = req.respond(
            Response::empty(401)
                .with_header(header("Access-Control-Allow-Origin", "*"))
                .boxed(),
        );
        return;
    }

    if path == "/events" {
        sse(state, req);
        return;
    }

    // Where every other brand of station reports. `/ingest` is ours; the rest are the paths
    // consoles default to and can't always be talked out of, so we answer on those too.
    // A Weather Underground client checks the body for the literal `success`.
    if is_ingest_path(&path) {
        // A station report is a few hundred bytes. The cap is what stops a stray POST of
        // something else from being read into memory in full.
        let Some(body) = read_body(&mut req, 64 * 1024) else { return req.abort(); };
        let code = ingest::accept(state, &url, &body);
        let res = Response::from_string(if code == 200 { "success" } else { "" })
            .with_status_code(code)
            .with_header(header("Content-Type", "text/plain"));
        let _ = req.respond(res);
        return;
    }

    let res: ResponseBox = match path.as_str() {
        "/udp" => {
            let map = state.packets.lock().map(|m| m.clone()).unwrap_or_default();
            let body: Vec<String> = map
                .iter()
                .map(|(k, v)| format!("{}:{}", serde_json::Value::from(k.as_str()), v))
                .collect();
            json(format!("{{{}}}", body.join(",")))
        }
        // A read-only dashboard for anyone on the network — the family tablet, a guest phone, a
        // reverse proxy to the outside world. Same config with every secret taken out of it, and
        // a flag the page uses to hide the settings drawer.
        "/config-public" => json(redact(&read_config(&state.cfg_path))),
        "/lite" => Response::empty(302)
            .with_header(header("Location", "/lite/"))
            .boxed(),
        "/pair/start" => {
            if *req.method() != tiny_http::Method::Post { return drop(req.respond(Response::empty(405))); }
            let Some(raw) = random_hex(4) else { return drop(req.respond(Response::empty(503))); };
            let n = u32::from_str_radix(&raw, 16).expect("hex from random bytes") % 1_000_000;
            let pair = PairCode {
                code: format!("{n:06}"),
                expires: now() + 600,
            };
            *state.pairing.lock().unwrap_or_else(|e| e.into_inner()) = Some(pair.clone());
            json(serde_json::json!({"code":pair.code,"expires":pair.expires}).to_string())
        }
        "/pair/devices" => json(devices_json(state)),
        "/pair/devices/revoke" => {
            if *req.method() != tiny_http::Method::Post { return drop(req.respond(Response::empty(405))); }
            let Some(body) = read_body(&mut req, 4096) else { return req.abort(); };
            let id = serde_json::from_str::<serde_json::Value>(&body)
                .ok()
                .and_then(|v| v["id"].as_str().map(String::from))
                .unwrap_or_default();
            let _guard = state.config_write.lock().unwrap_or_else(|e| e.into_inner());
            let mut cfg: serde_json::Value =
                serde_json::from_str(&read_config(&state.cfg_path)).unwrap_or_default();
            let changed = cfg
                .pointer_mut("/_access/editors")
                .and_then(|v| v.as_array_mut())
                .is_some_and(|list| {
                    list.iter_mut()
                        .find(|e| e["id"].as_str() == Some(&id))
                        .map(|e| e["revoked"] = true.into())
                        .is_some()
                });
            if changed && write_atomic(&state.cfg_path, &cfg.to_string()).is_ok() {
                json("{\"ok\":true}".into())
            } else {
                Response::empty(404).boxed()
            }
        }
        // What each station source last did, for the drawer and for a screenshot in a bug
        // report. Fixed phrases and status codes only, so there is nothing here to gate.
        "/diag" => json(ingest::diag_json()),
        "/health" => json(health_json(state)),
        "/health/action" => {
            if *req.method() != tiny_http::Method::Post {
                Response::empty(405).boxed()
            } else {
                let Some(body) = read_body(&mut req, 1024) else { return req.abort(); };
                let action = serde_json::from_str::<serde_json::Value>(&body)
                    .ok()
                    .and_then(|v| v["action"].as_str().map(String::from));
                let ok = match action.as_deref() {
                    Some("checkpoint") => state
                        .with_db(|conn| store::checkpoint(conn))
                        .unwrap_or(false),
                    _ => false,
                };
                if ok {
                    json("{\"ok\":true}".into())
                } else {
                    Response::empty(400).boxed()
                }
            }
        }
        // The versioned contract: named fields, SI, no credentials. Everything else here is
        // shaped for the page and free to change with it — this one isn't. See `api.rs`.
        "/api/v1" => json(crate::api::snapshot(state)),
        // WeatherLink Live consoles seen on the LAN, for the wizard's find button. Names and
        // addresses of hardware on this network only — nothing here that isn't already visible
        // to anything else plugged into it.
        // Try the broker and Home Assistant for real, and report in words. The credentials stay
        // in this process — the page never holds the token to make this call.
        "/ha/test" => json(crate::api::test_smart_home(&state.cfg_path)),
        // One real notification down every configured channel. Real on purpose: a test that
        // takes a different path to the phone from the alerts tests nothing.
        "/alerts/test" => json(crate::alerts::test_push(&state.cfg_path)),
        // Home Assistant's entity list, read with the token this process holds. The browser
        // never sees the token, and the CORS configuration most installs never edited stops
        // mattering — the fetch is same-origin now.
        "/ha/states" => json(crate::api::ha_states(&state.cfg_path)),
        "/discover/wll" => {
            let hosts = crate::discover::wll_hosts();
            json(
                serde_json::json!(hosts
                    .iter()
                    .map(|(n, a)| serde_json::json!({ "name": n, "host": a }))
                    .collect::<Vec<_>>())
                .to_string(),
            )
        }
        // The National Hurricane Center serves its storm list without CORS headers, so no page
        // can read it. One fixed URL, fetched here and handed on — not a general proxy.
        "/proxy/nhc" => {
            match crate::api::tropical() {
                Some(body) => json(body),
                None => Response::empty(502)
                    .with_header(header("Access-Control-Allow-Origin", "*"))
                    .boxed(),
            }
        }
        // The US Drought Monitor, via the FCC's county lookup. Neither serves CORS headers, and
        // the coordinates in both URLs are the house — see api::drought.
        "/proxy/drought" => json(crate::api::drought(&state.cfg_path)),
        "/history/review" | "/history/channels" => {
            let (from,to) = window(&url,now());
            let _config = state.config_write.lock().unwrap_or_else(|e|e.into_inner());
            let context = token_hash(&station_fingerprint(&state.cfg_path));
            let Some(conn) = state.db() else { return drop(req.respond(Response::empty(503))); };
            let result = if path.ends_with("channels") {
                if query(&url,"latest").as_deref()==Some("1") { crate::archive::latest_channels(&conn, now() as i64) }
                else { crate::archive::channels(&conn,from,to) }
            } else { crate::archive::read(&conn,from,to).map(|mut value| { value["context"]=context.into(); value }) };
            match result { Ok(v) => json(v.to_string()), Err(e) => json(serde_json::json!({"error":e}).to_string()).with_status_code(400).boxed() }
        }
        "/environment/air" => match air_snapshot(state) {
            Ok(value)=>json(value.to_string()),
            Err(error)=>json(serde_json::json!({"error":error}).to_string()).with_status_code(502).boxed()
        },
        "/archive/recover" => {
            if *req.method()!=tiny_http::Method::Post { return drop(req.respond(Response::empty(405))); }
            let Some(body) = read_body(&mut req, 4096) else { return req.abort(); };
            let input=serde_json::from_str::<serde_json::Value>(&body).unwrap_or_default();
            let result = recover_archive(state, &input, crate::environment::fetch_recovery);
            match result {
                Ok(v) => json(v.to_string()),
                Err(e) => {
                    let status = if e.starts_with("Station") {409} else {400};
                    json(serde_json::json!({"error":e}).to_string()).with_status_code(status).boxed()
                }
            }
        }
        "/archive/edit" => {
            if *req.method()!=tiny_http::Method::Post { return drop(req.respond(Response::empty(405))); }
            let Some(body) = read_body(&mut req, 4 * 1024 * 1024) else { return req.abort(); };
            let input=serde_json::from_str::<serde_json::Value>(&body).ok();
            let _config = state.config_write.lock().unwrap_or_else(|e|e.into_inner());
            let context=token_hash(&station_fingerprint(&state.cfg_path));
            if input.as_ref().and_then(|v|v["context"].as_str())!=Some(context.as_str()) {
                return drop(req.respond(json(serde_json::json!({"error":"Station changed; reload the archive before editing"}).to_string()).with_status_code(409)));
            }
            let result=input.ok_or_else(||"Invalid archive request".to_string()).and_then(|v|state.with_db(|c|crate::archive::edit(c,&v,now() as i64)).unwrap_or_else(||Err("Archive unavailable".into())));
            match result { Ok(v)=>json(v.to_string()), Err(e)=>json(serde_json::json!({"error":e}).to_string()).with_status_code(400).boxed() }
        }
        "/history/daily" => {
            // Clamped: a hostile `tz` must not overflow the day arithmetic and panic a worker,
            // and a panicked worker is never replaced. ±14 h is the widest real offset.
            let tz = query(&url, "tz")
                .and_then(|v| v.parse::<i64>().ok())
                .unwrap_or(0)
                .clamp(-840, 840);
            let zone = match query(&url, "tz_name").map(|name| ingest::percent_decode(&name)) {
                Some(name) => match jiff::tz::TimeZone::get(&name) {
                    Ok(zone) => Some(zone),
                    Err(_) => return drop(req.respond(json("{\"error\":\"Unknown calendar timezone\"}".into()).with_status_code(400))),
                },
                None => None,
            };
            match daily_snapshot_zone(state, tz, zone.as_ref()) {
                Ok(body) => json(body),
                Err(status) => json(serde_json::json!({"error":"Archive refresh in progress; retry shortly"}).to_string())
                    .with_status_code(status).with_header(header("Retry-After", "1")).boxed(),
            }
        }
        // The raw archive, SI, in `store::FIELDS` order. `/history/daily` answers the almanac's
        // question; this one answers the Data tab's, which for a non-Tempest station is the only
        // way to draw a trend — there is no cloud to ask.
        "/history/tuples" => {
            let (from, to) = window(&url, now());
            let Some(conn) = state.db() else {
                return drop(req.respond(Response::empty(503)));
            };
            json(store::tuples_json(&conn, from, to))
        }
        "/history/coverage" => {
            let Some(conn) = state.db() else {
                return drop(req.respond(Response::empty(503)));
            };
            let phase = *state.backfill.lock().unwrap();
            json(store::coverage_json(&conn, phase))
        }
        "/history.csv" => {
            let Some(permit) = DownloadPermit::acquire(state) else { return drop(req.respond(Response::empty(503))); };
            let Some(conn) = state.db() else {
                return drop(req.respond(Response::empty(503)));
            };
            let res = Response::new(
                tiny_http::StatusCode(200),
                vec![
                    header("Content-Type", "text/csv"),
                    header(
                        "Content-Disposition",
                        "attachment; filename=stormdesk-history.csv",
                    ),
                    header("Access-Control-Allow-Origin", "*"),
                ],
                store::CsvPager::new(conn),
                None,
                None,
            );
            // Years of minutes at a few hundred bytes a row: not a worker's job.
            std::thread::spawn(move || {
                let _permit = permit;
                let _ = req.respond(res);
            });
            return;
        }
        "/backup.db" => {
            let Some(permit) = DownloadPermit::acquire(state) else { return drop(req.respond(Response::empty(503))); };
            let Some(conn) = state.db() else {
                return drop(req.respond(Response::empty(503)));
            };
            let dest = state.data_dir.join(format!("backup-tmp-{}-{}.db", std::process::id(), TEMP_N.fetch_add(1, Ordering::Relaxed)));
            if store::backup_to(&conn, &dest).is_err() {
                return drop(req.respond(Response::empty(500)));
            }
            let Ok(file) = std::fs::File::open(&dest) else {
                return drop(req.respond(Response::empty(500)));
            };
            let len = file.metadata().map(|m| m.len() as usize).ok();
            let res = Response::new(
                tiny_http::StatusCode(200),
                vec![
                    header("Content-Type", "application/octet-stream"),
                    header("Content-Disposition", "attachment; filename=stormdesk.db"),
                    header("Access-Control-Allow-Origin", "*"),
                ],
                file,
                len,
                None,
            );
            std::thread::spawn(move || {
                let _permit = permit;
                let _ = req.respond(res);
                let _ = std::fs::remove_file(&dest);
            });
            return;
        }
        "/backup.wdbak" => {
            let Some(permit) = DownloadPermit::acquire(state) else { return drop(req.respond(Response::empty(503))); };
            let Some(conn) = state.db() else {
                return drop(req.respond(Response::empty(503)));
            };
            let dest = state.data_dir.join(format!(
                "backup-{}-{}-{}.wdbak",
                now(),
                std::process::id(),
                TEMP_N.fetch_add(1, Ordering::Relaxed)
            ));
            if store::bundle_to(&conn, &dest, &read_config(&state.cfg_path)).is_err() {
                return drop(req.respond(Response::empty(500)));
            }
            let Ok(file) = std::fs::File::open(&dest) else {
                return drop(req.respond(Response::empty(500)));
            };
            let len = file.metadata().map(|m| m.len() as usize).ok();
            let res = Response::new(
                tiny_http::StatusCode(200),
                vec![
                    header("Content-Type", "application/octet-stream"),
                    header(
                        "Content-Disposition",
                        "attachment; filename=stormdesk.wdbak",
                    ),
                ],
                file,
                len,
                None,
            );
            std::thread::spawn(move || {
                let _permit = permit;
                let _ = req.respond(res);
                let _ = std::fs::remove_file(dest);
            });
            return;
        }
        "/backup/station-replacement" => {
            let Some(permit) = DownloadPermit::acquire(state) else { return drop(req.respond(Response::empty(503))); };
            let path = state.data_dir.join("pre-station-replacement.wdbak");
            let Ok(file) = std::fs::File::open(&path) else { return drop(req.respond(Response::empty(404))); };
            let len = file.metadata().map(|m| m.len() as usize).ok();
            let res = Response::new(tiny_http::StatusCode(200), vec![
                header("Content-Type", "application/octet-stream"),
                header("Content-Disposition", "attachment; filename=pre-station-replacement.wdbak"),
            ], file, len, None);
            std::thread::spawn(move || { let _permit = permit; let _ = req.respond(res); });
            return;
        }
        "/archive/replace" => {
            if *req.method()!=tiny_http::Method::Post { return drop(req.respond(Response::empty(405))); }
            let Some(body) = read_body(&mut req, 1024) else { return req.abort(); };
            let _config = state.config_write.lock().unwrap_or_else(|e|e.into_inner());
            if station_fingerprint(&state.cfg_path) == "none" { return drop(req.respond(Response::empty(409))); }
            let confirmed = serde_json::from_str::<serde_json::Value>(&body).ok()
                .and_then(|v| v["confirm"].as_str().map(|s| s == "REPLACE")).unwrap_or(false);
            if !confirmed { Response::empty(400).boxed() } else {
                let backup = state.data_dir.join("pre-station-replacement.wdbak");
                let config = read_config(&state.cfg_path);
                let fingerprint = station_fingerprint(&state.cfg_path);
                let ok = state.with_db(|conn| {
                    if store::bundle_to(conn, &backup, &config).is_err() { return false; }
                    conn.transaction().ok().map(|tx| {
                        let cleared = tx.execute_batch("DELETE FROM notes; DELETE FROM channels; DELETE FROM obs; DELETE FROM meta;").is_ok();
                        if cleared { store::meta_set(&tx, "station_fingerprint", &fingerprint); }
                        cleared && tx.commit().is_ok()
                    }).unwrap_or(false)
                }).unwrap_or(false);
                if ok {
                    // A cloud request for the old archive may still be in flight.
                    state.archive_generation.fetch_add(1, Ordering::SeqCst);
                    *state.backfill.lock().unwrap_or_else(|e| e.into_inner()) = "off";
                    json("{\"ok\":true,\"backup\":\"/backup/station-replacement\"}".into())
                }
                else { Response::empty(500).boxed() }
            }
        }
        "/restore/inspect" => {
            if *req.method() != tiny_http::Method::Post {
                Response::empty(405).boxed()
            } else {
                const MAX_RESTORE: u64 = 8 * 1024 * 1024 * 1024;
                let expected = req.body_length();
                if expected.is_some_and(|n| n as u64 > MAX_RESTORE) { return req.abort(); }
                req.set_body_deadline(RESTORE_DEADLINE);
                cleanup_restores(state);
                let id = format!(
                    "{}-{}-{}",
                    now(),
                    std::process::id(),
                    TEMP_N.fetch_add(1, Ordering::Relaxed)
                );
                let path = staged_restore(state, &id).unwrap();
                let result = crate::private_file(&path).and_then(|mut f| {
                    let n =
                        std::io::copy(&mut req.as_reader().take(MAX_RESTORE + 1), &mut f)?;
                    if n == 0 || n > MAX_RESTORE || expected.is_some_and(|len| len as u64 != n) {
                        return Err(std::io::Error::new(
                            std::io::ErrorKind::InvalidData,
                            "empty or oversized backup",
                        ));
                    }
                    f.flush()
                });
                match result.ok().and_then(|_| store::inspect_bundle(&path).ok()) {
                    Some(summary) => json(
                        serde_json::json!({ "ok": true, "id": id, "summary": summary }).to_string(),
                    ),
                    None => {
                        let _ = std::fs::remove_file(path);
                        json("{\"ok\":false,\"error\":\"Backup is invalid or unsupported\"}".into())
                    }
                }
            }
        }
        "/restore/apply" => {
            if *req.method() != tiny_http::Method::Post {
                Response::empty(405).boxed()
            } else {
                let id = query(&url, "id").unwrap_or_default();
                let Some(path) = staged_restore(state, &id).filter(|p| p.is_file()) else {
                    return drop(req.respond(Response::empty(404)));
                };
                let recovery = state.data_dir.join(format!("pre-restore-{}.wdbak", TEMP_N.fetch_add(1, Ordering::Relaxed)));
                let kept_recovery = state.data_dir.join("pre-restore.wdbak");
                let applied = restore_bundle(state, &path, &recovery).is_ok();
                if applied {
                    let _ = std::fs::remove_file(&kept_recovery);
                    let _ = std::fs::rename(&recovery, &kept_recovery);
                    state.broadcast("config", "{\"restore\":true}");
                    let _ = std::fs::remove_file(path);
                    json("{\"ok\":true}".into())
                } else {
                    json(
                        "{\"ok\":false,\"error\":\"Restore failed; current data was kept\"}".into(),
                    )
                }
            }
        }
        "/config" => match *req.method() {
            tiny_http::Method::Get => json(read_config(&state.cfg_path)),
            tiny_http::Method::Put => {
                let Some(body) = read_body(&mut req, 256 * 1024) else { return req.abort(); };
                let _write = state.config_write.lock().unwrap_or_else(|e| e.into_inner());
                let previous_station = station_fingerprint(&state.cfg_path);
                let written = write_config(&state.cfg_path, &body);
                if station_fingerprint(&state.cfg_path) != previous_station {
                    state.packets.lock().unwrap_or_else(|e|e.into_inner()).clear();
                    *state.backfill.lock().unwrap_or_else(|e|e.into_inner()) = "off";
                }
                match written {
                    Some((200, merged, rev)) => {
                        state.broadcast("config", &format!("{{\"rev\":{rev}}}"));
                        json(merged)
                    }
                    Some((409, current, _)) => Response::from_string(current)
                        .with_status_code(409)
                        .with_header(header("Content-Type", "application/json"))
                        .with_header(header("Access-Control-Allow-Origin", "*"))
                        .boxed(),
                    Some((_, _, rev)) => {
                        state.broadcast("config", &format!("{{\"rev\":{rev}}}"));
                        Response::empty(204)
                            .with_header(header("Access-Control-Allow-Origin", "*"))
                            .boxed()
                    }
                    None => Response::empty(500)
                        .with_header(header("Access-Control-Allow-Origin", "*"))
                        .boxed(),
                }
            }
            tiny_http::Method::Options => Response::empty(204)
                .with_header(header("Access-Control-Allow-Origin", "*"))
                .with_header(header("Access-Control-Allow-Methods", "GET, PUT, OPTIONS"))
                .with_header(header("Access-Control-Allow-Headers", "Content-Type"))
                .boxed(),
            _ => Response::empty(405).boxed(),
        },
        _ => match asset(if matches!(path.as_str(), "/public" | "/public/") { "/" } else { &path }) {
            // The page has no other way to know what it is: the site is baked in and the
            // version lives in the binary.
            Some((bytes, "text/html")) => {
                let public = matches!(path.as_str(), "/public" | "/public/");
                let page = String::from_utf8_lossy(&bytes).replace(
                    "<head>",
                    &format!(
                        "<head>{}<script>{}{}{}</script>",
                        if path == "/public/" { "<base href=\"../\">" } else { "" },
                        srv_script(&req),
                        ver_script(),
                        if public { "window.__WD_PUBLIC=true;" } else { "" },
                    ),
                );
                let tag = etag(page.len());
                if if_none_match(&req).as_deref() == Some(tag.as_str()) {
                    not_modified(&tag, "text/html")
                } else {
                    Response::from_string(page)
                        .with_header(header("Content-Type", "text/html"))
                        .with_header(header("ETag", &tag))
                        .with_header(header("Cache-Control", cache_policy("text/html")))
                        .boxed()
                }
            }
            Some((bytes, mime)) => {
                let tag = etag(bytes.len());
                if if_none_match(&req).as_deref() == Some(tag.as_str()) {
                    not_modified(&tag, mime)
                } else {
                    Response::from_data(bytes)
                        .with_header(header("Content-Type", mime))
                        .with_header(header("ETag", &tag))
                        .with_header(header("Cache-Control", cache_policy(mime)))
                        .boxed()
                }
            }
            None => Response::empty(404).boxed(),
        },
    };
    let _ = req.respond(res);
}

/// Bind and start serving. Returns the port actually taken — the window title shows it, because
/// a fallback port nobody can see is a tablet that never connects.
pub fn serve(state: Arc<State>, want: u16) -> u16 {
    let server = Server::http(("0.0.0.0", want))
        .or_else(|_| Server::http(("0.0.0.0", DEFAULT_PORT)))
        .or_else(|_| Server::http("0.0.0.0:0"));
    let server = match server {
        Ok(s) => Arc::new(s),
        Err(e) => {
            eprintln!("stormdesk: no HTTP port available ({e}); LAN dashboard is off");
            return 0;
        }
    };
    let port = server
        .server_addr()
        .to_ip()
        .map(|a| a.port())
        .unwrap_or(want);
    let (uploads, pending) = sync_channel::<Request>(UPLOAD_WORKERS);
    let pending = Arc::new(Mutex::new(pending));
    for _ in 0..UPLOAD_WORKERS {
        let (pending, state) = (pending.clone(), state.clone());
        std::thread::spawn(move || loop {
            let req = pending.lock().unwrap_or_else(|e| e.into_inner()).recv();
            match req { Ok(req) => handle(&state, req), Err(_) => break }
        });
    }
    for _ in 0..WORKERS {
        let (server, state) = (server.clone(), state.clone());
        let uploads = uploads.clone();
        std::thread::spawn(move || {
            while let Ok(mut req) = server.recv() {
                let has_body = req.body_length().unwrap_or(0) > 0 || req.headers().iter()
                    .any(|h| h.field.equiv("Transfer-Encoding") ||
                        (h.field.equiv("Connection") && h.value.as_str().to_ascii_lowercase().contains("upgrade")));
                if has_body {
                    req.set_body_deadline(BODY_DEADLINE);
                    // Reject without draining or writing: either can block on this connection.
                    if let Err(TrySendError::Full(req) | TrySendError::Disconnected(req)) = uploads.try_send(req) {
                        req.abort();
                    }
                } else {
                    handle(&state, req);
                }
            }
        });
    }
    port
}

/// Address other LAN devices can reach us on. No packet is sent — connecting a UDP socket just
/// picks the outbound interface.
pub fn lan_ip() -> String {
    UdpSocket::bind("0.0.0.0:0")
        .and_then(|s| {
            s.connect("8.8.8.8:80")?;
            s.local_addr()
        })
        .map(|a| a.ip().to_string())
        .unwrap_or_else(|_| "localhost".into())
}

/// Listen to the hub's LAN broadcasts. Everything the websocket carries, minus the round trip
/// through WeatherFlow's cloud — and it keeps working when the internet doesn't.
///
/// This thread owns the only long-lived write connection: it takes the JSONL import on the way
/// in, then writes one row a minute forever.
pub fn listen_udp(state: Arc<State>) {
    let mut conn = state.db();
    if let Some(c) = conn.as_mut() {
        store::migrate_jsonl(c, &state.data_dir.join("log"));
    }
    // ponytail: another Tempest app on the box owns the port first-come. Nothing to do but
    // skip; the page falls back to the websocket on its own.
    let sock = match UdpSocket::bind(("0.0.0.0", HUB_PORT)) {
        Ok(s) => s,
        Err(e) => {
            eprintln!("stormdesk: UDP {HUB_PORT} unavailable ({e}); using websocket only");
            return;
        }
    };
    let metadata_state = state.clone();
    std::thread::spawn(move || loop {
        resolve_udp_serials(&metadata_state, |station, token| {
            ureq::get(&format!("https://swd.weatherflow.com/swd/rest/stations/{station}"))
                .query("token", token).timeout(Duration::from_secs(10)).call().ok()
                .and_then(|r| r.into_string().ok()).and_then(|body| serde_json::from_str(&body).ok())
        });
        std::thread::sleep(Duration::from_secs(30));
    });
    let mut buf = [0u8; 2048];
    loop {
        let Ok((n, _)) = sock.recv_from(&mut buf) else {
            continue;
        };
        receive_udp(&state, &mut conn, &buf[..n]);
    }
}

fn receive_udp(state: &Arc<State>, conn: &mut Option<rusqlite::Connection>, bytes: &[u8]) {
    let Ok(mut v) = serde_json::from_slice::<serde_json::Value>(bytes) else { return; };
    let Some(kind) = v.get("type").and_then(|t| t.as_str()).map(String::from) else {
        return;
    };
    let _config = state.config_write.lock().unwrap_or_else(|e|e.into_inner());
    let cfg: serde_json::Value = serde_json::from_str(&read_config(&state.cfg_path)).unwrap_or_default();
    if !accepts_udp(&cfg, &v) || state.maintenance.load(Ordering::SeqCst) { return; }
    if kind == "obs_st" {
        let path = store::station_db_path(&state.data_dir, &state.cfg_path);
        if conn.as_ref().and_then(|c| c.path()).map(Path::new) != Some(path.as_path()) {
            *conn = store::open(&path).ok();
        }
        if !state.maintenance.load(Ordering::Relaxed) {
            if let (Some(c), Some(obs)) = (
                conn.as_ref(),
                v.get("obs")
                    .and_then(|o| o.get(0))
                    .and_then(|o| o.as_array()),
            ) {
                let tuple: Vec<Option<f64>> = obs.iter().map(|x| x.as_f64()).collect();
                if state.archive_accepts(c) {
                    store::insert(c, &tuple, store::SRC_UDP);
                }
            }
        }
    }
    // stamped on arrival so the page can tell a live packet from the last one before a
    // hub reboot
    if let Some(obj) = v.as_object_mut() {
        obj.insert("_at".into(), now().into());
    }
    let body = v.to_string();
    if let Ok(mut map) = state.packets.lock() {
        map.insert(kind, body.clone());
    }
    state.broadcast("udp", &body);
}

#[cfg(test)]

fn daily_snapshot(state: &Arc<State>, tz: i64) -> Result<String, u16> {
    daily_snapshot_zone(state, tz, None)
}

fn daily_snapshot_zone(state: &Arc<State>, tz: i64, zone: Option<&jiff::tz::TimeZone>) -> Result<String, u16> {
    let _build = state.daily_build.try_lock().map_err(|_| 503u16)?;
    let (conn, identity, generation) = {
        let _config = state.config_write.lock().unwrap_or_else(|e| e.into_inner());
        if state.maintenance.load(Ordering::SeqCst) { return Err(503); }
        (state.db().ok_or(503u16)?, station_fingerprint(&state.cfg_path), state.archive_generation.load(Ordering::SeqCst))
    };
    let body = if let Some(zone) = zone {
        store::daily_named_json(&conn, zone, now() as i64).map_err(|e| {
            eprintln!("stormdesk: daily calendar read failed: {e}"); 503u16
        })?
    } else {
        let ds = store::day_start(now() as i64, tz);
        let head = store::daily_head_json(&conn, tz, ds);
        store::daily_join(&head, store::daily_today_row(&conn, tz, ds).as_deref())
    };
    let _config = state.config_write.lock().unwrap_or_else(|e| e.into_inner());
    if state.maintenance.load(Ordering::SeqCst) || station_fingerprint(&state.cfg_path) != identity
        || state.archive_generation.load(Ordering::SeqCst) != generation { return Err(409); }
    Ok(body)
}

fn recover_archive(
    state: &Arc<State>,
    input: &serde_json::Value,
    fetch: impl FnOnce(&serde_json::Value, i64, i64) -> Result<crate::environment::Recovery, String>,
) -> Result<serde_json::Value, String> {
    let (Some(from), Some(to)) = (input["from"].as_i64(), input["to"].as_i64()) else {
        return Err("Choose a valid recovery period".into());
    };
    let (identity, config, generation) = {
        let _guard = state.config_write.lock().unwrap_or_else(|e| e.into_inner());
        let cfg = serde_json::from_str(&read_config(&state.cfg_path)).unwrap_or_default();
        let identity = station_fingerprint_value(&cfg);
        if input["context"].as_str() != Some(token_hash(&identity).as_str()) {
            return Err("Station changed; reload before recovery".into());
        }
        (identity, crate::environment::recovery_config(&cfg), state.archive_generation.load(Ordering::SeqCst))
    };
    let recovered = fetch(&config, from, to)?;
    let _guard = state.config_write.lock().unwrap_or_else(|e| e.into_inner());
    let cfg = serde_json::from_str(&read_config(&state.cfg_path)).unwrap_or_default();
    if station_fingerprint_value(&cfg) != identity
        || crate::environment::recovery_config(&cfg) != config
        || state.archive_generation.load(Ordering::SeqCst) != generation
        || state.maintenance.load(Ordering::SeqCst)
    {
        return Err("Station or archive changed during recovery; no recovered readings were saved".into());
    }
    state.with_db(|conn| crate::environment::commit_recovery(conn, recovered))
        .unwrap_or_else(|| Err("Archive unavailable".into()))
}

pub fn air_snapshot(state: &Arc<State>) -> Result<serde_json::Value,String> {
    air_snapshot_with(state, crate::environment::local_air_host)
}

fn air_snapshot_with(
    state: &Arc<State>,
    fetch: impl FnOnce(&str) -> Result<serde_json::Value, String>,
) -> Result<serde_json::Value,String> {
    let (identity, host, generation) = {
        let _guard=state.config_write.lock().unwrap_or_else(|e|e.into_inner());
        let cfg: serde_json::Value = serde_json::from_str(&read_config(&state.cfg_path)).unwrap_or_default();
        let identity=station_fingerprint_value(&cfg);
        let host=cfg["settings"]["purpleAirHost"].as_str().unwrap_or("").to_owned();
        if host.is_empty(){return Err("Configure a local PurpleAir sensor".into());}
        if let Some(conn)=state.db() {
            let at=store::meta_get(&conn,"air_received").and_then(|v|v.parse::<u64>().ok()).unwrap_or(0);
            if now().saturating_sub(at)<120 && store::meta_get(&conn,"air_host").as_deref()==Some(&host) {
                if let Some(j)=store::meta_get(&conn,"air_latest").and_then(|v|serde_json::from_str(&v).ok()){return Ok(j);}
            }
        }
        (identity, host, state.archive_generation.load(Ordering::SeqCst))
    };
    let value=fetch(&host)?;
    let _guard=state.config_write.lock().unwrap_or_else(|e|e.into_inner());
    let cfg: serde_json::Value = serde_json::from_str(&read_config(&state.cfg_path)).unwrap_or_default();
    if station_fingerprint_value(&cfg)!=identity || cfg["settings"]["purpleAirHost"].as_str()!=Some(&host)
        || state.archive_generation.load(Ordering::SeqCst)!=generation || state.maintenance.load(Ordering::SeqCst) {
        return Err("Station changed while reading the sensor".into());
    }
    state.with_db(|conn|{
        crate::archive::archive_air(conn,&value,now() as i64);
        store::meta_set(conn,"air_host",&host);
        store::meta_set(conn,"air_received",&now().to_string());
        store::meta_set(conn,"air_latest",&value.to_string());
    });
    Ok(value)
}

pub fn start_air(state: Arc<State>) {
    std::thread::spawn(move||loop{
        if !crate::setting(&state.cfg_path,"purpleAirHost").unwrap_or_default().is_empty(){let _=air_snapshot(&state);}
        std::thread::sleep(Duration::from_secs(120));
    });
}

pub fn start_backfill(state: Arc<State>) {
    use store::tempest::{self, Progress, Settings};
    std::thread::spawn(move || {
        let client = tempest::agent();
        let settings = || Settings::read(&serde_json::from_str(&read_config(&state.cfg_path)).unwrap_or_default());
        let phase = |value| *state.backfill.lock().unwrap_or_else(|e| e.into_inner()) = value;
        let mut previous = None;
        let mut next_attempt = 0;
        loop {
            std::thread::sleep(Duration::from_secs(if next_attempt > now() { 5 } else { 1 }));
            let current = (settings(), state.archive_generation.load(Ordering::SeqCst));
            if previous.as_ref() != Some(&current) {
                previous = Some(current);
                next_attempt = 0;
                phase("off");
            }
            let Some((Some(cfg), generation)) = previous.as_ref() else {
                next_attempt = now() + 5;
                continue;
            };
            if now() < next_attempt { continue; }
            let gate = || {
                let guard = state.config_write.lock().unwrap_or_else(|e| e.into_inner());
                if state.maintenance.load(Ordering::SeqCst)
                    || state.archive_generation.load(Ordering::SeqCst) != *generation
                    || settings().as_ref() != Some(cfg) {
                    None
                } else {
                    Some(guard)
                }
            };
            let conn = {
                let Some(_guard) = gate() else { continue; };
                let identity = format!("tempest:{}", cfg.device);
                let path = store::station_db_path_for(&state.data_dir, &identity);
                let Ok(conn) = store::open(&path) else {
                    phase("partial");
                    next_attempt = now() + 60;
                    continue;
                };
                if !state.archive_accepts(&conn) { continue; }
                conn
            };
            if store::meta_get(&conn, "backfill_done").is_none() { phase("running"); }
            let result = tempest::sync(&conn, cfg, now() as i64, gate, &client);
            let Some(_guard) = gate() else { continue; };
            match result {
                Ok(Progress::Cancelled) => continue,
                Ok(Progress::More) => phase("running"),
                Ok(Progress::Current) => {
                    phase("complete");
                    next_attempt = now() + 60;
                }
                Err(error) => {
                    store::meta_set(&conn, "backfill_error", error);
                    phase("partial");
                    next_attempt = now() + 300;
                }
            }
        }
    });
}

// ponytail: the checks that matter here are the two protocol promises — a secret must never
// reach the public blob, and a v2 client's whole-blob write must keep working.
#[cfg(test)]
mod tests {
    #[test]
    fn ambient_ws2000_reports_without_a_question_mark() {
        let dir = std::env::temp_dir().join(format!("wd-ws2000-{}", std::process::id()));
        let cfg = dir.join("config.json");
        write_atomic(&cfg, r#"{"settings":{"stationSource":"push"}}"#).unwrap();
        let state = State::new(dir.clone(), cfg.clone());
        let port = serve(state.clone(), 0);
        let get = |target: &str| {
            let mut socket = std::net::TcpStream::connect(("127.0.0.1", port)).unwrap();
            socket.set_read_timeout(Some(Duration::from_secs(2))).unwrap();
            write!(socket, "GET {target} HTTP/1.1\r\nHost:localhost\r\nConnection:close\r\nUser-Agent: AMBWEATHER\r\n\r\n").unwrap();
            let mut response = String::new();
            socket.read_to_string(&mut response).unwrap();
            response
        };
        let fields = "PASSKEY=upload-secret&stationtype=AMBWeatherPro_V5.3.1&dateutc=2026-12-06+17%3A04%3A32&tempf=31.6&humidity=90&windspeedmph=0.2";
        let response = get(&format!("/ingest/&{fields}"));
        assert!(response.starts_with("HTTP/1.1 200 "), "{response}");
        assert!(response.ends_with("\r\n\r\nsuccess"), "{response}");
        let temperature = state.with_db(|db| {
            db.query_row("SELECT temp FROM obs", [], |row| row.get::<_, f64>(0)).unwrap()
        }).unwrap();
        assert!((temperature - (31.6 - 32.0) * 5.0 / 9.0).abs() < 0.0001);

        write_atomic(&cfg, r#"{"settings":{"stationSource":"push","ingestKey":"upload-secret"}}"#).unwrap();
        assert!(get(&format!("/ingest/&{fields}")).starts_with("HTTP/1.1 401 "));
        assert!(get(&format!("/ingest/wrong/&{fields}")).starts_with("HTTP/1.1 401 "));
        assert!(get(&format!("/ingest/upload-secret/&{fields}")).starts_with("HTTP/1.1 200 "));
        assert!(get(&format!("/ingest?key=upload-secret&{fields}")).starts_with("HTTP/1.1 200 "));
        drop(state);
        let _ = std::fs::remove_dir_all(dir);
    }

    #[test]
    fn request_bodies_require_complete_utf8_within_the_route_limit() {
        let mut exact: Request = tiny_http::TestRequest::new().with_body("abcd").into();
        assert_eq!(read_body(&mut exact, 4).as_deref(), Some("abcd"));
        let mut oversized: Request = tiny_http::TestRequest::new().with_body("abcde").into();
        assert!(read_body(&mut oversized, 4).is_none());
        let mut truncated: Request = tiny_http::TestRequest::new().with_body("{}")
            .with_header(header("Content-Length", "1025")).into();
        assert!(read_body(&mut truncated, 2048).is_none(), "valid JSON prefix must not hide a truncated upload");
    }

    #[test]
    fn pipelined_requests_behind_events_do_not_occupy_http_workers() {
        use std::io::{BufRead, BufReader};
        let dir = std::env::temp_dir().join(format!("wd-pipeline-{}", std::process::id()));
        let state = State::new(dir.clone(), dir.join("config.json"));
        let port = serve(state, 0);
        let mut streams = Vec::new();
        for _ in 0..WORKERS {
            let mut socket = std::net::TcpStream::connect(("127.0.0.1", port)).unwrap();
            socket.set_read_timeout(Some(Duration::from_secs(1))).unwrap();
            socket.write_all(b"GET /events HTTP/1.1\r\nHost: localhost\r\n\r\nGET /config-public HTTP/1.1\r\nHost: localhost\r\n\r\n").unwrap();
            let mut reader = BufReader::new(socket);
            let mut status = String::new();
            reader.read_line(&mut status).unwrap();
            assert!(status.contains("200"));
            streams.push(reader);
        }
        let mut socket = std::net::TcpStream::connect(("127.0.0.1", port)).unwrap();
        socket.set_read_timeout(Some(Duration::from_secs(1))).unwrap();
        socket.write_all(b"GET /config-public HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n\r\n").unwrap();
        let mut status = String::new();
        BufReader::new(socket).read_line(&mut status).expect("pipelined requests exhausted the normal workers");
        assert!(status.contains("200"));
        drop(streams);
        let _ = std::fs::remove_dir_all(dir);
    }

    #[test]
    #[cfg(unix)]
    fn config_writes_and_existing_config_startup_are_owner_only() {
        use std::os::unix::fs::PermissionsExt;
        let dir = std::env::temp_dir().join(format!("wd-private-config-{}", std::process::id()));
        let path = dir.join("config.json");
        write_atomic(&path, r#"{"settings":{"token":"fake-secret"}}"#).unwrap();
        assert_eq!(std::fs::metadata(&path).unwrap().permissions().mode() & 0o777, 0o600);
        std::fs::set_permissions(&path, std::fs::Permissions::from_mode(0o666)).unwrap();
        ensure_access(&path);
        assert_eq!(std::fs::metadata(&path).unwrap().permissions().mode() & 0o777, 0o600);
        assert!(read_config(&path).contains("fake-secret"));
        let _ = std::fs::remove_dir_all(dir);
    }

    #[test]
    fn concurrent_downloads_are_bounded_and_release_after_disconnect() {
        use std::io::{BufRead, BufReader, Write};
        let dir = std::env::temp_dir().join(format!("wd-downloads-{}", std::process::id()));
        let state = State::new(dir.clone(), dir.join("config.json"));
        // A sparse fake backup is enough to keep real HTTP transfers open without loading a
        // large fixture into memory or touching the user's archive.
        std::fs::File::create(dir.join("pre-station-replacement.wdbak")).unwrap().set_len(128 * 1024 * 1024).unwrap();
        let port = serve(state.clone(), 0);
        let request = |path: &str| {
            let mut socket = std::net::TcpStream::connect(("127.0.0.1", port)).unwrap();
            socket.set_read_timeout(Some(Duration::from_secs(2))).unwrap();
            write!(socket, "GET {path} HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n\r\n").unwrap();
            let mut reader = BufReader::new(socket);
            let mut status = String::new();
            reader.read_line(&mut status).unwrap();
            (status, reader)
        };
        let mut clients = Vec::new();
        for _ in 0..MAX_DOWNLOADS {
            let (status, client) = request("/backup/station-replacement");
            assert!(status.contains("200"));
            clients.push(client);
        }
        assert_eq!(state.downloads.load(Ordering::Relaxed), MAX_DOWNLOADS);
        assert!(request("/history.csv").0.contains("503"), "downloads must share one concurrency limit");
        assert!(request("/config").0.contains("200"), "slow transfers must not occupy app workers");
        drop(clients);
        let deadline = std::time::Instant::now() + Duration::from_secs(2);
        while state.downloads.load(Ordering::Relaxed) > 0 && std::time::Instant::now() < deadline {
            std::thread::sleep(Duration::from_millis(5));
        }
        assert_eq!(state.downloads.load(Ordering::Relaxed), 0);
        // A failing path releases its permit too, before any download thread is created.
        std::fs::remove_file(dir.join("pre-station-replacement.wdbak")).unwrap();
        assert!(request("/backup/station-replacement").0.contains("404"));
        while state.downloads.load(Ordering::Relaxed) > 0 && std::time::Instant::now() < deadline {
            std::thread::sleep(Duration::from_millis(5));
        }
        assert_eq!(state.downloads.load(Ordering::Relaxed), 0);
        let _ = std::fs::remove_dir_all(dir);
    }

    #[test]
    fn pairing_limits_expire_without_unbounded_sources_or_limit_eviction() {
        let mut attempts = HashMap::new();
        for _ in 0..8 { assert!(permit_pair_attempt(&mut attempts, "limited", 100)); }
        assert!(!permit_pair_attempt(&mut attempts, "limited", 101));
        for i in 1..1024 { assert!(permit_pair_attempt(&mut attempts, &format!("source-{i}"), 100)); }
        assert!(!permit_pair_attempt(&mut attempts, "extra", 101));
        assert_eq!(attempts.len(), 1024);
        assert!(!permit_pair_attempt(&mut attempts, "limited", 102));
        assert!(permit_pair_attempt(&mut attempts, "extra", 701));
        assert_eq!(attempts.len(), 1);
    }

    #[test]
    fn closed_event_streams_release_subscribers_without_weather_events() {
        use std::io::{BufRead, BufReader, Write};
        let dir = std::env::temp_dir().join(format!("wd-sse-{}", std::process::id()));
        let state = State::new(dir.clone(), dir.join("config.json"));
        for _ in 0..10 {
            let server = Server::http("127.0.0.1:0").unwrap();
            let port = server.server_addr().to_ip().unwrap().port();
            let worker_state = state.clone();
            let server_thread = std::thread::spawn(move || {
                sse_with_heartbeat(&worker_state, server.recv().unwrap(), Duration::from_millis(5));
            });
            let mut socket = std::net::TcpStream::connect(("127.0.0.1", port)).unwrap();
            socket.set_read_timeout(Some(Duration::from_secs(1))).unwrap();
            write!(socket, "GET /events HTTP/1.1\r\nHost: localhost\r\n\r\n").unwrap();
            let mut reader = BufReader::new(socket);
            let mut status = String::new();
            reader.read_line(&mut status).unwrap();
            assert!(status.contains("200"));
            drop(reader);
            server_thread.join().unwrap();
            let deadline = std::time::Instant::now() + Duration::from_secs(1);
            while state.sse_n.load(Ordering::Relaxed) > 0 && std::time::Instant::now() < deadline {
                std::thread::sleep(Duration::from_millis(5));
            }
            assert_eq!(state.sse_n.load(Ordering::Relaxed), 0);
            assert!(state.sse.lock().unwrap().is_empty(), "disconnected client queue retained on a quiet station");
        }
        let _ = std::fs::remove_dir_all(dir);
    }

    #[test]
    fn lite_directory_serves_its_page() {
        let (body, mime) = super::asset("/lite/").expect("Lite directory entry");
        assert_eq!(mime, "text/html");
        assert!(String::from_utf8_lossy(&body).contains("Stormdesk Lite"));
    }
    use super::*;

    /// The window a history request asks for: the old `hours` contract, and the explicit range a
    /// click on a chart point sends — capped, but from the end the viewer clicked.
    #[test]
    fn tuples_window_defaults_to_hours_and_caps_an_explicit_range() {
        let now = 1_700_000_000u64;
        assert_eq!(
            window("/history/tuples", now),
            (now as i64 - 3 * 3600, i64::MAX)
        );
        assert_eq!(
            window("/history/tuples?hours=48", now),
            (now as i64 - 48 * 3600, i64::MAX)
        );
        // Out of range and nonsense both fall back inside the clamp rather than scanning the archive.
        assert_eq!(
            window("/history/tuples?hours=100000", now),
            (now as i64 - 168 * 3600, i64::MAX)
        );
        assert_eq!(
            window("/history/tuples?hours=x", now),
            (now as i64 - 3 * 3600, i64::MAX)
        );
        assert_eq!(window("/history/tuples?from=100&to=200", now), (100, 200));
        let (from, to) = window("/history/tuples?from=0&to=1000000000", now);
        assert_eq!((from, to), (1_000_000_000 - 168 * 3600, 1_000_000_000));
    }

    /// The header contract, end to end: a real request over a real socket, because the etag and
    /// the cache policy are only worth anything if they reach the wire.
    #[test]
    fn assets_carry_an_etag_and_answer_304() {
        use std::io::{BufRead, BufReader, Write};
        let dir = std::env::temp_dir().join(format!("wd-test-{}", std::process::id()));
        let state = State::new(dir.clone(), dir.join("config.json"));
        let port = serve(state, 0);
        assert!(port > 0, "no port available for the test server");

        let get = |extra: &str| -> (String, Vec<String>) {
            let mut sock = std::net::TcpStream::connect(("127.0.0.1", port)).unwrap();
            write!(
                sock,
                "GET /js/motion.js HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n{extra}\r\n"
            )
            .unwrap();
            let mut r = BufReader::new(sock);
            let mut status = String::new();
            r.read_line(&mut status).unwrap();
            let mut headers = Vec::new();
            loop {
                let mut line = String::new();
                if r.read_line(&mut line).unwrap_or(0) == 0 || line.trim().is_empty() {
                    break;
                }
                headers.push(line.trim().to_string());
            }
            (status, headers)
        };

        let (status, headers) = get("");
        assert!(status.contains("200"), "{status}");
        let tag = headers
            .iter()
            .find_map(|h| h.strip_prefix("ETag: "))
            .expect("no ETag on a served asset")
            .to_string();
        assert!(
            headers.iter().any(|h| h == "Cache-Control: no-cache"),
            "{headers:?}"
        );

        let (status, _) = get(&format!("If-None-Match: {tag}\r\n"));
        assert!(
            status.contains("304"),
            "a matching etag should be answered 304, got {status}"
        );
    }

    /// The etag is keyed on what can actually change: the binary's version, and the file's
    /// length for a WD_SITE_DIR edit during development.
    #[test]
    fn etag_keyed_on_version_and_length() {
        assert_eq!(etag(10), etag(10));
        assert_ne!(etag(10), etag(11));
        assert!(etag(10).starts_with(&format!("\"{}-", env!("CARGO_PKG_VERSION"))));
    }

    /// Code and markup are always revalidated; only immutable assets get a long life.
    #[test]
    fn cache_policy_by_mime() {
        assert_eq!(cache_policy("font/woff2"), "public, max-age=604800");
        assert_eq!(cache_policy("image/png"), "public, max-age=604800");
        assert_eq!(cache_policy("text/html"), "no-cache");
        assert_eq!(cache_policy("text/javascript"), "no-cache");
        // An animated icon is an SVG, and SVGs are also how the site draws its own gauges —
        // revalidating them costs one conditional request and keeps a fix deployable.
        assert_eq!(cache_policy("image/svg+xml"), "no-cache");
    }

    #[test]
    fn utc_day_and_time() {
        // 2023-11-14 22:13:20 UTC
        assert_eq!(utc_dhm(1_700_000_000), (14, 22, 13));
        assert_eq!(utc_dhm(0), (1, 0, 0));
        assert_eq!(utc_dhm(951_782_400), (29, 0, 0)); // leap day
        assert_eq!(utc_ymdhms(1_700_000_000), (2023, 11, 14, 22, 13, 20));
        assert_eq!(utc_ymdhms(0), (1970, 1, 1, 0, 0, 0));
        assert_eq!(utc_ymdhms(951_782_400), (2000, 2, 29, 0, 0, 0));
    }

    /// Ray's Vevor 60234 reports on a path we used not to answer. Every spelling in this list
    /// came off a real console; the negatives are the routes the app itself owns.
    #[test]
    fn every_console_spelling_reaches_ingest() {
        for p in [
            "/ingest",
            "/ingest/pushpin",
            "/data/report",
            "/data/report/",
            "/weatherstation/updateweatherstation.php",
            "/updateweatherstation.php",
        ] {
            assert!(is_ingest_path(p), "{p} should reach ingest");
        }
        for p in ["/config", "/public", "/", "/history/daily", "/diag"] {
            assert!(!is_ingest_path(p), "{p} must not be swallowed by ingest");
        }
    }

    /// This value ends up inside a single-quoted JavaScript string in a page we serve, and it
    /// arrives in a header. Anything that could close that string early is refused, not escaped.
    #[test]
    fn an_ingress_prefix_cannot_break_out_of_the_script_it_lands_in() {
        assert_eq!(
            ingress_prefix("/api/hassio_ingress/abc123/"),
            Some("/api/hassio_ingress/abc123".to_string())
        );
        assert_eq!(ingress_prefix("/x';alert(1);//"), None);
        assert_eq!(ingress_prefix("/x\"></script><script>"), None);
        assert_eq!(ingress_prefix("/x\\"), None);
        assert_eq!(ingress_prefix("/a\nb"), None);
        assert_eq!(
            ingress_prefix("http://evil.example"),
            None,
            "must be a path, not an origin"
        );
        assert_eq!(ingress_prefix(""), None);
        assert_eq!(ingress_prefix("/"), None);
    }

    #[test]
    fn public_config_keeps_no_secrets() {
        let out = redact(
            r#"{"settings":{"token":"abc123","mqttPass":"hunter2","ntfyTopic":"secret-topic",
                "awnApiKey":"awn-key","awnAppKey":"awn-app","lacrossePass":"lax-pw","ingestKey":"pushpin",
                "wuKey":"wu-pw","pwsKey":"pws-pw",
                "stationId":"1234","lat":33.1,"units":"imperial"}}"#,
        );
        for needle in [
            "abc123",
            "hunter2",
            "secret-topic",
            "awn-key",
            "awn-app",
            "lax-pw",
            "pushpin",
            "wu-pw",
            "pws-pw",
        ] {
            assert!(
                !out.contains(needle),
                "{needle} leaked into the public config: {out}"
            );
        }
        assert!(
            out.contains("1234") && out.contains("imperial"),
            "public config lost the station"
        );
    }

    #[test]
    fn malformed_config_is_not_served_raw() {
        assert_eq!(redact("not json at all"), "{}");
    }

    #[test]
    fn health_report_reveals_configuration_state_not_secrets() {
        let dir = std::env::temp_dir().join(format!("wd-health-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        let cfg = dir.join("config.json");
        std::fs::write(&cfg, r#"{"settings":{"token":"tempest-secret","mqttUrl":"mqtt://broker","mqttPass":"broker-secret","haUrl":"http://ha","haToken":"ha-secret","ntfyTopic":"push-secret"}}"#).unwrap();
        let state = State::new(dir.clone(), cfg);
        let out = health_json(&state);
        for secret in [
            "tempest-secret",
            "broker-secret",
            "ha-secret",
            "push-secret",
            "mqtt://broker",
            "http://ha",
        ] {
            assert!(!out.contains(secret), "health leaked {secret}: {out}");
        }
        let v: serde_json::Value = serde_json::from_str(&out).unwrap();
        assert_eq!(
            v.pointer("/integrations/mqtt/configured")
                .and_then(|x| x.as_bool()),
            Some(true)
        );
        assert_eq!(
            v.pointer("/integrations/homeAssistant/configured")
                .and_then(|x| x.as_bool()),
            Some(true)
        );
        let _ = std::fs::remove_dir_all(dir);
    }

    #[test]
    fn old_clients_keep_writing_whole_blobs() {
        let dir = std::env::temp_dir().join(format!("wd-cfg-{}", std::process::id()));
        let path = dir.join("config.json");
        let _ = std::fs::create_dir_all(&dir);

        let (code, _, rev) = write_config(&path, r#"{"settings":{"units":"imperial"}}"#).unwrap();
        assert_eq!(
            (code, rev),
            (204, 1),
            "a v2 whole-blob PUT must still answer 204"
        );

        // a v3 client changes one key and gets the merged blob back
        let (code, body, rev) = write_config(&path, r#"{"_rev":1,"layout":{"hero":0}}"#).unwrap();
        assert_eq!((code, rev), (200, 2));
        assert!(
            body.contains("imperial"),
            "delta write dropped an untouched key: {body}"
        );
        assert!(body.contains("hero"));

        let (code, body, rev) = write_config(&path, r#"{"_rev":1,"layout":{"hero":1}}"#).unwrap();
        assert_eq!(
            (code, rev),
            (409, 2),
            "a stale patch must not overwrite newer settings"
        );
        assert!(body.contains("\"hero\":0"));

        // and a v2 client writing the whole blob afterwards still wins outright
        let (_, _, _) = write_config(&path, r#"{"settings":{"units":"metric"}}"#).unwrap();
        let saved = read_config(&path);
        assert!(
            saved.contains("metric") && !saved.contains("hero"),
            "legacy write was merged: {saved}"
        );
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn pairing_codes_expire_and_are_single_use() {
        let mut active = Some(PairCode { code: "123456".into(), expires: 100 });
        assert!(!consume_pair(&mut active, "000000", 50));
        assert!(active.is_some(), "a typo must not consume the code");
        assert!(consume_pair(&mut active, "123456", 100));
        assert!(!consume_pair(&mut active, "123456", 100));
        active = Some(PairCode { code: "123456".into(), expires: 100 });
        assert!(!consume_pair(&mut active, "123456", 101));
    }

    #[test]
    fn revoked_editor_tokens_stop_authorizing() {
        let token = "secret-editor-token";
        let mut cfg = serde_json::json!({"_access":{"editors":[{"hash":token_hash(token),"revoked":false}]}});
        assert!(editor_allowed(&cfg, token));
        cfg["_access"]["editors"][0]["revoked"] = true.into();
        assert!(!editor_allowed(&cfg, token));
        assert!(!editor_allowed(&cfg, "wrong"));
    }

    #[test]
    fn new_hosts_are_closed_and_existing_hosts_get_legacy_compatibility() {
        let dir = std::env::temp_dir().join(format!("wd-access-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        let fresh = dir.join("fresh.json");
        ensure_access(&fresh);
        let cfg: serde_json::Value = serde_json::from_str(&read_config(&fresh)).unwrap();
        assert_eq!(cfg.pointer("/settings/legacyLanAccess").and_then(|v| v.as_bool()), Some(false));
        assert!(cfg.pointer("/_access/adminHash").and_then(|v| v.as_str()).is_some());
        assert!(!redact(&read_config(&fresh)).contains("adminHash"));

        let old = dir.join("old.json");
        std::fs::write(&old, r#"{"settings":{"units":"metric"}}"#).unwrap();
        ensure_access(&old);
        let cfg: serde_json::Value = serde_json::from_str(&read_config(&old)).unwrap();
        assert_eq!(cfg.pointer("/settings/legacyLanAccess").and_then(|v| v.as_bool()), Some(true));
        let _ = std::fs::remove_dir_all(dir);
    }

    #[test]
    fn recovery_fetch_does_not_hold_writers_and_rechecks_its_source() {
        use serde_json::json;
        let dir = std::env::temp_dir().join(format!("wd-recovery-race-{}-{}", std::process::id(), TEMP_N.fetch_add(1, Ordering::Relaxed)));
        std::fs::create_dir_all(&dir).unwrap();
        let path = dir.join("config.json");
        let cfg = json!({"settings":{"deviceId":"7","token":"initial"}});
        std::fs::write(&path, cfg.to_string()).unwrap();
        let state = State::new(dir.clone(), path.clone());
        let input = json!({"context":token_hash("tempest:7"),"from":1700000000,"to":1700000300});
        let result = recover_archive(&state, &input, |config, from, to| {
            assert_eq!(config["token"], "initial");
            assert!(state.config_write.try_lock().is_ok());
            assert!(state.writer.try_lock().is_ok());
            let mut row = vec![None;19]; row[0] = Some(from as f64); row[7] = Some(20.0);
            Ok(crate::environment::Recovery {rows:vec![row],src:1,from,to})
        }).unwrap();
        assert_eq!(result["inserted"],1);
        for change in ["station","credential","restore"] {
            std::fs::write(&path,cfg.to_string()).unwrap();
            let result = recover_archive(&state, &input, |_, from, to| {
                assert!(state.writer.try_lock().is_ok());
                let _guard=state.config_write.lock().unwrap();
                let mut changed=cfg.clone();
                match change {
                    "station" => changed["settings"]["deviceId"]="8".into(),
                    "credential" => changed["settings"]["token"]="changed".into(),
                    _ => {state.archive_generation.fetch_add(1,Ordering::SeqCst);}
                }
                std::fs::write(&path,changed.to_string()).unwrap();
                let mut row=vec![None;19];row[0]=Some(to as f64);row[7]=Some(99.0);
                Ok(crate::environment::Recovery{rows:vec![row],src:1,from,to})
            });
            assert!(result.unwrap_err().contains("changed"));
            let conn=store::open(&store::station_db_path_for(&dir,"tempest:7")).unwrap();
            assert_eq!(conn.query_row("SELECT COUNT(*) FROM obs",[],|r|r.get::<_,i64>(0)).unwrap(),1);
        }
        drop(state);
        let _=std::fs::remove_dir_all(dir);
    }

    #[test]
    fn air_fetch_rechecks_station_sensor_and_restore_generation() {
        use serde_json::json;
        let dir=std::env::temp_dir().join(format!("wd-air-race-{}-{}",std::process::id(),TEMP_N.fetch_add(1,Ordering::Relaxed)));
        std::fs::create_dir_all(&dir).unwrap();
        let path=dir.join("config.json");
        let cfg=json!({"settings":{"deviceId":"7","purpleAirHost":"192.168.1.2"}});
        std::fs::write(&path,cfg.to_string()).unwrap();
        let state=State::new(dir.clone(),path.clone());
        for change in ["station","sensor","restore"] {
            std::fs::write(&path,cfg.to_string()).unwrap();
            let result=air_snapshot_with(&state,|host|{
                assert_eq!(host,"192.168.1.2");
                assert!(state.writer.try_lock().is_ok());
                let _guard=state.config_write.lock().unwrap();
                let mut changed=cfg.clone();
                match change {
                    "station"=>changed["settings"]["deviceId"]="8".into(),
                    "sensor"=>changed["settings"]["purpleAirHost"]="192.168.1.3".into(),
                    _=>{state.archive_generation.fetch_add(1,Ordering::SeqCst);}
                }
                std::fs::write(&path,changed.to_string()).unwrap();
                Ok(json!({"DateTime":"2026/10/31T12:00:00z","pm2_5_atm":20}))
            });
            assert!(result.unwrap_err().contains("changed"));
            assert!(store::meta_get(&state.db().unwrap(),"air_latest").is_none());
        }
        drop(state);
        let _=std::fs::remove_dir_all(dir);
    }

    #[test]
    fn station_keys_skip_empty_fields_and_udp_is_device_scoped() {
        use serde_json::json;
        assert_eq!(station_fingerprint_value(&json!({"settings":{"deviceId":"","stationId":"7"}})), "tempest:7");
        assert_eq!(station_fingerprint_value(&json!({"settings":{"stationSource":"ecowitt","stationId":"","ingestKey":"key"}})), "ecowitt:key");
        let mac = station_fingerprint_value(&json!({"settings":{"stationSource":"ecowitt","stationId":"","ingestKey":"","ecowittMac":"aa:bb:cc:dd:ee:01"}}));
        assert_eq!(mac,"ecowitt:mac:AABBCCDDEE01");
        for spelling in ["AABBCCDDEE01", "aa-bb-cc-dd-ee-01", "AA:BB:CC:DD:EE:01"] {
            assert_eq!(mac,station_fingerprint_value(&json!({"settings":{"stationSource":"ecowitt","ecowittMac":spelling}})));
        }
        assert_ne!(mac,station_fingerprint_value(&json!({"settings":{"stationSource":"ecowitt","ecowittMac":"AA:BB:CC:DD:EE:02"}})));
        assert_eq!(station_fingerprint_value(&json!({"settings":{"stationSource":"ecowitt","stationId":"station","ingestKey":"key","ecowittMac":"AA:BB"}})),"ecowitt:station");
        assert_eq!(station_fingerprint_value(&json!({"settings":{"stationSource":"ecowitt","ingestKey":"key","ecowittMac":"AA:BB"}})),"ecowitt:key");
        let awn=station_fingerprint_value(&json!({"settings":{"stationSource":"awn","awnApiKey":"secret"}}));
        assert!(awn.starts_with("awn:") && !awn.contains("secret"));
        let cfg=json!({"settings":{"deviceId":"7","serialDeviceId":"7","deviceSerial":"ST-00000512","hubSerial":"HB-00013030"}});
        for kind in ["obs_st","rapid_wind","device_status","evt_strike","evt_precip","obs_air","obs_sky"] {
            assert!(accepts_udp(&cfg,&json!({"type":kind,"serial_number":"ST-00000512","hub_sn":"HB-00013030"})));
            assert!(!accepts_udp(&cfg,&json!({"type":kind,"serial_number":"ST-foreign","hub_sn":"HB-00013030"})));
            assert!(!accepts_udp(&cfg,&json!({"type":kind,"serial_number":"ST-00000512","hub_sn":"HB-foreign"})));
            assert!(!accepts_udp(&cfg,&json!({"type":kind})));
        }
        assert!(accepts_udp(&cfg, &json!({"type":"hub_status","serial_number":"HB-00013030"})));
        assert!(!accepts_udp(&cfg, &json!({"type":"hub_status","serial_number":"HB-foreign"})));
        let mut changed=cfg.clone(); changed["settings"]["deviceId"]="8".into();
        assert!(!accepts_udp(&changed,&json!({"type":"obs_st","serial_number":"ST-00000512","hub_sn":"HB-00013030"})));
        for kind in ["", "new-key-for-every-packet", "unknown"] {
            assert!(!accepts_udp(&cfg, &json!({"type":kind,"device_id":7})));
            assert!(!accepts_udp(&json!({}), &json!({"type":kind})));
        }
        assert!(!accepts_udp(&json!({"settings":{"stationSource":"ecowitt"}}),&json!({"type":"obs_st","device_id":7})));
    }

    #[test]
    fn real_udp_serials_are_resolved_and_only_selected_observations_are_archived() {
        use serde_json::json;
        let dir=std::env::temp_dir().join(format!("wd-udp-wire-{}-{}",std::process::id(),SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos()));
        std::fs::create_dir_all(&dir).unwrap();
        let cfg=dir.join("config.json");
        std::fs::write(&cfg,json!({"settings":{"stationId":"42","deviceId":"7","token":"test-only"}}).to_string()).unwrap();
        let state=State::new(dir.clone(),cfg.clone());
        let metadata=json!({"stations":[{"station_id":42,"devices":[{"device_id":7,"device_type":"ST","serial_number":"ST-00000512"},{"device_id":8,"device_type":"HB","serial_number":"HB-00013030"}]}]});
        resolve_udp_serials(&state,|station,token| { assert_eq!((station,token),("42","test-only")); Some(metadata.clone()) });
        resolve_udp_serials(&state,|_,_| panic!("resolved metadata fetched twice"));
        let receiver=UdpSocket::bind("127.0.0.1:0").unwrap();
        receiver.set_read_timeout(Some(Duration::from_secs(2))).unwrap();
        let sender=UdpSocket::bind("127.0.0.1:0").unwrap();
        let mut conn=state.db();
        // Official Tempest UDP shape: no numeric device_id.
        let packet=json!({"serial_number":"ST-00000512","type":"obs_st","hub_sn":"HB-00013030","obs":[[1588948614,0.18,0.22,0.27,144,6,1017.57,22.37,50.26,328,0.03,3,0,0,0,0,2.410,1]],"firmware_revision":129});
        for serial in ["ST-foreign", "ST-00000512"] {
            let mut report=packet.clone(); report["serial_number"]=serial.into();
            sender.send_to(report.to_string().as_bytes(),receiver.local_addr().unwrap()).unwrap();
            let mut bytes=[0;2048]; let (n,_)=receiver.recv_from(&mut bytes).unwrap();
            receive_udp(&state,&mut conn,&bytes[..n]);
            let expected = if serial == "ST-foreign" { 0 } else { 1 };
            assert_eq!(conn.as_ref().unwrap().query_row("SELECT COUNT(*) FROM obs", [], |r| r.get::<_, i64>(0)).unwrap(), expected);
            if serial == "ST-foreign" { assert!(state.packets.lock().unwrap().is_empty()); }
        }
        assert_eq!(store::stamp(conn.as_ref().unwrap()),(1588948614,1588948614));
        assert!(state.packets.lock().unwrap()["obs_st"].contains("ST-00000512"));
        let mut changed:serde_json::Value=serde_json::from_str(&read_config(&cfg)).unwrap();
        changed["settings"]["deviceId"]="9".into();
        std::fs::write(&cfg,changed.to_string()).unwrap();
        resolve_udp_serials(&state,|_,_| { changed["settings"]["token"]="new-credential".into(); std::fs::write(&cfg,changed.to_string()).unwrap(); Some(json!({"stations":[{"station_id":42,"devices":[{"device_id":9,"serial_number":"ST-new"}]}]})) });
        assert_eq!(serde_json::from_str::<serde_json::Value>(&read_config(&cfg)).unwrap()["settings"]["serialDeviceId"],"7", "stale metadata cannot rebind selection");
        receive_udp(&state,&mut conn,packet.to_string().as_bytes());
        assert_eq!(store::stamp(&state.db().unwrap()),(0,0));
        drop(conn); drop(state); let _=std::fs::remove_dir_all(dir);
    }

    #[test]
    fn overlapping_daily_builds_return_without_waiting() {
        let dir=std::env::temp_dir().join(format!("wd-daily-busy-{}-{}",std::process::id(),SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos()));
        std::fs::create_dir_all(&dir).unwrap();
        let state=State::new(dir.clone(),dir.join("config.json"));
        let build=state.daily_build.lock().unwrap();
        let start=std::time::Instant::now();
        let readers:Vec<_>=(0..4).map(|_| { let state=state.clone(); std::thread::spawn(move||daily_snapshot(&state,0)) }).collect();
        for reader in readers { assert_eq!(reader.join().unwrap(),Err(503)); }
        assert!(start.elapsed()<Duration::from_secs(1));
        assert!(state.db().is_some(),"ordinary archive requests remain usable");
        drop(build);
        assert_eq!(daily_snapshot(&state,0),Ok("[]".into()));
        drop(state); let _=std::fs::remove_dir_all(dir);
    }

    #[test]
    fn restore_selects_bundle_station_and_preserves_other_archives() {
        use serde_json::json;
        let dir=std::env::temp_dir().join(format!("wd-multi-restore-{}-{}",std::process::id(),SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos()));
        std::fs::create_dir_all(&dir).unwrap();
        let cfg=dir.join("config.json");
        let config=|id:&str| json!({"settings":{"deviceId":id,"stationName":id}}).to_string();
        let row=|ts:f64| { let mut row=vec![None;19];row[0]=Some(ts);row[7]=Some(ts);row };
        std::fs::write(&cfg,config("A")).unwrap();
        let state=State::new(dir.clone(),cfg.clone());
        let a=state.db().unwrap(); store::insert(&a,&row(1.0),0);
        std::fs::write(&cfg,config("B")).unwrap();
        let b=state.db().unwrap(); assert!(state.archive_accepts(&b)); store::insert(&b,&row(2.0),0);
        std::fs::write(&cfg,config("C")).unwrap();
        let c=state.db().unwrap(); assert!(state.archive_accepts(&c)); store::insert(&c,&row(3.0),0);
        let source=store::open(&dir.join("source.db")).unwrap();
        store::meta_set(&source,"station_fingerprint","tempest:B");
        store::insert(&source,&row(9.0),0);
        source.execute("INSERT INTO notes(ts,until,kind,text) VALUES (9,9,'note','cleaned')",[]).unwrap();
        source.execute("INSERT INTO channels(ts,name,value,unit) VALUES (9,'soil',12,'percent')",[]).unwrap();
        let bundle=dir.join("bundle.wdbak");store::bundle_to(&source,&bundle,&config("B")).unwrap();
        state.packets.lock().unwrap().insert("obs_st".into(),"old".into());
        let recovery=dir.join("recovery.wdbak");
        restore_bundle(&state,&bundle,&recovery).unwrap();
        assert_eq!(station_fingerprint(&cfg),"tempest:B");
        assert_eq!(store::stamp(&state.db().unwrap()),(9,9));
        assert_eq!(store::stamp(&a),(1,1));
        assert_eq!(store::stamp(&c),(3,3));
        assert_eq!(store::stamp(&store::open(&recovery).unwrap()),(3,3));
        assert_eq!(store::stamp(&store::open(&dir.join("pre-restore-target.wdbak")).unwrap()),(2,2));
        assert_eq!(b.query_row("SELECT COUNT(*) FROM notes",[],|r|r.get::<_,i64>(0)).unwrap(),1);
        assert_eq!(b.query_row("SELECT COUNT(*) FROM channels",[],|r|r.get::<_,i64>(0)).unwrap(),1);
        assert!(state.packets.lock().unwrap().is_empty());
        // The original legacy binding stays stable across arbitrary station changes.
        assert_eq!(store::station_db_path_for(&dir,"tempest:A"),store::db_path(&dir));
        assert_ne!(store::station_db_path_for(&dir,"tempest:B"),store::db_path(&dir));
        drop((a,b,c,source,state));
        let _=std::fs::remove_dir_all(dir);
    }

    #[test]
    fn an_archive_rejects_a_different_station_fingerprint() {
        let dir = std::env::temp_dir().join(format!("wd-station-id-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        let cfg = dir.join("config.json");
        std::fs::write(&cfg, r#"{"settings":{"deviceId":"111"}}"#).unwrap();
        let state = State::new(dir.clone(), cfg.clone());
        let conn = store::open(std::path::Path::new(":memory:")).unwrap();
        assert!(state.archive_accepts(&conn));
        std::fs::write(&cfg, r#"{"settings":{"deviceId":"222"}}"#).unwrap();
        assert!(!state.archive_accepts(&conn));
        let _ = std::fs::remove_dir_all(dir);
    }
}
