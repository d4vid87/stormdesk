# Get help with StormDesk

[Documentation](docs/README.md) · [Quick start](docs/quickstart.md) · [Downloads](docs/install.md) · [Search issues](https://github.com/d4vid87/stormdesk/issues)

## Narrow it down

Check the **place**, **source** and **last update** on the affected screen. A forecast can keep updating while a station is offline. If you use a home host, open its address on the host itself and compare it with the affected device.

| What you see | Where to start |
| --- | --- |
| An old bookmark opens Station view | [Find forecasts, charts, radar and settings](docs/screens.md#find-your-way-around) |
| A blank window or a tablet that cannot connect | [Check the screen and host](#the-dashboard-will-not-open) |
| An old forecast or a station that stopped reporting | [Compare the update times](#the-weather-looks-old) |
| A gap in the rain graph or an empty archive | [Find the missing readings](#history-is-missing) |
| Settings are missing on another device | [Check viewer and editor access](docs/technical-reference.md#sharing-a-read-only-dashboard) |
| You expected a radar tab or the map stays still | [Open HookEcho or check the Lite snapshot](docs/technical-reference.md#read-radar-and-warnings-together) |
| A scheduled briefing stays silent | [Check quiet hours and test speech](docs/technical-reference.md#quiet-hours-and-speech) |

**Possible security issue?** [Request a private channel](SECURITY.md#report-a-concern). Keep technical details out of public issues.

## The dashboard will not open

- **Station view unavailable.** Check the connection and use **Retry**. If the same message returns, compare with a second browser on the same host. Keep the original browser’s saved settings intact while testing.
- **Only the tablet fails.** Leave StormDesk running on the host. Type the current address and port from its window title into the tablet browser on the same trusted network. If it loads, replace the old bookmark. A guest screen can use the host’s `/public` page without pairing.
- **The host also fails.** Check the [host startup and local connection](docs/hosting.md#check-the-installation). For a blank Linux window, try **Open dashboard in browser** from the tray. If the browser works, follow [Linux window recovery](docs/desktop-performance.md#recover-a-blank-window).
- **An older browser stalls.** Try [Lite](https://app.mystormdesk.com/lite/) for a standalone screen. To keep using a home archive, append `/lite/` to that host’s address.

## The weather looks old

1. Compare the observation time with the station console or provider app. If both have stopped, check the station’s power and connection. If the console is ahead, [check its route into StormDesk](docs/provider-setup.md#check-the-first-reading).
2. On an owner or editor screen, open **Settings → More tools → Troubleshooting → Diagnostics**. Check which sources responded. Then open **Settings → My station → Device health & diagnostics** to see **Health Center**.
3. Select **Retry now**. Allow one reporting interval and check the timestamp again. If observations advance but the forecast stays old, check the selected place, internet connection and [forecast provider](docs/technical-reference.md#optional-weather-sources-and-panels).

## History is missing

A place alone supplies a forecast. Station history needs a connected source. Confirm the host and active station profile. In **Settings → Everyday → Weather location**, select the home icon to leave a saved forecast place. A standalone browser can show the same town as your home host while using a different history.

Choose **Layout → Trends**, then **Temp**, **Rain** or **Wind**. Compare **24h** with **7d**. **Partial** means some intervals have no measurements. The chart groups readings into averages or totals. For individual timestamps use **Settings → More tools → Data & backups → History CSV** on a host as the owner or a paired editor.

A new Tempest host collects recent days first and works backward. For a gap, [check source delivery](docs/provider-setup.md#check-the-first-reading) and [inspect archive health](docs/technical-reference.md#follow-a-gap-from-collection-to-recovery). Station view has no manual gap repair or CSV import. [Back up the station](docs/hosting.md#back-up-each-station) before a restore.

## Send a useful report

[Report a bug](https://github.com/d4vid87/stormdesk/issues/new?template=bug_report.yml) · [Suggest a feature](https://github.com/d4vid87/stormdesk/issues/new?template=feature_request.yml) · [Flag a documentation problem](https://github.com/d4vid87/stormdesk/issues/new?template=documentation.yml)

Include the version if known, your device and browser, the screen you opened, the steps you took and one comparison that worked. For example, a report about the wind graph might read like this.

> On my Android tablet in Chrome, I opened Station view → Console, selected Wind and switched to 7d. Tapping another point left the original time selected. The time followed my finger in 24h. Reloading made no difference.

Issues are public. A written description is enough. Leave out tokens, passwords, webhook URLs, station IDs, private addresses and exact locations. Crop screenshots and keep raw logs, support reports, settings files and backups private.

[More troubleshooting](docs/technical-reference.md#troubleshooting) · [All support options](https://github.com/d4vid87/stormdesk/issues/new/choose)
