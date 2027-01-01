# StormDesk release history

[Get the current build](https://github.com/d4vid87/stormdesk/releases/latest) · [Choose a package](docs/install.md) · [Documentation](docs/README.md)

Before updating, [back up each station](docs/hosting.md#back-up-each-station). Update the computer that collects readings to get host changes. The hosted web dashboard updates separately. Only the newest release receives fixes. Keep earlier builds for rollback.

## [4.15.5] - 2027-01-01

- **Settings** and its submenus now use your Station theme on the web and in installed apps. Browse by section or search for a setting. Your saved preferences carry over.
- In **Settings → Appearance**, preview any of the 15 Station themes or choose a layout. Select **Save changes** to keep your choices on this screen.
- **Forecast changes** and other in-app notifications now match the colors and fonts in Station view.

## [4.15.4] - 2027-01-01

- First-time setup on the web and in installed apps now opens in the Station console. **Get your token** shows where to find a personal use token. Select **Open Tempest settings** to get one.
- Copy your token, return to StormDesk and select **Paste**, then **Find stations**. On **Choose your station**, pick a station by name. When it’s ready, select **Open Station view**.
- For a different weather source, choose **Other stations**, **Use a location** or **Join my home**.

## [4.15.3] - 2027-01-01

- The Windows setup EXE and uninstaller now use the same tornado icon as the installed StormDesk app.
- Returning visitors to mystormdesk.com now see the current Station view on the left monitor, with **Radar** as the only toolbar action. The shared link preview shows the same layout.

## [4.15.2] - 2027-01-01

- StormDesk opens in Station view on the web and in installed apps, even if you saved the old dashboard as your home screen.
- We removed **All tools** from the Station view toolbar. Select **Radar** to open HookEcho without changing your layout.
- The Station header, browser icons and native launchers now use the same tornado artwork as the website.
- Linux builds use zbus 5.19.3 to fix a potential D-Bus deadlock ([RUSTSEC-2026-0752](https://rustsec.org/advisories/RUSTSEC-2026-0752.html)).

## [4.15.1] - 2026-12-31

- In Station view, narrow forecast panels now put dates below the day names so weather icons stay clear of the dates. Clocks and three-digit temperatures fit side by side with enlarged text.
- Opening the web app during an update now respects your usual start screen and saved bookmarks.
- Tap a history graph to see the reading at that point, even on tablets that leave focus on the previous control.
- The Linux AppImage restores the alert chime and uses the system speech engine’s own libraries for spoken alerts. After updating, use **Test voice** to check your audio output.

## [4.15.0] - 2026-12-31

### Station view

- Choose from 15 layouts and 15 themes on each screen. Select Console for a wind compass and detailed forecast or Wall for a large display.
- Open wind or rainfall history from a reading. Check observation age, forecast updates and weather alerts separately. Open HookEcho Open Sky only when you choose Radar.
- Use **All tools** for Planner, settings, places, archives, station switching and the original radar workspace. Choose **Station view** to return. Existing display customizations and pinned wall screens are preserved.
- Station view uses the existing host and weather providers. A selected non-Tempest source takes precedence over previously saved Tempest fields. Installed web screens can fall back to cached scripts and styles when an update temporarily returns an error page.

### Linux

- Updated the desktop D-Bus libraries to zbus 5.19.2 and zvariant 5.15.2 for [RUSTSEC-2026-0724](https://rustsec.org/advisories/RUSTSEC-2026-0724.html), [RUSTSEC-2026-0740](https://rustsec.org/advisories/RUSTSEC-2026-0740.html) and [RUSTSEC-2026-0741](https://rustsec.org/advisories/RUSTSEC-2026-0741.html).

### Upgrade

Keep a backup of each station. Install the update on your existing desktop or server host to update its built-in dashboard. No profile conversion or replacement collector is required. Standalone browsers still need a host for local uploads and archive tools.

## [4.14.2] - 2026-12-21

### Automatic Tempest history

- Desktop and server hosts now sync by default when you connect a Tempest station. Existing connections start automatically on upgrade. An empty archive can fill even when the computer receives no local hub broadcasts.
- StormDesk requests the latest day first, then works back one day at a time to station registration or your retention limit. It keeps existing observations and avoids counting rain and lightning twice when older five-minute summaries overlap new readings.
- While the host runs, it checks for new readings about once a minute, revisits recent intervals for delayed uploads and catches up after downtime. Failed requests retry from the last successful batch.
- Open **History → Almanac · all time** to check progress. History charts on the host and connected screens refresh as readings arrive. Phones and browsers can view the archive through the host’s dashboard.

### Upgrade

Back up each station and install 4.14.2 on the desktop or server that stores your history. Leave that host running during the first import. Updating a standalone mobile app or web page alone cannot start a local archive.

## [4.14.1] - 2026-12-21

### Plan the next ten days

- Weather now opens in Planner with an OLED-black background and yellow accents. Eight live readings sit above the daily temperature ranges. Choose a date to inspect hours, rain, wind and gusts alongside it.
- Open **Compare models** to see the station-adjusted forecast, original Tempest range and available model estimates. Expand **All hours** for finer detail.
- **Customize desk → Forecast layout** brings back Classic. Custom panel and header arrangements stay in place. The reading animations can be paused.

### Forecasts that learn from a Tempest station

- On Automatic, the home station learns high and low corrections separately for each model and forecast distance. Each needs 25 matched days in a rolling 30-day window. At least three models must qualify for a day.
- Tempest supplies today, every hourly value and any future range that lacks enough evidence. The first calculation runs in the background. A new model cycle refreshes the local history automatically.
- Choose **Tempest only (home)** in Weather sources to skip learning. Other station types and saved locations keep their existing forecast options.

### Wall display and performance

- After five idle minutes the forecast changes to Wall display. Interact to return, pin the display from Weather or disable the timer under Appearance.
- Linux WebKit pauses idle artwork. The dashboard skips redundant updates, shares rain rendering and avoids scanning the whole archive to find its date range.
- In Classic, landscape screens with wide system fonts place view controls below the clock so current conditions stay readable.
- Forecast details handle local calendar boundaries, missing hours and incomplete warning periods more carefully.

### Upgrade

Install the matching package over your existing copy. Back up each station before upgrading. Version 4.14.1 replaces all earlier builds, which are deprecated. Keep your collector running for other household displays.

## [4.13.5] - 2026-12-10

### Fixed
- Accept Ambient WS-2000 custom-server reports that begin their measurements with `&PASSKEY=` without a preceding `?`. Configured upload keys still apply.

### Security
- Update `serde_json` to address [RUSTSEC-2026-0649](https://rustsec.org/advisories/RUSTSEC-2026-0649.html), [RUSTSEC-2026-0650](https://rustsec.org/advisories/RUSTSEC-2026-0650.html), and [RUSTSEC-2026-0659](https://rustsec.org/advisories/RUSTSEC-2026-0659.html).

## [4.13.3] - 2026-11-29

### Fixed
- Smooth out falling rain on Sky Theater forecast cards in the Linux AppImage and other Linux desktop builds that use WebKit compatibility rendering.
- Make thunderstorm lightning flash briefly and in turn across forecast cards without interrupting the rain.

## [4.13.2] - 2026-11-29

### Fixed
- Restore the credential-free `/public` dashboard for shared screens and reverse proxies.
- Fall back to an official National Weather Service image when a HookEcho radar snapshot is unavailable.

### Added
- Resize or hide Weather panels and gauges in Customize desk.
- Add a native dashboard reload and an option to open the desktop dashboard in a browser without restarting collection.
- Document a Home Assistant radar card and Synology setup with Portainer or Dockhand.

## [4.13.1] - 2026-11-29

### Added
- Show the highest-priority local weather alert on Home with its affected area, expiration and available official instructions. Open the full bulletin in a keyboard-accessible side panel, or a full-height sheet on phones.
- Highlight fresh rain, meaningful wind increases and gusts, and recent lightning directly on the Home gauges. Show event labels and recent strike distance and age. The emphasis remains readable with reduced motion.

### Changed
- Keep the forecast dashboard in view when warnings arrive. Automatic radar is an explicit preference for each screen, including upgraded installations. Radar stays available from the bulletin and navigation.
- Refresh the website and GitHub screenshots, hero animation, and captioned 30-second tour with the new alerts and live gauge activity.

### Fixed
- Update bundled Rust dependencies to address [RUSTSEC-2026-0592](https://rustsec.org/advisories/RUSTSEC-2026-0592.html) and [RUSTSEC-2026-0594](https://rustsec.org/advisories/RUSTSEC-2026-0594.html).
- Open the full weather alert from Home, including advisories and watches. Keep open details current, distinguish feed failures from clear conditions, and reject late responses for a previously selected location.
- Deliver fresh local and cloud wind and lightning events to the dashboard promptly, while suppressing stale, duplicate and cached reports as new activity.

## [4.12.1] - 2026-11-18

### Fixed
- Isolate selected Tempest devices and live feeds across station changes, cancel stale connections and reconnects, and reject old or duplicate current observations while accepting same-time enrichment.
- Serialize settings writes, preserve pending edits through conflicts and failures, and prevent older configuration responses from overwriting newer choices.
- Escape nearby-station provider text before rendering. Return a retryable error when ingestion fails to persist, keeping observations, channels and counters atomic.
- Reset alert history and derived metrics when the weather source or units change. Select air-quality hours using the provider's timezone and keep stale or missing readings unavailable.
- Calculate historical calendar days using IANA timezone boundaries, including 23-hour and 25-hour daylight-saving days; preserve observations while rebuilding only derived summary caches.
- Clear stale history charts and detail state, cancel outdated requests and keep timeline results scoped to the selected station or location.
- Reconcile radar when reduced-motion, E-ink or Eco preferences change, including delayed startup. Stop the legacy hero canvas while hidden and retain visible Sky Theater animations.

### Performance
- Allow one cold daily-summary build at a time, with shared browser requests and bounded retries, so competing archive requests do not occupy all normal server workers.
- Cache the public hurricane feed and failed-fetch cooldowns; coalesce timeline work and avoid refreshing hidden views.
- Replace archive endpoint scans with separate indexed minimum/maximum timestamp queries.
- In controlled local tests with a synthetic five-year archive of 2,628,000 observations, an unrelated request during four cold summaries improved from 7.17–7.81 seconds to 0.44–0.51 ms. Indexed archive endpoint queries improved from 117–123 ms to 0.004–0.024 ms. Results depend on hardware and data; see the [audit and regression report](docs/audit-2026-11-18.md) for methodology and limits.

### Documentation and media
- Refresh website and GitHub screenshots, the animated hero and a captioned, narrated 30-second tour showing Customize desk, movable gauges and menus, twenty themes and the full HookEcho radar viewer.

### Compatibility
- Preserve weather archives, existing station settings and local desk preferences. Keep the full app, Lite, all five gauge styles and HookEcho integration available.
- The earlier slow-upload isolation remains in place and passed regression tests. The new daily-summary cache is derived data; no observation migration is required.

## [4.12.0] - 2026-11-18

### Added
- Add Customize desk beside Gauge style, bringing appearance and arrangement controls together without leaving the weather view.
- Include five coordinated desk looks: Observatory, Mission Control, Skyline Glass, Weather Journal and Night Watch. Choose from all twenty existing theme options, with coordinated gauges or an independent gauge style.
- Move navigation to the top, bottom or either side; reorder navigation tabs, header items and gauges; and arrange weather panels across the top row, main column, sidebar and bottom row. Adjust icon placement and restore the default layout when needed.

### Compatibility
- Personalization stays local to each screen. Existing theme, gauge, units and motion choices are preserved until changed; station connections, archives and weather data are unaffected.
- Sky Theater forecasts, the full HookEcho radar viewer, History and Lite remain available. The standard Observatory arrangement remains the default.

## [4.11.0] - 2026-11-17

### Changed
- Apply Observatory styling to Balanced Desk, including a larger place/date heading, actual temperature above feels-like, prominent current conditions, and refined gauges and context panels.
- Use Sky Theater forecast scenes with prominent rain probabilities and condition-driven animation; respect all motion preferences and retain all five gauge styles.
- Replace the main river summary with upcoming Weather Changes for temperature, gusts and cloud cover. Keep estimates, gaps and cached data explicit, with details available on demand.

### Performance
- Reuse history chart calculations and accessibility preparation, avoid large-array argument overflows, and skip unchanged clock/date/time-zone writes.
- Release hidden radar documents, abandoned observers and disconnected SSE subscribers; bound dashboard timing entries and avoid duplicate Lite API module state.
- Deduplicate slow backend forecast, Home Assistant and drought requests with keyed caches and short failure retry windows. Bound background maps, pairing attempts and simultaneous downloads.

### Fixed
- Isolate request bodies on two upload workers with two waiting slots, preserving four normal HTTP workers. Close excess uploads, enforce ten-second idle and thirty-second ordinary body deadlines, and allow authenticated backup inspection up to thirty minutes and 8 GiB.
- Reject incomplete or oversized mutation bodies, keep archive confirmation reads outside the configuration lock, and prevent pipelined requests behind streams from exhausting workers. Bound discarded-body memory and cancel buffered follow-ups after connection abort.
- Preserve correct station identity in forecast/history caches and observation overlays; prevent old responses from overwriting newly selected places. Handle polygon holes, unit conversion, quiet-time parsing and retention overflow correctly.
- Strengthen local browser Origin/Host authorization, paired credential boundaries, public-data redaction and service-worker caching. Create new credential-bearing files with owner-only permissions on Unix and fail securely if pairing randomness is unavailable.
- Replace yanked async-executor 1.14.0 with 1.14.1, synchronize offline Flatpak dependencies, and add regression checks for the new behavior. Existing SQLite security fixes remain included.

### Compatibility
- Existing settings and archives are preserved. Custom reverse proxies should preserve the public Host and use paired credentials for editing. Explicit legacy LAN access remains supported.
- Stalled, oversized or excess uploads are disconnected and may need retrying. The full browser app, Lite, HookEcho radar and station collection remain available.

## [4.10.3] - 2026-11-17

### Changed
- Put current feels-like temperature first in the weather header, with actual temperature underneath and larger current-condition artwork and labels. Keep selected-hour forecasts separate, missing data explicit, and the Balanced Desk layout responsive.

### Fixed
- Update bundled SQLite to 3.54.1 to address RUSTSEC-2026-0459, a memory-disclosure issue when opening crafted database/WAL pairs.
- Include the fix that preserves live sources when rapidly switching detail dialogs.

## [4.10.2] - 2026-11-17

Unpublished build; superseded by 4.10.3 before release.

### Changed
- Lead the weather header with a large, labeled current feels-like temperature, with actual temperature underneath. Keep the selected-hour forecast separate from current conditions.
- Make current weather easier to recognize with larger condition artwork and a prominent text label for rain, sun, clouds, and other conditions. Preserve the Balanced Desk layout and responsive smaller-screen behavior.

### Fixed
- Keep unavailable current readings explicit instead of substituting a selected future hour or displaying missing values as zero.
- Include the 4.10.1 fix that preserves live sources when rapidly switching detail dialogs.

## [4.10.1] - 2026-11-01

### Fixed
- Preserve live sources, including air quality, when rapidly switching Balanced Desk detail dialogs. A delayed close event can no longer remove content from the newly opened dialog.
- Add regression coverage for rapid detail switching and clearer CI diagnostics for UI validation failures.

## [4.10.0] - 2026-11-01

### Changed
- Open Weather with Balanced Desk: a full-width row of ten aligned forecast cards, larger live gauges, a compact hourly outlook, and astronomy. Keep the main view within normal desktop windows without page scrolling; reflow for smaller screens.
- Open detailed precipitation, visibility, astronomy, hazard, atmosphere, air-quality, and ground information in dialogs instead of extending the dashboard. Retain the existing forecast-day and gauge detail views.
- Use existing live station and forecast data, preserve units, themes, selectable gauge styles and reduced-motion preferences, and keep HookEcho radar and station history available.

### Added
- NOAA WPC Winter Storm Severity Index (WSSI) overall Days 1–3 impacts for the selected location in the contiguous United States, with issue and validity times. Missing coverage stays unavailable rather than implying an all-clear.
- NOAA NWPS forecast maximum, forecast time and source units for the configured river gauge, with flood stage where comparable. No nearby gauge is silently substituted; the gauge forecast is distinct from observations and does not establish property flood risk.

## [4.9.0] - 2026-11-01

### Added
- Hourly precipitation amounts, running forecast totals, peak timing, and a complete hourly precipitation/visibility table. Amounts include snow water equivalent; missing hours and unknown accumulation intervals never count as zero precipitation.
- Forecast visibility and low-visibility timing alongside the hourly outlook, with gaps kept explicit instead of inventing a clearance time.
- Official WPC excessive-rainfall outlooks for days 1–3, experimental NOAA HeatRisk for up to seven days, and separate SPC tornado, hail, and damaging-wind probabilities for days 1–2. Validity periods, coverage, missing data, and conditional intensity are clearly labelled.
- Expandable soil temperature and moisture estimates plus nearby observed cloud ceiling and visibility, including station distance, observation time, and outdated-report labels.
- Daily high, low, and precipitation model ranges in forecast-day details where at least two complete model forecasts are available. Model differences are not presented as calibrated probabilities.
- Expandable temperature and precipitation comparisons with a modeled 1991–2020 baseline and a compact summary of changes since a previous saved forecast. Precipitation comparisons require complete calendar periods and clearly identify archive lag.

### Fixed
- Isolate forecast snapshots and normal-temperature caches by weather location and units so switching places cannot compare unrelated forecasts.
- Keep specialist data cached and load soil, observations, and climatology on demand; retain the 4.8.1 renderer and startup performance fixes.

## [4.8.1] - 2026-11-01

### Fixed
- Start the application once: nearby-station distance calculations no longer import the startup module under a second URL. Stop conflicting settings saves and repeated dashboard rebuilds.
- Cancel duplicate scheduled settings saves and prevent conflict resolution from scheduling another save.
- Let Auto motion select lighter effects when the Linux desktop uses software rendering. Explicit Full motion remains available.
- Include the GStreamer plugins needed by locally built AppImages.
- Animate forecast thumbnails as whole layers instead of running a separate SVG animation timeline in every day and hour. Keep the animated current-weather icon, Orbit Glass gauges and motion preferences.
- Remove repeated blur passes around forecast and Orbit Glass icons; use a static forecast glow.
- Scale Forecast desk readings and columns to the browser window, including ultrawide displays.
- Keep capable browsers on the full dashboard after a refresh or interrupted load; retain the explicit Lite view and appliance compatibility routing.

## [4.8.0] - 2026-11-01

### Changed
- Ship Forecast desk as the opening Weather view: larger Orbit Glass readings, a centered hours/minutes/seconds clock, all ten forecast days near the top, and compact sun, moon and twilight beside them. All five gauge styles and the full HookEcho radar remain available.
- Add a selectable hourly outlook for the next 24 hours and tomorrow, showing temperature, precipitation chance, wind and gusts, with feels-like temperature, humidity, cloud cover and UV details.
- Replace repeated pressure/solar/rain-rate panels with upcoming precipitation, forecast daily totals, visibility, cloud cover, estimated convective cloud base and freezing-level altitude. Availability depends on the forecast provider; missing readings remain unavailable. Cloud base is an estimate above ground, not a measured ceiling.
- Fill missing Tempest atmosphere fields and precipitation totals from the existing Open-Meteo request, without replacing station readings or adding another polling job.
- Reuse the existing forecast feed and local animated icons. Retain units, reduced-motion preferences, station/archive behavior, and forecast/radar switching.

### Fixed
- New hourly panels respect provider day boundaries across daylight-saving changes and clear old-place data when the location or units change.
- Normalize additional Open-Meteo forecast fields, including nighttime hourly icons and daily wind/precipitation values. Convert provider visibility and freezing-height units to metres before display, including imperial responses.

## [4.7.0] - 2026-11-01

### Changed
- Forecast & sky is the opening Weather view on every new session, including upgrades. HookEcho radar stays available through the view switch and the dedicated Radar tab.
- Animated glass forecast cards with an expanded Today tile and day details, plus an astronomy scene showing sunrise, sunset, daylight, moon phase, moonrise/set, golden hour and civil, nautical and astronomical twilight.
- Keep Graphite styling and all five gauge styles, with Orbit Glass as the default. Animation respects reduced-motion preferences and pauses when the Weather screen is hidden.
- Remove the Local signals block, 48-hour forecast/model section and Outdoor activity windows from the Weather dashboard. Existing header alert notifications remain available.

### Fixed
- Turning radar off unloads the viewer and cancels pending map startup.
- Missing astronomy data clears old values. Moonrise/set results are scoped to the current location and local date.

## [4.6.1] - 2026-10-31

### Fixed
- Update stable Tauri plugins, TLS verification libraries, root certificates and ZIP handling to remove the release audit's vulnerability findings. MQTT uses verified native TLS with the operating system's certificate store; Linux distributions include the OpenSSL 3 runtime.

### Changed
- Radar-first Graphite interface with compact live gauges integrated above the official HookEcho viewer at app.hookecho.io. Current conditions stay above the map; forecasts and local signals remain below it.
- Orbit Glass is the default icon style, with Liquid Chrome, Neon Trace, Precision Dial and Pixel Pulse available in the radar shelf. Choices persist per screen; missing readings and reduced-motion preferences remain respected.
- Weather requests share bounded caches, respect retry delays, and retain clearly labeled saved readings through outages. Hidden screens pause unnecessary work.
- Add forecast model selection, saved places, sensor channels, environmental sources, archive imports, exclusions, notes, recovery and reports. Protect station isolation and reject stale in-flight results when switching stations.

## [4.5.2] - 2026-10-07

### Added
- StormDesk Lite now includes basic 24-hour and seven-day History from the local archive, Tempest, or bounded browser samples.
- Linux browser-mode downloads for x86-64 and ARM64 keep the station collector without GTK or WebKit.

### Fixed
- Route Samsung Smart Hub, Family Hub, ChromeOS, and low-memory browsers to Lite before the full dashboard loads. Offer Lite after a failed full boot and allow `?full=1` to retry.
- Use software compositing automatically for AMD AppImages when the native renderer is unreliable. Defer advanced dashboard modules and pause radar work outside its page.
- Serve `/lite/` correctly from the StormDesk local host.

## [4.5.1] - 2026-09-27

### Fixed
- Let the Linux AppImage start as a normal, tileable window on Omarchy/Hyprland, so it can share the screen with another app. Keep KWin’s first-frame maximization workaround.

## [4.5.0] - 2026-09-27

### Added
- Ten Observatory dark palettes in Appearance, including Graphite Silver, Midnight Violet, Carbon Lime, Ocean Abyss, Night Spruce, Oxblood Rose, Burnished Copper, Electric Indigo, Petrol Citron, and Espresso Gold.

### Changed
- Weather uses Field instruments: eight distinct live gauge faces, with Dew Point after Humidity. Missing data stays visibly unavailable; the layout adapts to four columns on tablets and two on phones.
- First-run welcome uses three clear setup cards: Find my weather, Bring my station, and Join my home. Setup fields appear only after choosing a path; location-only setup no longer waits for station readings.
- Settings home replaces Basics / Appearance / Advanced with six searchable category cards. Existing preferences and controls are preserved; specialist tools expand on demand.
- Observatory dashboard: compact current conditions, ten-day forecast, central HookEcho radar, and eight readings in the approved order.
- Local signals, astronomy, and device health share one rail; a local clock sits beside official alerts. Forecast rows open accessible details, and advanced weather tools remain available.
- Refreshed website and GitHub documentation, screenshots, ten-theme gallery, hero GIF, and video tour.
- New installs default to Graphite Silver. Existing theme selections and classic palettes remain available.
- Removed the extra radar heading and header overflow menu; simplified the local signals rail and forecast rows.

## [4.4.0] - 2026-09-23

### Changed
- Open directly to a fixed nine-gauge Weather dashboard with a six-day forecast, rain chance outlook, and a short summary of what happens next. Gauge details link to filtered History.
- Focus Radar on the HookEcho map and an official warning banner. History now starts with clear snapshot cards, with detailed charts and records available when needed.
- Default to OLED black and offer blue, light, high contrast, and ember themes in Appearance.
- Start setup with a location and make station connection optional. Keep source and freshness information visible, and put integrations and detailed rules under Advanced.

### Fixed
- Preserve existing station connections, history, integrations, and notification choices while protecting the gauge arrangement from accidental edits.
- Improve alert status wording and make custom sounds and speech opt-in.

## [4.3.4] - 2026-09-15

### Fixed
- Let the Docker container initialize root-owned bind mounts before dropping privileges, so the archive opens and station observations can be stored.
- Keep the Docker build and runtime on Debian Bookworm to avoid GLIBC version mismatches.

## [4.3.3] - 2026-09-11

### Changed
- Open the full nine-gauge dashboard on every launch in the website and desktop app.
- Default gauge rows: Rain, Lightning, Wind; WBGT, UV Index, Wet Bulb; Pressure, Humidity, Dew Point. Saved custom arrangements remain available.

### Fixed
- Let mouse and touch tile dragging control visual placement, preserving the new order across reloads.
- Prevent a touch drag from opening the tile's detail view when released.

## [4.3.2] - 2026-09-11

### Changed
- Added an optional offline Kokoro Michael male voice for Linux, preferred over browser speech when installed, with a verified model installer and visible engine label.

### Fixed
- Build local AppImages in an Ubuntu 22.04 container to avoid Arch GTK loader and bundled strip incompatibilities.

## [4.3.1] - 2026-09-11

### Fixed
- Read all official watches and warnings aloud, including Moderate-severity events, while keeping routine advisories silent.
- Keep simultaneous and failed announcements pending independently of banner deduplication. Expired alerts and previous locations are discarded; emergencies and severity increases can announce again.
- Add Enable / Test voice, visible playback status, delayed-voice handling, and explicit retry after browser playback errors or a ten-second startup timeout.
- Add a local Linux espeak-ng fallback when browser speech cannot start. Debian and Arch packages require espeak-ng; AppImage users install it through their package manager.

### Notes
- Speech requires an open dashboard. Browser playback may require a tap and an installed system voice. The voice test does not send push notifications.

## [4.3.0] - 2026-09-11

### Changed
- Introduced the Midnight Glass Desk with a bold live clock, watches/warnings/advisories banner, and six instrument gauges including wet-bulb temperature and lightning distance.
- Refreshed the StormDesk screenshots and product previews on GitHub and HookEcho.

### Fixed
- Kept controls visible and browser history correct in the Android app.
- Reduced renderer load on Samsung Family Hub browsers by using lightweight radar.
- Fixed the embedded radar repeatedly zooming back out during zoom-in gestures. HookEcho now distinguishes its own saved URL updates from incoming navigation, preventing an older camera position from being reapplied. The shared viewer update is delivered through `hookecho.pages.dev`; see [HookEcho #320](https://github.com/d4vid87/hookecho/pull/320).

## [4.2.0] - 2026-09-07

### Changed
- Redesigned Desk, Timeline, Radar, Local Signals, Data, and Settings with a consistent dark layout and streamlined navigation.
- Simplified the forecast outlook and progressive detail panels.
- Updated StormDesk branding across desktop, Android, web, and installer icons.
- Refreshed documentation, screenshots, and animated product previews.
- Matched the container build image to its Debian Bookworm runtime to avoid glibc compatibility failures.

## [4.1.0] - 2026-09-06

### Changed
- Rebranded the complete project as StormDesk: GitHub repository, desktop and mobile apps,
  package IDs, container, Flatpak, MQTT topics, documentation, updater, and HookEcho integration.
- Reworked the Desk into a streamlined OLED-black layout with neon-green data, a modern compact
  navigation bar, concise gauges, four-day forecast rail, and expandable expert detail.
- Moved official alerts into a scrolling hero banner and added an actionable current-plus-next
  weather summary while keeping the animated sun, moon, and weather art.
- Simplified Settings into Basics, Appearance, and Advanced views.
- Expanded Local Signals with live status, atmospheric trend, storm proximity, the next six hours,
  an outdoor-window recommendation, and quick notification controls.
- Restyled Timeline and Data to match the OLED interface, made Dark Streets the radar default,
  and gave forecast models distinct blue, green, lime, and red lines.

## [4.0.0] - 2026-09-04

### Added
- **Weather Timeline.** A compact Desk strip and a full Timeline tab combine the past 24 hours
  with the next 48: rain windows and the 15-minute nowcast, thunder, snow and ice, freezes,
  heat index, strong wind, unhealthy air, rapid station changes, official alerts and sun times.
  Adjacent hours become one event, quiet one-hour forecast noise is suppressed, and a click opens
  the underlying observation detail. Thresholds and categories are configurable in Settings.
- **Plain-language confidence.** Forecast events say High, Medium, Low or Unavailable and why,
  using the existing GFS, ECMWF, ICON, GEM and HRRR guidance. Exact contributing values and data
  age stay behind an expander.
- **Health Center.** Browser, server, ingest, forecast, alert, radar and archive checks are shown
  together with safe actions: retry, clear stale caches, use still radar, checkpoint SQLite,
  save the Safe renderer or open the LAN dashboard. A copyable support report excludes secrets
  and location.
- **Complete `.wdbak` backup and restore.** One portable SQLite file carries history, settings,
  layouts, rules and metadata. Restore is staged, inspected and confirmed; corrupt, incomplete or
  newer formats are rejected before live data changes. Applying it keeps a pre-restore recovery
  bundle and rolls back failures.
- **Browser fallback.** `--browser` runs the server and opens the dashboard without a webview.
  On Linux, a native window that never becomes ready automatically opens that same dashboard in
  the system browser after 20 seconds, so the Chromebook EGL failure no longer strands the app.
- First-run setup now shows explicit station, first-reading and forecast verification progress.

### Changed
- `/health` exposes redacted server and archive status; `/health/action` accepts only fixed safe
  actions. `/backup.wdbak`, `/restore/inspect` and `/restore/apply` form the recovery interface.
- Open-Meteo forecast hours now retain relative humidity so heat events use heat index rather
  than air temperature alone.

## [3.4.0] - 2026-09-03

### Fixed
- **Blank window on Linux.** The AppImage always runs under XWayland, and there an Intel iGPU
  (a Chromebook's UHD 600) painted nothing at all even with the DMABUF renderer off. Rendering is
  now a setting — Settings → Window rendering, `Auto` / `Safe` / `GPU` — overridable per launch
  with `WD_RENDER=safe` or `--render safe`, and `Auto` turns software compositing on for exactly
  that combination. The app prints one line at startup saying what it picked. Because the setting
  syncs from any browser on the LAN, a machine showing a blank window can be fixed from a phone.

### Added
- **Continuous integration.** `cargo test` and a headless-browser run of the whole site — three
  motion levels by three screen sizes, failing on any self-check — now run on every pull request,
  with a screenshot of each combination kept as an artifact. `bash .github/ci/selftest.sh` runs
  the same thing locally.
- **A one-column phone pass.** Held upright, the tabs and the settings gear move to the bottom of
  the screen where a thumb reaches them, every control is at least 44 px tall, text inputs no
  longer zoom the page when focused, and Save stays pinned to the bottom of the drawer.
- **The overnight dim follows the sun.** It now ramps over the hour after sunset and the hour
  before sunrise, a minute at a time, instead of stepping to 45% at some point in the next quarter
  of an hour.
- **Tap the hero icon to hear the day** — the current reading, the high and low, the 24-hour story
  and the alert state, read aloud. Settings → Kiosk can also schedule one spoken briefing a day at
  a fixed time.
- **Rate-of-change and forecast alert rules.** Seven new metrics to build rules on: temperature,
  pressure and humidity change over the last hour, and the forecast low over 18 hours, rain chance
  over six, peak gust over a day and tomorrow's high. A forecast rule is evaluated the moment a
  new forecast lands rather than waiting for the next station report.
- **Click a point on a chart** on the Boards or in the almanac explorer to open the detail panel
  on that moment, not on the last 48 hours.
- **A still radar image on weak hardware.** Anything running Lite motion or eco mode gets one
  radar PNG every five minutes instead of the live wasm viewer; tapping it opens the full map.
  Motion → Full puts the live map back.
- **US Drought Monitor** on the Fire card: the county's class and how much of it is in that class,
  fetched by the app's own server (neither the Drought Monitor nor the county lookup it needs
  serves CORS headers).
- **Archive retention.** Settings → Keep history for: forever (the default), or 1, 2, 5 or 10
  years. Deletion runs hourly, a week at a time, so it never blocks an incoming reading.
- `/history/tuples` accepts `from` and `to` as well as `hours`.

### Changed
- **The rain and lightning counters survive a restart.** They are stored alongside every reading,
  so rain that fell while the app was down is scored once when it comes back — unless it was down
  more than a day, in which case the counter is started cold rather than trusted.
- **`/history/daily` no longer rescans the whole archive per request.** Everything before today is
  aggregated once and cached; only today's rows, an index range, are recomputed.

## [3.3.0] - 2026-09-03

### Added
- **Motion, as a setting.** Settings → Motion picks `Auto`, `Full`, `Lite` or `Off`. Auto is Full
  on a desktop and Lite on the hardware eco mode already calls slow (a wall tablet, a 4 GB
  Chromebook). `prefers-reduced-motion` and the e-ink palette force Off, and `?motion=` overrides
  everything for one page load. Eco mode is now only about polling rate.
- **The hero is a sky.** The gradient behind the numbers is interpolated from the station's own
  sunrise and sunset rather than snapped between five presets, and at Full a sun or a phased moon
  rides its real arc across the panel.
- **Vendored Meteocons** (MIT, Bas Milius) for every condition glyph — animated at Full, static
  at Lite and Off.
- **Barlow Semi Condensed**, bundled, for the clock, the hero temperature and every gauge readout.
  Tabular figures, so a counting number does not shuffle the line it sits on.
- **Broadcast choreography.** Numbers count to their new value and flash as they land, gauge
  needles swing (the short way round), panels swoosh in behind a band of light on a tab change,
  and rearranging the layout animates instead of jumping.
- **A severe-weather crawl.** Under a Severe or Extreme warning the signal ticker becomes the red
  alert crawl, carrying the event and its headline.
- **Severe and emergency alerts are read aloud**, on by default. Only Severe and Extreme (and any
  headline carrying the word *emergency*) — the routine advisories that used to be read out are
  not. If the browser refuses to speak before the page has been touched, the announcement is held
  and made on the first tap.

### Changed
- Gauges, day cards and the hero are built once and updated in place. The 48-hour chart and the
  ticker skip writes that would produce identical markup.
- `Eco mode` in Settings is labelled "slower polling"; the animation half of it moved to Motion.
- Static assets carry an `ETag` and a cache policy: fonts and icons for a week, code and markup
  always revalidated.

### Fixed
- Saving settings repeatedly left a WebSocket (and a reconnect timer) per save, and `/events`
  left an `EventSource` per init.
- Several panels registered their event listeners again on every settings save, so one
  observation triggered several renders.
- The detail slide-over raced itself when two metrics were opened quickly, and its Escape key
  also dropped the dashboard out of kiosk mode.
- Charts read two CSS variables that do not exist (`--bg-2`, `--fg`), reallocated their bitmap on
  every hover frame, and kept a stale bitmap after a resize.
- The 10-day board compared NWS periods against the wrong day whenever the forecast started with
  "Tonight"; the 7-day precipitation outlook plotted every bar a day early west of Greenwich.
- The Fire card printed millimetres under an inches label; forecast snapshots and verifications
  are now tagged with the units they were recorded in.
- The AQI card showed midnight's value after 23:00; a single missing hour blanked the 48-hour
  temperature line; muggy wording and the day-card arc were pinned to °F.
- Layout presets could permanently hide the severe, winter and tropical cards.
- A negative refresh interval was accepted and became a busy loop.
- The Home Assistant panel kept polling after its entity list was cleared, and two quick saves
  could leave an orphaned MQTT client publishing.
- The service worker's "never cache" list missed `/api`, `/ha`, `/alerts` and `/discover`.
- The radar panel says so when the viewer is unreachable, and its camera is persisted on a 5 s
  debounce instead of once a second.

### Performance
- Repainting the Desk from a station observation (the common case, once per `refreshSec`):
  **8.4 ms → 7.4 ms** per render, measured headless over 120 renders at Lite. Full motion costs
  about 1.5 ms more per render than Lite by design — that is what the setting is for.
- One in-flight/30-second memo in front of `getJSON`, so the panels that ask for the same URL at
  the same moment share one request.
- `localStorage` writes are skipped when the payload is byte-identical.
- Boot no longer blocks the whole module graph on a config fetch, and the graph is `modulepreload`ed.
- Server: one kept-open SQLite writer instead of a fresh connection per reading, a cached settings
  file, `MIN/MAX(ts)` instead of `COUNT(*)` behind `/history/daily`, and a 5 s deadline on
  `/ha/states`.

## [3.2.3] - 2026-08-31

### Fixed
- **Blank window on some Linux GPU/compositor combinations** (seen on Hyprland with Intel UHD
  600 graphics): StormDesk started and ran, but never drew anything. WebKitGTK's DMABUF
  renderer is now disabled by default on Linux. Export
  `WEBKIT_DISABLE_DMABUF_RENDERER=0` to force the old behaviour back on.

## [3.2.2] - 2026-08-30

### Fixed
- **Relaunching while StormDesk was already running crashed the old instance.** Each new
  launch tore down the previous instance's UI process, and its WebKit web process — busy in
  JavaScript — missed WebKit's shutdown deadline and was killed with SIGTRAP, leaving a core
  dump behind. StormDesk is now single-instance: a second launch focuses the window that is
  already open and exits.

## [3.2.1] - 2026-08-30

### Added
- **A Linux AppImage, and with it a Linux updater that actually works.** The in-app updater can
  only install an AppImage on Linux, and no release shipped one — every "check for updates"
  click on Linux was a path that could not complete. x86_64 releases now bundle an AppImage and
  `latest.json` points the updater at it. On a `.deb` (or any non-AppImage) install the updater
  now says to update through the package manager instead of failing.
- **A designed default layout.** A fresh install, a new browser and the reset button all land on
  a designed arrangement — current conditions, gauges, day cards, radar, then the core four
  cards — instead of raw markup order. Saved arrangements still win; only the starting point
  changed.
- **`--version` and `--check`.** `stormdesk --check` asks the running server for its source
  and the age of the last reading, and exits non-zero if nothing has landed — a headless Pi
  install no longer needs a browser to be verified.
- **WeeWX, documented.** WeeWX's Weather Underground uploader pointed at
  `/updateweatherstation.php` feeds StormDesk today; [docs/weewx.md](docs/weewx.md) has the
  five-line stanza (#47).

### Fixed
- **Switching station brands now really leaves Tempest behind (#37).** Choosing a non-Tempest
  brand cleared the device ID but left the token and station ID, so the forecast kept coming
  from WeatherFlow. All three are cleared on a brand switch, and the forecast routes to
  open-meteo whenever a non-Tempest source is set, even over a stale token.
- **A public Tempest station that returns 401 says why (#38).** WeatherFlow only serves a
  station's data to its owner's token; the wizard and diagnostics now say so where the ID was
  typed, instead of a bare 401.

### Security
- **The `rustls-webpki` advisory in our dependency tree is not reachable from StormDesk, and there
  is now a written record of why.** The affected 0.102.8 comes in twice, both times under `rumqttc`,
  the MQTT publisher; the panic it describes (RUSTSEC-2026-0104 / GHSA-82j2-j2ch-gfr8) is in CRL
  parsing, code that runs only for a revocation list the application hands it, and StormDesk hands
  it none — TLS is configured in exactly two places, both a bare
  `Transport::tls_with_default_config()`. No upgrade exists yet: the fix is in 0.103.13, there is no
  0.102.x backport, and `rumqttc 0.25.1` still asks for `rustls-webpki ^0.102.8`. So
  [SECURITY.md](SECURITY.md) stands in for the bump until a release moves, and `cargo deny check
  advisories` now fails if the exception stops being true (#55).

### Documentation
- A [SECURITY.md](SECURITY.md): where to report something, the LAN trust model in one place instead
  of only halfway down the README, and the analysis above with the commands to check it yourself.

## [3.2.0] — 2026-08-24

Home Assistant, done properly. The MQTT publisher, the alert engine and the Home Assistant
read-back all moved off the page and into the server, so they keep working with every window in
the house closed — which is the one thing an alert cannot depend on a browser for.

Two new repositories ship alongside this release: a
[HACS integration](https://github.com/d4vid87/ha-stormdesk) for a weather entity with a forecast
card, and a [Home Assistant OS add-on](https://github.com/d4vid87/stormdesk-addons).

### Added
- **Server-side MQTT publishing.** One Home Assistant device, nineteen entities, discovered with
  no YAML and no custom component. SI on the wire always — a units switch on the dashboard must
  never rewrite months of Home Assistant history. `feels_like`, `pressure_trend` as a word,
  `alert` and `rule` alongside the raw readings; the first fifteen carry `expire_after`, so a
  station that stops reporting shows as unavailable rather than serving a frozen number.
- **Server-side alert engine**, mirroring the page's rules latch for latch — same thresholds,
  hold times, AND conditions and re-arm band — plus the NWS poll. Pushes through ntfy, a webhook
  and the broker. The page stands down when the server is running, so nothing arrives twice.
- **Test push channels** in Settings sends one real notification down every configured channel.
  A test that takes a different path to your phone than the alerts do tests nothing.
- **Home Assistant entity picker.** The state list is fetched by the server, so the long-lived
  token never reaches a browser — and `cors_allowed_origins` in `configuration.yaml` is no longer
  needed, which is what used to make this fail for most people. Read-only, deliberately.
- **`GET /api/v1`** — named fields, SI, no credentials, and a version number that means it.
  Everything else this server answers is shaped for the page and free to change with it.
- **mDNS.** The dashboard announces itself as `_stormdesk._tcp`, and finds a WeatherLink Live
  console the same way — the *Find console* button in the wizard and in Settings.
- **Wind unit override** — mph, km/h, m/s or knots, independent of the master units switch.
- **Layout presets**: Wall landscape, Kitchen portrait, E-ink. A starting point to drag from.
- **Data and Signals cards are draggable**, resizable and hideable like every other panel.
- **Sun strength panel**: UV now and its band, burn time, today's peak UV and when, solar now,
  and the day's energy in kWh/m².
- **This day, other years** — what your own station recorded on this date in previous years.
- **Station elevation**, **three importable Home Assistant blueprints**, and
  [`docs/homeassistant.md`](docs/homeassistant.md).
- Ingress support: served behind a path prefix, the page is handed that prefix rather than
  firing absolute paths at whatever is in front of it.

### Changed
- The setup wizard leads with the brand of station rather than a Tempest token, and waits for one
  real reading before it closes — "68.2°F received ✓". A saved setting was never the same thing
  as a working station.
- Six files each carried their own copy of the metres-per-second conversion factor. One helper
  now: six chances for a chart to be plausible and wrong, removed.
- The Home Assistant settings are one section split into *Publish the station* and *Read entities
  back*, with a **Test both** button that connects for real and waits for the broker to
  acknowledge a message — a broker that rejects your password accepts the TCP connection first.

### Fixed
- The `alert` sensor kept its last headline forever, so an automation asking "is anything out
  right now" would have been answered by a thunderstorm that ended on Tuesday. It clears on the
  all-clear.
- Publishing no longer stops when the last browser tab closes.
- **The Android app is 16 KB page compatible.** Android 15 and up refuses a shared library whose
  segments are aligned to the old 4 KB page, and told every phone so in a dialog on first launch.
- **A phone in landscape is 780x360**, and the phone stylesheet asked about width alone — so
  landscape got the desktop treatment: drag handles over the panel titles, saved desktop widths,
  and the hero icon painted on top of the clock.
- Android draws edge to edge. The status bar sat on the tabs, and the last panel and the last
  setting sat under the gesture bar — which in landscape is down the right-hand side.
- The alert banners are in the page flow rather than over it, and four of them are taller than a
  phone held sideways: the dashboard was entirely behind its own warnings. The stack scrolls now.
- The hero clock, the wet bulb and WBGT gauges, and the sun and moon times were each painted over
  by something of their own — a drag grip, a thermometer column and the alert banners.

### Upgrading
Publishing used to run in the browser over a WebSocket. Change the broker address from
`ws://host:9001` to `mqtt://host:1883` — the app says so if you leave the old one there — and you
can drop `protocol websockets` from mosquitto if nothing else used it.

## [3.1.1] — 2026-08-23

Three things testers wrote in about, and the elevation setting the barometer always wanted.

### Fixed
- E-ink palette: the hero (and with it the clock) was white text on a white card, because the
  palette strips background images and the hero's colour lived only in a gradient. It now paints
  in the palette's own ink with a border, like every other e-ink panel.
- Eco mode's clock pace and seconds format were read once at load, so the toggle did nothing
  until a reload. The clock job re-registers on every settings change.
- Place search in the setup wizard looked dead: the results rendered below the fold of the
  wizard's scroll box, and a ZIP match was labelled "06092, Connecticut, United States" with the
  town nowhere in sight. Results scroll into view, labels carry the town, and the search is
  biased to your language and the location already on file.
- Polled stations (Davis WeatherLink Live and friends) showed the forecast model's wind on the
  gauges between forecast fetches — five minutes of somebody else's weather. Every observation
  now repaints the cached forecast with the station's own reading.
- A leftover Tempest device ID from an earlier setup beat the current brand when loading three
  hours of history, which is what left the hero reading "999m old". Brand wins, and switching
  brands clears the stale ID.
- `/diag` called the healthy state "throttled" — the WeatherLink poll runs faster than the
  archive's write gate by design. It now says so in words that don't look like a fault.

### Added
- Station elevation in Settings, in feet or metres to match your units. Only the barometer uses
  it: a station reading is reduced to sea level before it is shown, and doing that with the
  forecast model's elevation for the grid square instead of yours is why the dashboard and the
  console disagreed by a few hundredths of an inch.
- The live wind card says "1-min avg · polled" for brands that are polled. Only a Tempest hub
  broadcasts true three-second wind; resending a one-minute average every ten seconds is not a
  fast needle and shouldn't look like one.
- Settings warns when two consoles are writing into one archive with no ingest key set — their
  rows interleave and the trends read as noise.

## [3.1.0] — 2026-08-22

### Added
- Animated hero: rain, snow, drifting cloud and lightning drawn behind the numbers, keyed to the
  current conditions icon. Off entirely in eco mode and while the tab is hidden.
- Countdown to the next solar event on the hero ("Sunset in 1h 14m"), and visibility beside
  feels-like when the forecast source reports it.
- Source health dots at the end of the ticker — one per station source the LAN server holds,
  hover for its `/diag` line. Hidden where there is no server.
- Region presets (US/UK/EU/CA/AU) and a 12/24-hour clock setting, honoured by every time on the
  page including the big clock.
- "Why this forecast" — model timing, spread and station edge as one sentence above the model
  agreement rows — plus a trust badge from this install's own verification record.
- Kiosk mode: one switch for fullscreen, locked layout, hidden header and a screen wake lock.
  `k` toggles it; Escape, `f` or three taps on the clock leave it.

### Fixed
- A severe-weather banner now comes down when the warning expires, and a continued NWS warning
  no longer re-chimes every five minutes — the dedupe key is the warning, not its id (#38 sibling).
- A 401 on someone else's Tempest station now says the station isn't shared publicly instead of
  blaming your token (#38).
- **The barometer shows your barometer.** A station's own pressure reading is measured where it
  stands; every console quotes it reduced to sea level, and the gauge was quietly falling back to
  the model's sea-level pressure instead. Non-Tempest readings are now reduced using the station's
  elevation, which is the two-hundredths of an inch that made the dashboard look wrong next to a
  Davis or an Ecowitt console.
- **Self-check no longer probes WeatherFlow on installs that have no Tempest** — an Ambient or a
  Davis owner saw two red rows and reasonably read them as a broken app. It now checks the local
  station instead, and says so when nothing has reported in the last hour (#37).
- **The first-run wizard stops leading with a Tempest token.** Both routes are visible from the
  start and the other-brand section opens by default; nothing autofocuses the token field.
- **The phone app now says a console can't upload to it** instead of showing an address on
  `tauri://localhost` that nothing on the network can reach, and points at the cloud sources.

### Security
- **A crafted `/ingest` body no longer takes the server down.** A `%` in front of a multi-byte
  character put a string slice mid-character and panicked the worker thread that was handling it;
  four such requests left nothing answering on 8088 while the container stayed up and the archive
  kept filling, so it read as a network fault rather than a crash. `/ingest` takes no credentials
  by default, so anyone on the LAN could send them. Thanks to @parallaxintelligencepartnership
  (#48).
- **The container no longer runs as root.** Both ports are above 1024 and `/data` is the only path
  written, so the image runs as uid 1000. **Upgrading an install that bind-mounts a host directory
  needs a one-time `sudo chown -R 1000:1000 ./data`** — a root-owned data directory otherwise
  leaves the dashboard serving normally while storing nothing. Thanks to
  @parallaxintelligencepartnership (#49).

### Documentation
- WeeWX connects with no plugin: point its Weather Underground uploader at `/ingest` (#47).

## [3.0.9] — 2026-08-21

Everything here came out of what people reported after 3.0.8.

### Fixed

- **A station no longer stops reporting after the first reading.** One throttle was shared by every
  source, and it compared the timestamp inside the report rather than the clock on this machine. A
  console set even slightly ahead of real time — a WeatherLink Live is the one people hit — parked
  that throttle in the future, and every later reading was dropped until the app was restarted. The
  gate is now per source and runs on our own clock, so a wrong console clock can't stall it, and a
  push station and a polled one no longer starve each other. Report timestamps are clamped to
  within ten minutes of now, so a badly set console can't scatter rows across the archive either.
- **Consoles that upload on a different path are answered.** Weather Underground clones — Vevor,
  Sainlogic, Fine Offset and the rest — vary in where they post: with and without the
  `/weatherstation/` prefix, with and without a trailing slash on `/data/report`. All of them reach
  the ingest route now instead of a 404.
- **Placeholders stop claiming a Tempest token is required.** Panels that only need a location said
  "Needs a Tempest token", which sent people off to open accounts they never needed. They now say
  what is actually missing, and an install with only a saved place gets its forecast, ten-day and
  story — those come from open-meteo, free and worldwide.
- Failed station polls say what went wrong. A timeout or a refused connection was silent; it now
  logs the failure kind (never the URL — these carry API keys).

### Added

- **The running version is on screen**, beside Settings → Check for updates, and comes from the
  build rather than a string in the page that went stale two releases ago.
- **Station reporting**, under Settings: what each source last did, how many rows it has stored and
  how long ago. Answers "is my console actually getting through?" without a log file, and a
  screenshot of it answers most of a bug report.
- **Re-upload to Weather Underground and PWSWeather.** A console holds one upload address, so
  pointing it at StormDesk takes it off whichever network it was on. Put the station ID and key
  for either service under Settings → This computer and each reading is sent on once a minute.
- **A WBGT gauge** — the heat-stress number that accounts for sun and wind, which the heat index
  doesn't. Estimated from temperature, humidity, solar and wind, and labelled as an estimate: the
  real instrument is a black globe on a stand.
- **Airports can be added by code.** Type an ICAO like `KBDL` under Nearby stations for anywhere the
  radius scan doesn't reach, and it survives later scans. **Reset dismissed** brings back an airport
  that was closed with its ×.
- **A Help section in Settings**: per-brand setup, what version you're on and how to update, how to
  restore a panel you closed, where the forecasts come from, reading the dashboard on an iPad or
  phone, Docker, and what to do when Defender quarantines the installer.

### Changed

- The hidden-panel list has its own heading and names panels the way the page does, instead of
  sitting unlabelled below the saved layouts showing raw ids.
- Every release now publishes `SHA256SUMS.txt`, so an installer can be checked against it — and
  each Windows build is reported to Microsoft as a false detection.
- Bug reports have a template that asks for the version, install type and station brand up front.

## [3.0.8] — 2026-08-20

### Fixed

- **A group of panels can be moved as a group.** The gauges block, the day cards and the Desk grid
  are panels in their own right, but their drag grip sat at the top right — exactly where the last
  panel in the group's first row puts its own, which covered it. A group's grip and × now sit at
  the top left, where nothing else lands.
- **Any panel can be dragged to any part of the Desk, including the top.** A panel used to be
  trapped in the container it started in, so a card in the Desk grid could be reordered among its
  neighbours but could never be lifted above the gauges or up beside the hero. A drag now lands in
  whichever container the pointer is over, innermost first, and the new home is saved with the
  layout. Dropping a panel into a different grid clears a width that was measured against the old
  one.

## [3.0.7] — 2026-08-20

### Fixed

- Rearrange mode now actually shows the grips in the Android app. The rules that reveal them were
  scoped inside the phone media query in 3.0.6; they are keyed on the mode alone now, so nothing
  about how a given webview reports its width can swallow them.

## [3.0.6] — 2026-08-20

### Fixed

- **Panels can be rearranged on a phone again.** At phone width the grips and the × were hidden
  outright, which left the Android app on a handset with no way to move or hide a panel at all.
  Settings → **Rearrange panels** now turns them on for that device until the app is closed.
  Resizing stays off there: a phone gives every panel the full width and its natural height, so a
  resize handle would drag against a rule it cannot win.

### Documentation

- New hero GIF walking through first-run setup, the Desk, warnings and radar, and the intro no
  longer describes StormDesk as Tempest-only ([#27], [#28])
- A full-Desk screenshot and a national-mosaic screenshot under the hero ([#29], [#31]); the old
  Desk screenshot is gone ([#30])

## [3.0.5] — 2026-08-19

### Added

- **Support for weather stations other than a Tempest** ([#26]). Ecowitt, Ambient Weather,
  Davis (WeatherLink Live), AcuRite via rtl_433, La Crosse and any console speaking the Weather
  Underground upload protocol all feed the same dashboard. With no station at all, StormDesk
  runs on a forecast for a place you name.

### Fixed

- The Desk lays out correctly on a phone-sized screen ([#23])
- Forecast-change notifications no longer repeat ([#24])
- Panel resizes no longer grew by the font-size zoom on every drag ([#25])

## [3.0.4] — 2026-08-18

### Added

- The Android app holds the screen awake, so a wall tablet stays on the dashboard ([#21])

## [3.0.3] — 2026-08-18

### Fixed

- The LAN dashboard renders on older tablet browsers ([#20])

## [3.0.2] — 2026-08-18

### Fixed

- Config sync no longer answers its own broadcast ([#19])

## [3.0.1] — 2026-08-18

### Changed

- The radar embed points at `hookecho.pages.dev` ([#17])

## [3.0.0] — 2026-08-17

### Added

- **SQLite archive with backfill** — observations persist locally and history is filled in from
  the station's own record
- **Live streaming** of observations to every open browser
- **Seasonal outlooks**

### Fixed

- The updater permission is desktop-only; requesting it broke the Android build

## [2.0.1] — 2026-08-17

### Fixed

- Storm auto is an in-memory override, so a crash mid-storm no longer pins the radar on

## [2.0.0] — 2026-08-17

### Added

- **Eco pacing** — polling and animation back off when nothing is watching
- **Observation log**
- **Alert rules**
- **Themes**
- **Public page** — a credential-stripped read-only dashboard at `/public`
- Nearby sensors are added automatically within a radius

## [1.3.1] — 2026-08-17

### Added

- A Settings toggle for the Desk radar, off on a fresh install

### Fixed

- The Desk radar no longer loads at boot

## [1.3.0] — 2026-08-16

### Added

- Big hero clock
- Network config sync — one host's settings and layout propagate to every browser
- Lab view persistence

### Fixed

- Metric precipitation label

## [1.2.0] — 2026-08-15

### Added

- UDP-only mode, for running with no cloud account
- Hideable tabs and panels

### Fixed

- Errors are surfaced instead of swallowed
- Device-history units

## [1.1.2] — 2026-08-14

### Fixed

- Start maximized on Linux; the resize nudge is gone ([#7])

## [1.1.1] — 2026-08-14

### Added

- Diagnostics reports the webview viewport ([#4])

### Fixed

- The webview picks up the startup resize ([#5])

## [1.1.0] — 2026-08-14

### Added

- Durable radar site selection
- MQTT / Home Assistant publishing
- Android build

### Fixed

- CI builds the APK directly instead of through `tauri-action` ([#3])

## [1.0.6] — 2026-08-14

### Added

- An arm64 `.deb` for the Raspberry Pi

## [1.0.5] — 2026-08-14

### Added

- Stale badges, local UDP feed, layout presets, and four new panels

## [1.0.4] — 2026-08-13

### Performance

- Polling and animation stop while nothing is on screen

## [1.0.3] — 2026-08-13

### Fixed

- The Desk radar loads on click

## [1.0.2] — 2026-08-13

### Removed

- The AppImage target

## [1.0.1] — 2026-08-13

### Fixed

- Settings survive a restart — the window loads from the asset protocol
- Release automation creates the draft once, before the build matrix runs

## [1.0.0] — 2026-08-13

First release. A self-hosted weather dashboard for your own weather station, built for a wall
tablet on the LAN — vanilla JS, no build step, no framework, no chart library.

### Added

- Turnkey desktop apps for Linux, Windows and macOS
- Movable, resizable panels and a drawn icon set
- Radar from [Hook Echo-WX](https://github.com/d4vid87/hookecho)
- MIT license

[Unreleased]: https://github.com/d4vid87/stormdesk/compare/v4.5.0...HEAD
[4.5.0]: https://github.com/d4vid87/stormdesk/compare/v4.4.0...v4.5.0
[4.4.0]: https://github.com/d4vid87/stormdesk/compare/v4.3.4...v4.4.0
[4.3.4]: https://github.com/d4vid87/stormdesk/compare/v4.3.3...v4.3.4
[4.3.2]: https://github.com/d4vid87/stormdesk/compare/v4.3.1...v4.3.2
[4.3.1]: https://github.com/d4vid87/stormdesk/compare/v4.3.0...v4.3.1
[4.3.0]: https://github.com/d4vid87/stormdesk/compare/v4.2.0...v4.3.0
[4.2.0]: https://github.com/d4vid87/stormdesk/compare/v4.1.0...v4.2.0
[4.1.0]: https://github.com/d4vid87/stormdesk/compare/v4.0.0...v4.1.0
[4.0.0]: https://github.com/d4vid87/stormdesk/compare/v3.4.0...v4.0.0
[3.0.9]: https://github.com/d4vid87/stormdesk/compare/v3.0.8...v3.0.9
[3.0.8]: https://github.com/d4vid87/stormdesk/compare/v3.0.7...v3.0.8
[3.0.7]: https://github.com/d4vid87/stormdesk/compare/v3.0.6...v3.0.7
[3.0.6]: https://github.com/d4vid87/stormdesk/compare/v3.0.5...v3.0.6
[3.0.5]: https://github.com/d4vid87/stormdesk/compare/v3.0.4...v3.0.5
[3.0.4]: https://github.com/d4vid87/stormdesk/compare/v3.0.3...v3.0.4
[3.0.3]: https://github.com/d4vid87/stormdesk/compare/v3.0.2...v3.0.3
[3.0.2]: https://github.com/d4vid87/stormdesk/compare/v3.0.1...v3.0.2
[3.0.1]: https://github.com/d4vid87/stormdesk/compare/v3.0.0...v3.0.1
[3.0.0]: https://github.com/d4vid87/stormdesk/compare/v2.0.1...v3.0.0
[2.0.1]: https://github.com/d4vid87/stormdesk/compare/v2.0.0...v2.0.1
[2.0.0]: https://github.com/d4vid87/stormdesk/compare/v1.3.1...v2.0.0
[1.3.1]: https://github.com/d4vid87/stormdesk/compare/v1.3.0...v1.3.1
[1.3.0]: https://github.com/d4vid87/stormdesk/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/d4vid87/stormdesk/compare/v1.1.2...v1.2.0
[1.1.2]: https://github.com/d4vid87/stormdesk/compare/v1.1.1...v1.1.2
[1.1.1]: https://github.com/d4vid87/stormdesk/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/d4vid87/stormdesk/compare/v1.0.6...v1.1.0
[1.0.6]: https://github.com/d4vid87/stormdesk/compare/v1.0.5...v1.0.6
[1.0.5]: https://github.com/d4vid87/stormdesk/compare/v1.0.4...v1.0.5
[1.0.4]: https://github.com/d4vid87/stormdesk/compare/v1.0.3...v1.0.4
[1.0.3]: https://github.com/d4vid87/stormdesk/compare/v1.0.2...v1.0.3
[1.0.2]: https://github.com/d4vid87/stormdesk/compare/v1.0.1...v1.0.2
[1.0.1]: https://github.com/d4vid87/stormdesk/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/d4vid87/stormdesk/releases/tag/v1.0.0

[#3]: https://github.com/d4vid87/stormdesk/pull/3
[#4]: https://github.com/d4vid87/stormdesk/pull/4
[#5]: https://github.com/d4vid87/stormdesk/pull/5
[#7]: https://github.com/d4vid87/stormdesk/pull/7
[#17]: https://github.com/d4vid87/stormdesk/pull/17
[#19]: https://github.com/d4vid87/stormdesk/pull/19
[#20]: https://github.com/d4vid87/stormdesk/pull/20
[#21]: https://github.com/d4vid87/stormdesk/pull/21
[#23]: https://github.com/d4vid87/stormdesk/pull/23
[#24]: https://github.com/d4vid87/stormdesk/pull/24
[#25]: https://github.com/d4vid87/stormdesk/pull/25
[#26]: https://github.com/d4vid87/stormdesk/pull/26
[#27]: https://github.com/d4vid87/stormdesk/pull/27
[#28]: https://github.com/d4vid87/stormdesk/pull/28
[#29]: https://github.com/d4vid87/stormdesk/pull/29
[#30]: https://github.com/d4vid87/stormdesk/pull/30
[#31]: https://github.com/d4vid87/stormdesk/pull/31

[4.3.3]: https://github.com/d4vid87/stormdesk/compare/v4.3.2...v4.3.3
