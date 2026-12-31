# StormDesk

**See what your station is measuring, compare the next ten days and pick an hour to head outside.** StormDesk is a free, open-source weather dashboard for desktops, phones and wall displays. Start with a place or connect a personal weather station. No StormDesk account is required.

[Open the dashboard](https://app.mystormdesk.com/) · [Download the current release](https://github.com/d4vid87/stormdesk/releases/latest) · [Watch the tour](https://mystormdesk.com/watch/) · [Setup and help](https://mystormdesk.com/help) · [Release notes](CHANGELOG.md)

[![StormDesk Planner showing eight readings, daily ranges and Tuesday’s hourly weather](docs/stormdesk-4140-weather.jpg)](https://app.mystormdesk.com/)

*Planner in StormDesk 4.14.2 · Illustrated with demo readings. The [captioned tour](https://mystormdesk.com/watch/) uses AI-generated narration.*

## Read the forecast

**Station view** brings the StormDesk Blood dashboard to the existing StormDesk host in 4.15.0. Start with a location or a station. Select a layout and a theme independently. Console includes wind and rainfall history shortcuts, Wall enlarges the main readings, and Model lab compares available forecasts. Every layout shows the status of official alerts. Radar opens [HookEcho Open Sky](https://app.hookecho.io/?dock=focus) on request.

New screens start in Console. Returning screens without a chosen station layout start in Classic. Existing customized desktops, kiosks, pinned wall displays and direct bookmarks retain their view. The appearance controls only affect the current screen. Choose **All tools** for the original dashboard and **Station view** to return.

**Planner** is the full dashboard's default Weather layout. Read rain, lightning, wind, wet-bulb globe temperature, UV, pressure, humidity and dew point across the top. The yellow bars put every daily low and high on the same temperature scale. Select a date to see its rain, wind and gusts. Choose **All hours** to fill in the hours between the three-hour steps.

| To answer this question | Open |
| --- | --- |
| Did tomorrow’s forecast change? | **Changes & normals** for recent shifts and seasonal context |
| Why does my forecast differ from another app? | **Compare models** for the original and adjusted ranges when available |
| When will it reach my area? | **Radar** for [HookEcho](https://hookecho.io/) playback and warnings |
| What actually happened at my station? | **History** for readings, charts, records and rainfall events |
| Can I keep the previous layout? | **Customize desk → Forecast layout → Classic**. Saved custom header and panel arrangements take precedence. |

### Daily forecasts that learn from your station

With **Automatic** selected, a connected home Tempest station supplies the current conditions, today's range and the hourly forecast. StormDesk compares past [Open-Meteo model runs](https://open-meteo.com/en/docs/single-runs-api) with your measured daily extremes. It learns separate corrections for highs and lows, for each model and each forecast distance.

For example, if a model usually predicts tomorrow's high 2°F too low at your station, StormDesk adds 2°F to that model's next-day high. It estimates the low independently. The median of the qualifying corrected forecasts becomes the daily range.

![Comparison of a station-adjusted range, Tempest and individual models with illustrative corrections](docs/stormdesk-4140-compare.jpg)

- **Start immediately.** Tempest appears while the first history download runs. At least three models must each have 25 matching days in a rolling 30-day window. Days without enough evidence keep the Tempest range.
- **Keep learning.** Each new cycle adds completed station readings and model forecasts. Calculations run locally on each screen. Clearing browser storage resets that screen’s learning cache.
- **Keep the hourly detail.** The daily adjustment leaves Tempest hours, rain chances and wind unchanged. Hourly extremes can therefore differ from the daily range. Accuracy varies with location, lead time and weather.
- **Choose a source.** Under **Settings → More tools → Weather sources, sensors & camera**, select **Tempest only (home)** to turn off learning. Other stations and forecast-only places can use Open-Meteo. See [the calculation and data requirements](docs/technical-reference.md#station-adjusted-blend).

## Set up a screen

1. Open [StormDesk](https://app.mystormdesk.com/) and choose your town or postcode. Forecasts and radar need an internet connection.
2. To use your own readings, go to **Settings → My station**. For Tempest, create a personal-use token under **tempestwx.com → Settings → Data Authorizations** and select your station. For local uploads, install a host and use the address StormDesk shows.
3. Adjust your units, gauge style and motion. Pause the animated readings from Weather. Use **Wall display** to pin the large view, or let it open after five minutes of inactivity. Move the pointer, tap or press a key to return from the idle view. The timer can be disabled under **Settings → Appearance**.

![Wall display with a large clock, conditions, daily and hourly forecasts](docs/stormdesk-4140-wall.jpg)

A desktop or server host can collect supported station data and keep a local archive. Leave the host running and open the address in its window title on your other screens. New hosts give unpaired screens read-only access. Pair trusted editors and use `/public` for a guest view. Keep the server on a trusted network. See [access and sharing](docs/technical-reference.md#sharing-a-read-only-dashboard).

### Automatic Tempest history

Desktop and server hosts sync history by default once you connect a Tempest station. An empty archive starts with the latest day, then works backward to station registration or your chosen retention limit. You can follow progress under **History → Almanac · all time**.

Leave the host running to check for readings about once a minute. After downtime, it catches up automatically. Phones and browsers can view the archive by opening the host’s dashboard. The standalone web app and Android app need a host for this feature.

## Install StormDesk

Use the [current release](https://github.com/d4vid87/stormdesk/releases/latest). Older packages are deprecated and retained for rollback. Back up each station before upgrading. The web app updates separately from an installed collector.

| Device | Choose from Assets |
| --- | --- |
| Windows 10 or 11 | `StormDesk_*_x64-setup.exe` or the MSI |
| Mac, Intel or Apple silicon | `StormDesk_*_universal.dmg`, then drag StormDesk to Applications |
| Debian, Ubuntu or Mint | `StormDesk_*_amd64.deb` |
| Raspberry Pi with a 64-bit OS | `StormDesk_*_arm64.deb` |
| Other x86-64 Linux desktops | `StormDesk_*_amd64.AppImage` |
| Linux without a desktop webview | The `browser_amd64.tar.gz` or `browser_arm64.tar.gz` archive, then run `stormdesk-browser.sh` |
| Android or Fire tablet | `StormDesk_v*.apk` |
| Chromebook or shared browser | [Full dashboard](https://app.mystormdesk.com/) or [StormDesk Lite](https://app.mystormdesk.com/lite/) |
| NAS, Docker or Home Assistant | [Host setup and integrations](docs/technical-reference.md) |

The desktop installers lack platform code-signing certificates. Download from this repository and check the supplied `SHA256SUMS.txt`. If macOS blocks a verified download, review it in **System Settings → Privacy & Security**. The desktop updater uses a separate signature.

<details>
<summary>Linux installation and troubleshooting</summary>

Run the command for your downloaded package in the download directory.

```sh
# Debian or Ubuntu on x86-64
sudo apt install ./StormDesk_*_amd64.deb

# Raspberry Pi OS on ARM64
sudo apt install ./StormDesk_*_arm64.deb

# Portable AppImage on x86-64
chmod +x StormDesk_*_amd64.AppImage
./StormDesk_*_amd64.AppImage
```

If the window opens blank, launch with `--browser`. To build locally with Docker, use `bash scripts/build-appimage.sh`. See [Linux rendering and performance measurements](docs/desktop-performance.md).

</details>

<details>
<summary>Spoken warnings and optional local voice</summary>

Open **Settings → Alerts & sound → Warnings & voice**, enable **Read warnings and watches aloud** and choose **Enable / Test voice**. Keep the dashboard open. Browser speech may require an initial tap. Linux desktop builds can use `espeak-ng`, which AppImage users may need to install separately.

For the optional Kokoro Michael voice, install [uv](https://docs.astral.sh/uv/) and run `python3 scripts/install-natural-voice.py` from this repository. The one-time download is about 350 MB. Speech runs on the CPU and needs `pw-play`, `paplay` or `aplay` for playback. Restart and test the voice after setup.

</details>

## Explore the dashboard

| Radar and warnings | History and records |
| --- | --- |
| ![HookEcho radar playback from a recorded example](docs/stormdesk-4140-radar.jpg) | ![Sample station history and charts](docs/stormdesk-4140-history.jpg) |
| **Customize desk** | **Appearance** |
| ![Changing the forecast layout](docs/stormdesk-4140-layout-picker.jpg) | ![Choosing a gauge style](docs/stormdesk-4140-gauge-picker.jpg) |

<img align="right" src="docs/stormdesk-4140-mobile.jpg" alt="Planner on a phone" width="185">

**Supported stations** include WeatherFlow Tempest, Ecowitt and Wittboy, Ambient Weather, Davis WeatherLink Live, AcuRite via `rtl_433`, La Crosse, WeeWX and compatible Weather Underground uploads. Check the [compatibility guide](https://mystormdesk.com/compatibility) for your console and host.

**History → Archive review, notes & reports** lets you inspect missing periods, add maintenance notes, exclude suspect readings reversibly, preview CSV imports and print reports. **Additional sensors** covers supported indoor, soil, air-quality and battery channels. [Read the archive guide](docs/technical-reference.md#archive-review-and-sensor-history).

**Settings → Remember this station** saves a profile with a separate archive. Collection follows the selected station. Removing a profile leaves its archive in place.

**Diagnostics** and **Health Center** help identify missed readings and stale forecasts. Try **Retry now**, then [report an issue](https://github.com/d4vid87/stormdesk/issues/new) with a reviewed support report if the problem persists.

<br clear="right">

## Privacy and further reading

Settings and weather history stay on your devices or local host. Weather services receive the location details needed for their requests. Model lookups use rounded coordinates. The station token goes to Tempest, and model providers receive no station observations. StormDesk has no ads or app tracking.

[Technical reference](docs/technical-reference.md) · [Additional weather sources](docs/provider-setup.md) · [Home Assistant](docs/homeassistant.md) · [WeeWX](docs/weewx.md) · [Synology](docs/technical-reference.md#synology-with-portainer-or-dockhand) · [Security](SECURITY.md) · [Updates](https://mystormdesk.com/updates/) · [RSS](https://mystormdesk.com/updates/feed.xml)

StormDesk is free and open source under the [MIT License](LICENSE).
