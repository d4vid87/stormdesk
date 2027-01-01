# Get help with StormDesk

[Field guide](docs/README.md) · [Troubleshooting reference](docs/technical-reference.md#troubleshooting) · [Issue chooser](https://github.com/d4vid87/stormdesk/issues/new/choose)

## Narrow it down

**Another screen can’t reach the dashboard.** Open StormDesk on the host itself. If that works, compare the address in its window title with the one on the second screen. Both devices need a route to the same host. Try the current address directly before replacing a bookmark. See [host checks](docs/hosting.md#check-the-installation) or [Linux display fixes](docs/desktop-performance.md).

**The forecast is old.** Confirm the selected place and the internet connection. Open **Settings → More tools → Troubleshooting → Diagnostics**. For the forecast status, open **Settings → My station → Device health & diagnostics → Health Center**. Compare the forecast update time with the observation time on the dashboard. If the station is current, check the forecast source before changing the station setup.

**The station stopped updating.** Compare the time of the last report with the console or provider app. If both stopped together, check the station and its network. If only StormDesk is behind, open **Settings → My station → Device health & diagnostics**. In **Health Center**, try **Retry now** and watch for a fresh timestamp. [Check your station’s connection](docs/provider-setup.md#check-the-first-reading).

**History has gaps.** Check which host and profile you opened. A standalone tab and a host can show the same town with different histories. [Check archive coverage](docs/technical-reference.md#archive-review-and-sensor-history) before attempting an import or restore.

## Send a useful report

[Report a bug](https://github.com/d4vid87/stormdesk/issues/new?template=bug_report.yml) with the version, device, steps and what happened after a retry. For example, “On Android, tapping a point on the seven-day wind graph leaves the previous time selected. The 24-hour graph follows my finger.”

Issues are public. Review any diagnostics or screenshots and remove tokens, passwords, station IDs, precise locations and private addresses before posting. A brief description is enough. Keep configuration files, backup archives and unedited support reports off the issue.

For a possible vulnerability, [request a private reporting channel](SECURITY.md#report-a-concern). For a new idea, [describe the task you want to accomplish](https://github.com/d4vid87/stormdesk/issues/new?template=feature_request.yml).
