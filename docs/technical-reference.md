# How StormDesk handles your weather

[Documentation](README.md) · [Quick start](quickstart.md) · [Get help](../SUPPORT.md)

A temperature can come from a sensor in your yard, a model grid cell or a saved reading from the last time the network worked. Start with the **source**, **place** and **time** shown beside the value. Those three details explain many differences between screens.

| If you need to… | Go to |
| --- | --- |
| Set up a collector or protect an archive | [Hosting, Docker and backups](hosting.md) |
| Connect hardware | [Station connections](provider-setup.md#connect-a-station) · [WeeWX](weewx.md) |
| Understand a corrected forecast | [Station-adjusted blend](#station-adjusted-blend) |
| Investigate a missing or unusual reading | [Station charts and archive checks](#archive-review-and-sensor-history) |
| Deliver an alert to another device | [Rules and delivery](#alert-rules-and-push) · [Home Assistant](homeassistant.md) |
| Give a tablet access | [Sharing](#sharing-a-read-only-dashboard) · [Phone and tablet setup](#installing-on-a-phone) |
| Connect a script | [HTTP routes and limits](#host-routes-and-limits) · [Data sources](#data-sources) |

## Quick start

Open [the dashboard](https://app.mystormdesk.com/). The first screen lets you [connect Tempest](provider-setup.md#tempest), choose **Other stations** for another sensor or choose **Use a location** for a forecast. For read-only viewing, open the host’s address directly. **Join my home** starts editor pairing and requires a code from the host. A station adds measured conditions and access to the history that source can supply.

Follow the [first-screen walkthrough](screens.md) or [connect a station](provider-setup.md#connect-a-station). For a worked example of comparing an hourly forecast with observations, see [Follow a day from forecast to rainfall](forecast.md).

### Choose the screen

Station view opens directly after setup. Old `/#desk`, `/#lab` and `/#data` bookmarks lead to `/#station`. Each browser keeps its own layout and theme.

| What you need | Where to look |
| --- | --- |
| Current conditions | **Layout → Console**. Select the arrow beside wind or rain to jump to its chart. |
| Forecasts | **Layout → Planner** for the next 12 hours and 10 days. **Model lab** compares the next 24 hours across forecasts. |
| Recent observations | **Layout → Trends** for a chart or **Classic** to see the chart with the forecasts. |
| Weather radar | **Radar** opens HookEcho from the Station header. |
| Station and alert settings | **Settings** on the owner or paired editor screen. |
| A simpler interface | [Lite](https://app.mystormdesk.com/lite/) has Today, Forecast, Radar, History and More. Its History page can show samples saved while the browser was open, or data from a host or Tempest. |

Some appliance browsers go straight to Lite. Try `/?full=1` on the same host to load Station view. For a dedicated screen, see [display settings](desktop-performance.md#motion-eco-mode-and-pacing).

### Fixed gauge arrangement

**Classic** puts wind, gust, humidity, pressure, daily rain and forecast peak precipitation beside or below the clock. **Console** groups wind and gusts on a compass. Choose a [layout](layouts.md) to change the arrangement and a theme to change the colors and type. The former Weather gauge selector has no effect on those layouts.

## Optional weather sources and panels

Open **Settings → More tools → Weather sources, sensors & camera**. The selected place gets its own **Forecast provider** and **Official warning source**. Return to the home station before changing its defaults. The sensor, gauge and camera inputs belong to home. Finish with **Save weather sources**.

- **Automatic** starts with Tempest for a connected home Tempest. It can adjust future daily highs and lows after enough observations match past forecasts. **Tempest only (home)** skips that calculation.
- For a forecast place or another station, StormDesk can use Open-Meteo. Select GFS, ECMWF, ICON or GEM to request a particular model. An unavailable forecast can fall back to the automatic Open-Meteo feed. Check the source label after a failure.
- A home observation can supply measured fields alongside estimates for conditions the sensor cannot report. Open-Meteo can also supplement a Tempest forecast with wet-bulb temperature, visibility or rain amounts for the preceding hour. A saved place away from home does not inherit the home sensor’s current reading.
- **Model lab** shows the range and peak precipitation chance for each available forecast over the next 24 hours. An asterisk means fewer than 24 hourly temperatures are available. Compare the same hours before deciding how far apart two forecasts are.

Station layouts omit the older Weather panels for outdoor activity windows, river conditions, local air quality, pollen and cameras. See [the saved settings](provider-setup.md#add-weather-sources) if you are moving an existing installation.

### Station-adjusted blend

Suppose a model’s next-day highs have a median error of **+2°F** when computed as observed minus predicted. Its latest next-day high is 77°F, so the corrected value is 79°F. If three corrected highs are 76°F, 79°F and 83°F, the displayed high is **79°F**. Lows have their own corrections and their own median. This example uses invented values.

The [calculation](../site/js/station-blend.js) runs on each screen. It needs **Automatic**, a home Tempest token, station and device IDs, valid coordinates and a forecast with the station time zone. A credential-free viewer cannot run that lookup on its own. Tempest appears immediately while history loads.

| Stage | Acceptance rule |
| --- | --- |
| Count complete station days | Use up to 30 prior days. Group by station-local midnight, including 23- and 25-hour days. At least 95% of five-minute slots must contain a valid temperature. A gap of three consecutive slots disqualifies the day. |
| Reconstruct each forecast | Use the 12 UTC run, advancing the cycle at 19 UTC to allow for publication. A model needs every local hour for a target day. Candidate feeds include GFS, GEM, ICON, ECMWF IFS, ECMWF 0.25°, ECMWF AIFS, the UK Met Office and NOAA NBM where available. |
| Estimate the offset | Match each model to observations at the same lead time, separately for highs and lows. Only dates before the run date qualify. Require at least 25 matching days in the 30-day window for that model and lead. |
| Display a range | With three or more qualifying models, take the median of their corrected highs and the median of their corrected lows. With fewer, keep the Tempest range for that date. |

The adjustment leaves today, the hourly series, precipitation and wind alone. A corrected daily high can exceed the warmest hour shown. Accuracy depends on the site, lead time and recent weather.

**Why learning can restart.** The browser stores daily extremes and up to 41 model cycles, keyed by station, device, coordinates and time zone. A new screen or cleared site data starts another cache. A cold start can take many requests. A warm cache usually needs one new cycle and one observation day. The model lookup sends coordinates rounded to three decimal places, model names and the cycle to Open-Meteo. Station IDs, observations and the Tempest token stay out of that request. This cache is independent of the host’s SQLite archive.

### Read radar and warnings together

Choose **Radar** in the Station header to open [HookEcho](https://app.hookecho.io/?dock=focus). Check the site, area and scan time on the map, then return to StormDesk to check the alert indicator. Each feed updates separately.

- **Station.** Select NWS for US alerts or ECCC for Canadian alerts in [weather sources](provider-setup.md#forecasts-and-warnings). The alert indicator lists the last check. A failed or stale check can leave a previous bulletin visible. Consult the issuing agency when coverage is uncertain.
- **Lite.** Its separate **Radar** page starts with a still image. Use **Play live radar** where supported. A snapshot receipt time tells you when the screen got the image. The scan can be older.

## Archive review and sensor history

Choose **Layout → Trends** or scroll to **History** in **Classic**. Select **Temp**, **Rain** or **Wind** and check the active station. A forecast location has no station history.

| Range | Graph interval | Values |
| --- | --- | --- |
| **24h** | 30 minutes | Temperature and wind averages or interval rain totals |
| **7d** | 3 hours | The same measurements over the last week |

Move the pointer over the chart, tap it or focus its slider and press Left or Right. Each timestamp marks the end of an interval. **Partial** means at least one interval has no value. One reading is enough to plot an interval, so even a continuous line can hide a short outage. Rain **Recorded** sums the available intervals. The wind high is the highest interval average, which can be lower than a brief gust.

In [Lite](screens.md#on-a-phone), choose **History → 24 hours** or **7 days**. The table keeps one sample per hour and marks forecast estimates. Its values can differ from the averages and totals on a Station chart.

For individual readings or dates beyond seven days, an owner or paired editor can choose **Settings → More tools → Data & backups → History CSV** on the host. The export uses SI units and omits excluded readings. **Complete backup** also preserves settings, extra channels, exclusions and maintenance notes. [Compare the exports](hosting.md#back-up-each-station).

### Follow a gap from collection to recovery

1. Check the measurement and range. Under **Settings → Everyday → Weather location**, choose the home icon to return from a saved place to your station. On the host, [verify incoming reports](provider-setup.md#check-the-first-reading). Run **Settings → More tools → Troubleshooting → Diagnostics**, then check **Archive** in **My station → Device health & diagnostics** for the row count and status.
2. For a configured Tempest, an empty archive starts with the most recent day. The host works backward in day-sized requests to the registration date or retention limit. A station outage may leave empty days.
3. Let the Tempest host catch up after downtime. It normally checks for new observations about once a minute, overlaps recent requests by 15 minutes and revisits the previous 24 hours about every six hours. Progress and observations are saved together. Matching timestamps keep their existing readings.
4. Compare timestamps in **History CSV** with the provider’s records. A chart gap can persist even if the provider has readings. For Tempest, a populated local archive takes precedence so that excluded periods stay excluded. [Check the recovery options](provider-setup.md#archive-repair) for your source.

> [!NOTE]
> The next sections explain older archives. Station and Lite have no manual repair, period exclusion, CSV import, printable report or additional sensor editor. Existing notes and readings still matter when you interpret an export or restore a backup.

### Correct a suspicious period

Compare the timestamps in a CSV export with the console or maintenance log. Keep the original export for reference. Earlier versions could flag abrupt changes, repeated measurements and persistent shifts, then exclude an interval with a reason. Excluded readings stay out of charts, summaries and history exports. They remain in a [complete backup](hosting.md#back-up-each-station).

Older backups can also contain maintenance notes, manual snow measurements and restored exclusions. Snow amounts use millimetres and stay separate from liquid precipitation.

### Import a CSV

The former archive editor accepted StormDesk exports and supported WeeWX columns, up to 4 MB and 10,000 rows per file. **History CSV** exports observations. **Restore backup** accepts a StormDesk backup file.

| Source units | Temperature | Wind | Pressure | Rain |
| --- | --- | --- | --- | --- |
| SI | °C | m/s | hPa | mm |
| US | °F | mph | inHg | inches |
| WeeWX metric | °C | km/h | hPa | cm |

For earlier imports, timestamps could be Unix seconds or ISO dates with explicit UTC offsets. The UTC option applied to dates without an offset. Preview flagged duplicate timestamps and ignored columns. Failed batches left the archive unchanged, and existing timestamps took precedence over incoming duplicates.

### Check coverage before reporting totals

Check the count and timing of observations before quoting a total. When reading a report saved from the former History page, account for its grouping rules.

- **Rain events** separated storms after six rain-free hours. A period boundary may cut an event short. Peak intensity is averaged over the reporting interval.
- **Hourly temperature heatmap** averaged °C values by local hour. Repeated hours during a clock change share one cell. A blank cell has no usable readings.
- **Seasonal calendar & printable reports** grouped observations by month or year. Check counts and sampled minutes alongside the SI totals. Gaps can lower the apparent rainfall.
- The host caches completed daily summaries in SQLite. It recalculates affected summaries after backfills, edits or retention changes. The underlying observations are the evidence for a disputed total.

### Extra sensors

The former Additional sensors panel displayed up to 24 hours of available channels. The host can still store them. Indoor and auxiliary temperature, humidity, soil readings, leaf wetness, PM2.5, CO₂ and batteries depend on the fields sent by each device. A low-battery flag, a voltage and a charge percentage are distinct measurements. Old flags can show **Unknown**.

Existing **Sensor alert** rules use the stored unit. A channel stored in °C needs a Celsius threshold even if the screen uses °F. These rules can specify above or below and a hold from 0 to 1,440 minutes. The host checks each minute. Repeating the same observation cannot satisfy a longer hold. Missing, excluded, future or more than ten-minute-old samples cannot trigger a new alert.

## Alert rules and push

In **Settings → Alerts & sound → Custom alert rules**, choose a reading, comparison, value and hold time. **+ AND** adds a condition that must also hold. For example, with wind in mph, a rule for gusts above 30 mph fires once. A later gust below 27 mph re-arms it. For a below rule, the reset point is above 110% of the threshold.

Alongside station values, rules can use one-hour temperature, pressure or humidity changes, three-hour lightning counts or pressure change, and four forecast measures. These are the low over 18 hours, peak rain chance over six hours, peak gust over 24 hours and tomorrow’s high.

A running host evaluates saved rules even when the browser sleeps. Its [forecast rule engine](../src-tauri/src/alerts.rs) fetches Open-Meteo separately, so a threshold can differ from the adjusted daily card. Without that service, page rules need an open, running page.

| Destination | What to check |
| --- | --- |
| ntfy | Subscribe to the configured topic. Use a private server or an unguessable topic on a public relay. Anyone who knows a public topic may be able to read its alerts. |
| Webhook | A generic receiver gets a JSON POST with `title`, `body` and `category`. The client adapts the payload for recognized Discord and Telegram URLs. Keep the full URL private. |
| MQTT | Check `stormdesk/<station>/alert` for alerts and `stormdesk/<station>/rule` for rule events. See the [broker guide](homeassistant.md). |

Save the settings. **Test banners** exercises the display. **Test push channels** sends real test traffic to configured destinations. Check receipt on each intended device, including when the dashboard is in the background.

### Quiet hours and speech

Set both times under **Quiet hours**. A period such as 22:00 to 07:00 spans midnight. The host uses its local clock, so check the container’s time zone. Ordinary chimes and push delivery pause during the interval. Severe and Extreme official alerts can still be delivered when enabled.

Under **Warnings & voice**, choose **Enable / Test voice** on each screen that should speak. A browser may require a tap before it can play sound. **Spoken briefing at** schedules it for a time of day. Browser notifications require permission and a secure context. They depend on the page running. Use a host delivery channel if the page is usually closed.

### Linux speech

The Linux desktop can use `espeak-ng` for native speech. Install it with your distribution’s package manager, then try **Enable / Test voice** again. The system browser uses its own available voices.

For the optional local Kokoro voice, install `uv` and one audio player from `pw-play`, `paplay` or `aplay`. From the source directory, run `python3 scripts/install-natural-voice.py`. The [installer](../scripts/install-natural-voice.py) creates an isolated Python environment and verifies downloaded model files under `$XDG_DATA_HOME/stormdesk/voice`, normally `~/.local/share/stormdesk/voice`. After installation, speech runs locally. Restart the desktop app, check for **Natural male voice · local** and play a test on the intended output device.

## Sharing a read-only dashboard

**Anyone who can reach the server may be able to see weather, location and history.** Keep the listener on a trusted network. Pairing controls administrative access. A viewer URL leaves the network visibility of the data unchanged.

| Role | How to open it | Access |
| --- | --- | --- |
| Local owner | Desktop window, loopback address on the host or [SSH tunnel](hosting.md#open-the-owner-screen) | Configure the host, manage devices and maintain the archive. |
| Editor | Pair a trusted browser with the host | Read private settings, change them, manage paired devices and restore backups. |
| Viewer | Open the host address from a new device | Read weather and available history using the redacted configuration. The normal Settings drawer is hidden. |
| Guest display | Open `/public` | Force the viewer interface for that page, even on a paired browser. |

1. On the owner screen, open **Settings → More tools → Household access → Pair another device**.
2. On the intended editor, open the host’s ordinary address. Look for **Viewer mode**. On a new setup screen choose **Join my home** to open the form. Enter the host address and six-digit code within ten minutes. Each code works once.
3. Give the screen a recognizable name and select **Pair**. On the owner screen, open **Paired devices** to check it or revoke access later.
4. Older hosts may retain the option **Temporarily allow unpaired LAN devices to edit settings** (`legacyLanAccess`). After pairing trusted editors, turn it off and save. Test again in an unpaired browser.

For a shared physical device, use a separate browser profile that has never been paired. Opening `/public` alone leaves an existing editor session available at the ordinary address.

### Reverse proxies

The owner check requires both a loopback peer and a loopback host name or literal address, with additional browser request checks. Preserve the original HTTP `Host` header. A proxy that rewrites it to `localhost` can accidentally grant owner access. Pair editors on the proxied origin.

For example, a private Caddy site can terminate TLS on the same computer as the host. The name must resolve locally and clients must trust the internal certificate authority.

```caddyfile
weather.home.arpa {
    tls internal
    reverse_proxy 127.0.0.1:8088
}
```

Use an access-controlled network or authenticated gateway for remote viewing. On nginx, preserve the external host and disable buffering for `/events`. Allow long-lived reads. After each proxy change, verify that an unpaired browser gets viewer access only. See [security reporting and network boundaries](../SECURITY.md).

## Installing on a phone

Open your host’s LAN address to use its archive, or [the web app](https://app.mystormdesk.com/) for a standalone setup. Use the browser’s home-screen command if available. Android and Fire devices can also use the APK from the [release assets](https://github.com/d4vid87/stormdesk/releases/latest). An Android installation can connect to a host but cannot run the host’s UDP listener or accept console uploads.

A supported secure browser can cache already loaded interface assets. On a plain HTTP LAN address, expect to need the host at startup. A saved forecast can display while the connection recovers. Check its age before using it. Offline storage cannot produce new radar frames or official alerts.

## Host routes and limits

For integrations, prefer [`GET /api/v1`](../src-tauri/src/api.rs) over the internal chart arrays. Check `api`, `units` and `current.at` before consuming a reading. The [host check](hosting.md#check-the-installation) prints those fields without dumping station details. The API’s daily forecast comes from Open-Meteo and can differ from the browser’s Tempest or locally adjusted outlook.

| Route | Purpose |
| --- | --- |
| `/config-public` | Viewer bootstrap with credentials stripped. May still identify the station. |
| `/events` and `/udp` | Server-sent updates and the latest local packets. Polling remains available when a stream fails. |
| `/history/coverage`, `/history/daily`, `/history/tuples` | Coverage, daily summaries and up to 168 hours of samples for the dashboard. |
| `/config`, `/diag`, `/health` | Protected shared configuration and diagnostics. On HTTP 409, the screen merges changed keys and retries. If the save still fails, check the host connection before editing again. |
| `/history/review`, `/archive/*`, `/history.csv`, `/backup*`, `/restore/*` | Protected host routes. Station settings expose CSV export, complete backup and restore. Manual archive review stays outside the Station interface. |
| `/ingest` | Compatible station uploads. Configure an ingest key separately from browser pairing. |

The [HTTP service](../src-tauri/src/server.rs) allows eight event streams and four concurrent downloads. Four request workers handle ordinary traffic. Two separate workers handle requests with bodies, with room for two more to wait. A saturated queue can drop a connection. Let stalled transfers finish or expire before retrying.

Socket inactivity is limited to ten seconds. Ordinary request bodies have a 30-second deadline. Restore inspection permits up to 8 GiB and 30 minutes on the server. A browser or proxy may impose a shorter limit. The dashboard currently gives inspection two minutes. An incomplete upload cannot be applied.

## Data sources

These are useful starting points when only one feature fails. Enabled features, location and station determine which services receive requests.

| Feature | Network dependency |
| --- | --- |
| Tempest station, forecast and history | `swd.weatherflow.com` and `ws.weatherflow.com` for live events, or local UDP 50222 for hub packets |
| Forecasts, air quality, ensembles, normals and historical model cycles | `api.open-meteo.com`, `air-quality-api.open-meteo.com`, `ensemble-api.open-meteo.com`, `archive-api.open-meteo.com`, `single-runs-api.open-meteo.com` |
| Official alerts and nearby US observations | `api.weather.gov` and `api.weather.gc.ca` |
| Hazard outlooks and rivers | `www.spc.noaa.gov`, `mapservices.weather.noaa.gov` and `api.water.noaa.gov` |
| Radar | `app.hookecho.io` for the viewer and `img.hookecho.io` for Lite snapshots |
| Place search and moon data | `photon.komoot.io` and `api.met.no` |
| US county drought data | Host lookup through `geo.fcc.gov` and `usdmdataservices.unl.edu` |
| Other sensors | Configured local devices, Ambient at `rt.ambientweather.net`, Ecowitt history at `api.ecowitt.net` and other [configured sources](provider-setup.md) |

## Troubleshooting

Start with **Settings → More tools → Troubleshooting → Diagnostics**. Use **My station → Device health & diagnostics** to check host status and archive health. Review any copied support report before sharing it. Exclude tokens, full webhook URLs, precise locations and backups.

| What changed | What to try |
| --- | --- |
| A token was rejected | Verify that the personal token belongs to the account that owns or can access the selected station. |
| Station lookup succeeds but history is empty | Clear a manually entered device ID, repeat the station lookup and check the archive range after sync starts. |
| A reading looks old | Compare the header time with the console. Check **Station reporting** on a host. A forecast has a separate update schedule. |
| All sources fail at once | Check connectivity, the clock and DNS on the affected device. Use **Retry now** once the connection returns. |
| Charts work on one device only | Compare the actual host, active station, selected place and screen permissions. |
| Linux opens a blank window | Use [the renderer recovery sequence](desktop-performance.md#recover-a-blank-window). |

## Tests

From the repository root, the following checks exercise calculations, storage and interfaces. The archive workbench and older chart checks cover components retained for regression tests. Station layouts use the [Station display](../site/station/display.js). The archive server check uses a temporary host and requires the Rust build environment. The remaining checks use Node and fixtures.

```sh
node scripts/check-station-blend.mjs
node scripts/check-station-display.mjs
node scripts/check-archive-tools.mjs
node scripts/check-archive-workbench.mjs
node scripts/check-chart-accessibility.mjs
node scripts/check-weather-providers.mjs
node scripts/check-archive-server.mjs
```

Use [CI](../.github/workflows/ci.yml) for the complete checks and [web deployment](web-deployment.md) for build and rollout instructions. Fixture results establish behavior under controlled inputs. Real console compatibility and provider availability still depend on the installation.

## Other weather stations

[Choose a station protocol](provider-setup.md#connect-a-station), [connect WeeWX](weewx.md) or [configure a local receiver](hosting.md#open-the-owner-screen).

## Smart home

[Home Assistant, broker topics and automations](homeassistant.md) · [Public weather networks](hosting.md#reports-and-integrations)

## Synology with Portainer or Dockhand

[Deploy the NAS stack](hosting.md#synology-with-portainer-or-dockhand) · [Open an owner session over SSH](hosting.md#open-the-owner-screen)
