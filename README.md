<p align="center"><img src="site/stormdesk-icon-512.png" alt="StormDesk icon" width="160"></p>

# StormDesk

**Your forecast. Your sky.** StormDesk opens with Observatory: a full-width row of ten aligned forecast cards, larger live gauges, hourly weather, and compact astronomy. The desktop view keeps everyday weather together, with deeper details in dialogs and a layout that reflows on smaller screens. The full [HookEcho](https://hookecho.io/) radar viewer and station history are one click away. Start with a location; connect a personal weather station when you’re ready. Free and open source, with no StormDesk account, ads, or subscription.

[Open the app](https://app.mystormdesk.com/) · [Download 4.13.5](https://github.com/d4vid87/stormdesk/releases/tag/v4.13.5) · [Website](https://mystormdesk.com/) · [Setup & help](https://mystormdesk.com/help) · [Release notes](CHANGELOG.md)

[![StormDesk 4.13.1 animated demonstration of the Home alert panel, live gauge activity and theme selection](docs/stormdesk-4131-hero.gif)](https://mystormdesk.com/watch/)

*StormDesk 4.13.1 · demo weather captured November 29, 2026. Illustrative readings and recorded interface; not current weather.*

[Watch the 30-second narrated tour](https://mystormdesk.com/watch/) · [Download the video](https://github.com/d4vid87/stormdesk/releases/download/v4.13.1/stormdesk-4131-promo.mp4). The tour uses AI-generated narration; captions and a transcript are available on the website.

[Home Assistant guides](https://mystormdesk.com/guides/) · [Updates](https://mystormdesk.com/updates/) · [RSS](https://mystormdesk.com/updates/feed.xml)

[![Read the latest StormDesk update](https://mystormdesk.com/updates/latest.svg)](https://mystormdesk.com/updates/latest?from=card)

### What’s new in 4.13.5

Ambient WS-2000 consoles can upload readings through their custom-server setting in awnet. Update the StormDesk installation that receives the reports.

### Forecast animations on Linux (4.13.3)

Sky Theater rain falls more smoothly in the Linux AppImage, and thunderstorm cards light up with brief, staggered flashes. These effects are available with Full motion.

### Desk controls and shared displays (4.13.2)

- **Resize or hide panels and gauges** in Customize desk, with preferences saved separately for each screen.
- **Share a read-only display** at `/public` on a desktop or Docker host without pairing.
- **Keep still radar visible** with a National Weather Service fallback if a HookEcho snapshot fails.
- **Reload the desktop dashboard** or open it in your browser from the tray menu while station collection continues.

### Weather alerts and live gauge activity (4.13.1)

- **Read weather alerts on Home.** The alert card shows what’s active, where it applies, when it expires, and any official instructions available. Select **Read alert** for the complete bulletin and any other active watches or advisories.
- **Stay on your forecast.** A warning keeps Home in view. Open HookEcho from the alert or the Radar tab, or turn on automatic radar for this screen in Settings.
- **See station activity as it happens.** Rain, meaningful wind increases and gusts, and lightning receive a brief highlight and a readable badge. Lightning reports include distance when available and how recently the strike was reported.
- **See the full release history.** [Changelog](CHANGELOG.md)

### Customize your desk (introduced in 4.12.0)

- **Customize desk:** open the control beside Gauge style to make the weather view yours. Choose Observatory, Mission Control, Skyline Glass, Weather Journal or Night Watch, plus any of the twenty theme choices.
- **Arrange your screen:** move navigation to any edge, reorder tabs, header items and gauges, and place weather panels in the top row, main column, sidebar or bottom row. Choose where icons sit and restore the default arrangement at any time.
- **Your preferences stay local:** each screen remembers its layout and appearance. Match gauges to a desk look or keep an independent gauge style. Existing themes, motion preferences, station settings and archives are preserved; Sky Theater and the full HookEcho radar remain included.

### What’s new in 4.11.0

- **Observatory:** refined graphite surfaces, a larger place heading, actual temperature above feels-like, and clearer current-condition artwork.
- **Sky Theater:** animated ten-day weather scenes with large, high-contrast rain chances. All five gauge styles and reduced-motion preferences remain available.
- **Weather Changes:** upcoming temperature, wind and cloud changes replace the river summary on the main desk; forecasts and missing data stay labeled.
- **Faster, lighter operation:** less chart work, fewer clock updates, and radar resources released when hidden. Concurrent upstream requests share cached work.
- **More reliable hosting:** slow uploads use a separate bounded pool, with connection deadlines and rejection of incomplete data. Local access checks and credential storage are strengthened; existing station archives and settings are preserved.

### What’s new in 4.10.0

- **Balanced Desk:** ten aligned forecast cards span the page beneath larger live readings, with a compact hourly outlook below. The main Weather view fits normal desktop windows without page scrolling; smaller screens reflow naturally.
- **Details when you need them:** open forecast, precipitation, visibility, astronomy, hazards, atmosphere, air-quality, and ground information in dialogs without stretching the dashboard.
- **More local context:** mapped NOAA winter impacts and the forecast maximum for a configured NOAA river gauge, where those sources provide data. Forecast estimates, observations, coverage, and unavailable readings remain labeled.
- **Live data throughout:** use current station readings and existing forecast services, with on-demand specialist feeds. Your units, themes, gauge styles, reduced-motion settings, HookEcho radar, and local archive remain available.

### Choose your setup

| Start in the browser | Run your own host |
| --- | --- |
| Open [app.mystormdesk.com](https://app.mystormdesk.com/), choose a location, and use forecasts, radar, and supported cloud station data. | Install the desktop app, Linux browser-mode package, or Docker image to collect supported station readings and keep your archive locally. |
| This browser keeps its own settings. No StormDesk account is required. | Leave the host running for collection and household screens. Unpaired screens are viewers on new hosts. |

Forecast and radar services need internet access. Station connection methods vary by platform; see [compatibility](https://mystormdesk.com/compatibility). [StormDesk Lite](https://app.mystormdesk.com/lite/) remains available for older browsers and lighter displays.

## Install StormDesk

Open the [latest release](https://github.com/d4vid87/stormdesk/releases/latest), then choose the
file for your device.

| Your device | File to choose | What to do |
|---|---|---|
| Windows 10 or 11 | `StormDesk_*_x64-setup.exe` | Open the file and follow the installer. Allow access on private networks when Windows asks. |
| Mac | `StormDesk_*_universal.dmg` | Open the file, then drag StormDesk into Applications. |
| Ubuntu, Debian, or Linux Mint | `StormDesk_*_amd64.deb` | Double-click the file, or use the short command below. |
| Other 64-bit Linux computers | `StormDesk_*_amd64.AppImage` | Make the file runnable, then open it. See the short command below. |
| Raspberry Pi 4 or 5 | `StormDesk_*_arm64.deb` | Use a 64-bit Raspberry Pi system, then install it with the short command below. |
| Android or Fire tablet | `StormDesk_v*.apk` | Open the file and allow installation from your browser or Files app when asked. |

If a Mac says it cannot verify StormDesk, open **System Settings → Privacy & Security** and choose
**Open Anyway**.

### Linux commands

<details><summary>Optional local voice setup and spoken alerts</summary>

For the optional **natural male voice** (Kokoro Michael), install [uv](https://docs.astral.sh/uv/),
then run `python3 scripts/install-natural-voice.py` from this repository. Setup downloads about
350 MB once; speech then runs locally on the CPU without an account or cloud service. An installed
`pw-play`, `paplay`, or `aplay` provides audio playback. Restart StormDesk and use **Enable / Test voice**;
the setting shows **Natural male voice · local** when ready. The ordinary system voice remains available
on installations without the voice pack. If an installed voice pack fails, the app reports the error
instead of silently changing back to the robotic voice.

Spoken watches and warnings: open **Settings → Alerts & sound → Warnings & voice**, enable **Read warnings and watches aloud**,
then press **Enable / Test voice**. Keep the dashboard open. The status below the button explains
blocked playback or missing voices; the test does not send push notifications.

The Linux app falls back to the local `espeak-ng` engine when browser speech cannot start.
Debian and Arch packages install it as a dependency. AppImage users should install `espeak-ng`
with their package manager (for example, `sudo apt install espeak-ng` or `sudo pacman -S espeak-ng`).
Browser mode uses the browser's speech engine and may require a system voice and an initial tap.
On Linux, browser speech may also require `speech-dispatcher` and `espeak-ng`; restart the browser
after installing them. An embedded browser without speech support reports an error instead of
claiming an announcement played; use the Linux app's native fallback in that case.
Warnings and watches bypass quiet hours just as official alert notifications already do; routine
advisories stay silent. Closed-app and locked-phone announcements are not supported.

</details>

For Ubuntu, Debian, or Linux Mint:

```sh
sudo apt install ./StormDesk_*_amd64.deb
```

For a 64-bit Raspberry Pi:

```sh
sudo apt install ./StormDesk_*_arm64.deb
```

For the AppImage:

```sh
chmod +x StormDesk_*_amd64.AppImage
./StormDesk_*_amd64.AppImage
```

To build a local AppImage from source, run `bash scripts/build-appimage.sh` with Docker
running. It builds in Ubuntu 22.04, matching the release workflow and avoiding Arch's
newer GTK loader layout and incompatible bundled strip tool. The unsigned preview is
written to `src-tauri/target/appimage-ubuntu/release/bundle/appimage/`. Build caches stay
under `~/.cache/stormdesk-appimage`; no host packages are changed. Published, signed
updater artifacts still come from the GitHub release workflow.

If the AppImage opens a blank window, use browser mode:

```sh
./StormDesk_*_amd64.AppImage --browser
```

Linux releases also include a browser-mode archive for x86-64 and ARM64. Extract it and run
`stormdesk-browser.sh` to keep the station collector and archive local while showing the full
dashboard in your system browser. This build needs no GTK or WebKit installation.

### Chromebook

The easiest option is to run StormDesk on another computer in your home, then open the address
shown by StormDesk in the Chromebook browser. If Linux is enabled on your Chromebook, use the
browser-mode archive matching its CPU architecture. Chromebook and Samsung hub browsers open
StormDesk Lite by default; choose **Full dashboard** there if the device can handle it.

## Set it up

1. Open StormDesk and search for your town or postcode.
2. Choose the matching location to see current conditions and the forecast.
3. If you have a personal station, connect it under **Settings → My station**.

The top metrics stay in this order: **Rain, Lightning, Wind, WBGT, UV Index, Pressure, Humidity, Dew point**. Station readings appear where available; forecast estimates and unavailable measurements are labeled. The forecast list shows up to ten days, depending on what the provider supplies.

Tempest owners need a personal-use token from **tempestwx.com → Settings → Data Authorizations**.
StormDesk can find the stations connected to that token, so you do not need to hunt for sensor
numbers.

Other supported stations send readings directly from your home network. StormDesk shows the exact
address to enter in your station's app or console.

Don't own a weather station? Choosing a location is enough to use the forecast dashboard.

## Use it around your home

The desktop app shows an address such as `http://192.168.1.20:8088` in its window title. Open that
address on another device connected to the same Wi-Fi. Leave StormDesk running on the main
computer so the other screens can reach it.

New installations give unpaired household screens read-only access. Pair a screen with the local
owner when it needs to edit settings. Open `/public` on a guest device or wall tablet to view
weather without pairing. Older hosts may still have legacy LAN editing enabled. See
[access and sharing](docs/technical-reference.md#sharing-a-read-only-dashboard).

## What you get

- **Weather** — Balanced Desk opens first with larger gauges, up to ten aligned forecast days, hourly weather, and compact astronomy. Open details dialogs for more context, or toggle the full HookEcho radar on when needed.
- **Local context** — nearby official alerts, local signals, sunrise and sunset, moon details, and device health when the source provides it.
- **Radar** — live HookEcho radar with warnings and playback.
- **History** — keyboard-accessible charts and reading tables, records, comparisons, rainfall events, and your weather archive.
- **More weather details & analysis** — additional charts, the timeline, and advanced weather tools remain accessible from Weather.
- **Alerts** — built-in warnings plus your own rules for wind, rain, heat, cold, and more.
- **Backup** — one backup file for your settings and the selected station's history, notes, and extra sensors. Back up each saved station separately.

## Explore your station history

Open **History → Archive review, notes & reports** and load a period of one to seven days.

- Review suspicious readings, record a reason before excluding them, and use **Restore readings** to undo an exclusion. Original observations remain in the archive.
- Add maintenance notes, snowfall, or snow-depth measurements; inspect missing periods and recover supported Tempest or Ecowitt cloud history.
- Preview a CSV import with its source units and time zone before saving. Existing timestamps are retained.
- Explore rain events, an hourly temperature heatmap, and a seasonal rainfall calendar. Load a monthly or annual report, then use **Print / save PDF**.

**History → Additional sensors** shows supported indoor, soil, air-quality, and battery channels. Select a sensor to inspect its chart/table or save a threshold alert. The station server evaluates these alerts while the page is closed.

Use **Remember this station** in Settings after configuring each station. The header switch selects its separate archive and settings; collection follows the selected station. Removing a saved profile does not delete its archive.

Under **Settings → More tools → Weather sources, sensors & camera**, choose a forecast model and official warning source for the selected place. Optional Weather panels show pollen, local PurpleAir readings, a NOAA river gauge, a camera snapshot, and outdoor activity windows. Coverage and setup requirements are in [Additional weather sources](docs/provider-setup.md); detailed archive instructions are in the [technical reference](docs/technical-reference.md#archive-review-and-sensor-history).

## See the current app

| Dedicated Radar | Station History |
| --- | --- |
| ![StormDesk 4.13.1 with recorded HookEcho KFWS radar near Fort Worth](docs/stormdesk-4131-radar.jpg) | ![History cards and charts with sample archive readings](docs/stormdesk-4131-history.jpg) |

| Forecast & sky | Searchable Settings |
| --- | --- |
| ![StormDesk 4.13.1 Observatory with demo weather, Sky Theater forecasts and Weather Changes](docs/stormdesk-4131-weather.jpg) | ![Six Settings categories in StormDesk 4.13.1](docs/stormdesk-4131-settings.jpg) |

### Alerts and station activity

| Weather alert and active gauges | Full bulletin on Home |
| --- | --- |
| ![Sample warning and highlighted rain, wind and lightning gauges](docs/stormdesk-4131-alert-activity.jpg) | ![Weather alert drawer with the affected area, expiration and instructions](docs/stormdesk-4131-alert-drawer.jpg) |

### Make the layout your own

Open **Customize desk** beside **Gauge style**. Pick a coordinated look, move navigation to any edge, reorder tabs, header items and gauges, and place weather panels in the top row, main column, sidebar or bottom row. Under **Layout**, set a weather panel or gauge to **Expanded** or **Hidden**. Choose **Standard** to restore its original size and visibility. Each screen remembers its preferences, and **Restore default layout** resets the arrangement.

| Choose a layout | Arrange gauges and menus |
| --- | --- |
| ![StormDesk Customize desk layout controls](docs/stormdesk-4131-layout-picker.jpg) | ![StormDesk controls to arrange navigation, gauges and panels](docs/stormdesk-4131-layout-editor.jpg) |

[See the five coordinated desk looks](docs/stormdesk-4131-desk-styles.jpg) · [See the twenty-theme picker](docs/stormdesk-4131-themes-picker.jpg).

### Five gauge styles

Use **Gauge style** in the weather shelf. These static previews show all eight gauges; the app includes animations and respects reduced-motion preferences.

| Style | Preview |
| --- | --- |
| **Orbit Glass · default** | ![Orbit Glass gauge icons](docs/stormdesk-4131-gauge-orbit.jpg) |
| Liquid Chrome | ![Liquid Chrome gauge icons](docs/stormdesk-4131-gauge-liquid.jpg) |
| Neon Trace | ![Neon Trace gauge icons](docs/stormdesk-4131-gauge-neon.jpg) |
| Precision Dial | ![Precision Dial gauge icons](docs/stormdesk-4131-gauge-dial.jpg) |
| Pixel Pulse | ![Pixel Pulse gauge icons](docs/stormdesk-4131-gauge-pixel.jpg) |

Graphite Silver is the fresh-install palette. **Settings → Appearance → Theme** includes nine more dark palettes and classic light, high-contrast, and e-ink choices. Saved preferences are preserved.

Preview the app in [Midnight Violet](docs/stormdesk-4131-theme-violet.jpg), [Ocean Abyss](docs/stormdesk-4131-theme-abyss.jpg), [Burnished Copper](docs/stormdesk-4131-theme-copper.jpg), or [Light](docs/stormdesk-4131-theme-light.jpg). See the [Appearance settings](docs/stormdesk-4131-appearance.jpg) and [gauge-style picker](docs/stormdesk-4131-gauge-picker.jpg).

### On your phone

The layout reflows for phones and smaller windows. Weather, Radar, and History remain one tap away; details open separately so the main dashboard stays readable.

<img src="docs/stormdesk-4131-mobile.jpg" alt="StormDesk 4.13.1 Weather on a phone-sized screen with Orbit Glass gauges" width="300">

All interface captures show StormDesk 4.13.1 with demo weather, captured November 29, 2026. Weather and History use Fort Worth demo readings. The HookEcho radar capture is recorded separately from those demo readings. Screenshots and radar are recorded, not current weather. Forecast, sensor, and regional alert availability depend on the connected sources.

## Supported weather stations

- WeatherFlow Tempest
- Ecowitt and Wittboy
- Ambient Weather
- Davis WeatherLink Live
- AcuRite through `rtl_433`
- La Crosse Technology
- WeeWX
- Many stations that can send data in Weather Underground format
- Forecast-only mode when no station is available

Brand-by-brand instructions are in the
[technical guide](docs/technical-reference.md#other-weather-stations).

## Need help?

Open **Settings → More tools → Troubleshooting → Diagnostics** or the **Health Center**. StormDesk checks your station, forecast,
alerts, radar, saved history, and other connections. **Copy support report** creates a safe report
you can paste into a GitHub issue without including passwords, tokens, or your location.

Common fixes:

- **No readings:** reopen the welcome setup and make sure it receives one real reading.
- **Another screen cannot connect:** keep StormDesk running and allow it through the main computer's firewall on private networks.
- **Blank Linux window:** start StormDesk with `--browser`.
- **Old or missing forecast:** open the Health Center and choose **Retry now**.

If you are still stuck, [report a problem](https://github.com/d4vid87/stormdesk/issues/new) and
include the support report.

## For technical users

The [technical guide](docs/technical-reference.md) covers Docker, Home Assistant, MQTT, alert
services, read-only sharing, station upload formats, building from source, data sources, testing,
and troubleshooting.

- [Home Assistant guide](docs/homeassistant.md)
- [Synology setup with Portainer or Dockhand](docs/technical-reference.md#synology-with-portainer-or-dockhand)
- [WeeWX guide](docs/weewx.md)
- [Security policy](SECURITY.md)
- [Changes in each release](CHANGELOG.md)

## Privacy

StormDesk stores its settings and weather history on your own computer. It has no user accounts,
ads, or app tracking. Forecast and alert providers receive only the information needed to return
weather for your area.

Use unpaired viewers for guests and pair only trusted editors. Disable legacy LAN editing after
pairing older household screens. Weather and history remain visible to devices that can reach
the server; keep it on your trusted network or apply access controls at your reverse proxy.

## License

StormDesk is free and open source under the [MIT License](LICENSE).
