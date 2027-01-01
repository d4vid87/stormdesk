# Keep a desktop or wall screen responsive

[Documentation](README.md) · [Quick start](quickstart.md) · [Get help](../SUPPORT.md)

First check whether the dashboard can get weather. Then check whether the device can draw it. A working forecast in a browser on the same host is a useful way to separate those two problems.

| What you see | Try first |
| --- | --- |
| Empty Linux window, station still reporting | [Use the browser or Safe renderer](#recover-a-blank-window) |
| High CPU use when the screen is unattended | [Compare motion settings](#motion-eco-mode-and-pacing) |
| Large clock appears after five minutes | [Choose how Wall display starts](#wall-display) |
| Silent voice test | [Check Linux speech](technical-reference.md#linux-speech) |
| Missing or old readings in both windows | [Check the host and station](hosting.md#check-the-installation) |

## Recover a blank window

1. Wait about 20 seconds on Linux. If the embedded window never signals that it is ready, the desktop app tries to open the dashboard in your default browser. You can also use **Open dashboard in browser** from the tray.
2. If needed, quit the app from the tray, then run `stormdesk --browser`. With an AppImage, use the executable path in place of `stormdesk`. This launches the collector and opens a browser on the actual local port.
3. To test the embedded window again, stop the browser-mode process first. Start one copy with `WD_RENDER=safe stormdesk` or `stormdesk --render safe`. For an AppImage in the current directory, use `WD_RENDER=safe ./StormDesk_*_amd64.AppImage` with only one matching file present.
4. Compare the launch line beginning with `stormdesk: render=` with a normal launch. If Safe works, keep that environment assignment in the desktop launcher and retest after restarting. The **Window rendering** control also offers Safe for the next launch. Check the startup line to verify which mode took effect.

If WebKit itself is unavailable, use the separate [Linux browser package](install.md) or a [headless server](hosting.md#run-without-a-desktop). Both can keep the local station archive.

### What each switch does

The Linux launcher checks `WD_RENDER`, then `--render`, then its saved configuration. The [renderer selection](../src-tauri/src/lib.rs) happens before the first window opens.

| Mode | Effect |
| --- | --- |
| `auto` | Disables the WebKit DMABUF renderer. For an AppImage on detected Intel or AMD graphics, it also turns off compositing. |
| `safe` | Disables both paths regardless of vendor. A busy CPU can be the cost of software rendering. |
| `gpu` | Leaves those WebKit overrides unset by StormDesk. Try it only where the graphics stack works reliably. |

`WD_PREFER_GPU=1` selects the GPU path in Auto. An explicit Safe choice takes precedence. A driver or packaging change can affect the result, so include the package type and renderer line when [reporting a display problem](../SUPPORT.md).

## Motion, eco mode and pacing

Use **All tools → Settings → Appearance** on the affected screen. Change one control at a time, return to Weather and compare the same forecast at the same window size.

- **Auto** selects Lite motion for an active Eco setting or a detected software renderer. Otherwise it uses Full.
- **Full** draws weather effects. On Linux WebKit and limited renderers, decorative art can rest after 12 seconds without interaction or when the window loses focus. Move the pointer or refocus the window to wake it. The clock, station feed and alerts have separate schedules.
- **Continuous**, where available, keeps Full artwork active while visible. It can raise steady CPU usage on an unattended screen.
- **Lite** keeps smaller transitions while reducing effects. **Off** removes motion. Under ordinary settings the operating system’s reduced-motion request or the e-ink palette selects Off.
- **Eco mode** changes how often work runs. Auto selects it when the browser reports four logical cores or fewer. It doubles many polling intervals and hides clock seconds. Overnight pacing can slow updates further. Storm mode can restore normal polling. Some jobs, including the clock and local packet checks, have their own cadence.

For a temporary comparison, load `/?motion=off#desk`, `/?motion=lite#desk` or `/?motion=full#desk`. Remove the query to return to saved preferences. These explicit test values override the usual reduced-motion selection. Browser compatibility mode can still force Off.

A still radar image on Weather is expected with Eco or reduced effects. Select it to open Radar. A constrained device may keep a snapshot there as well. Confirm its receipt time before comparing it with current station readings.

## Wall display

Two controls serve different purposes. **Station view → Layout → Wall** changes the station layout. **All tools → Weather → Wall display** opens the full dashboard’s distance view with a large clock, readings, daily ranges and hourly weather. The latter uses static artwork and updates the displayed clock each minute.

| Use case | Setting on this screen |
| --- | --- |
| Always show the distance view | Choose **Keep Wall display on this screen** in Appearance, or open `/?wall=1`. |
| Return to the regular view | Choose **Full dashboard**. |
| Use a temporary display when idle | Enable **Show Wall display after 5 minutes of inactivity**. A tap, key or pointer movement returns to the previous position. |
| Control startup on a desktop | Launch with `WD_WALL_DISPLAY=1` to pin or `WD_WALL_DISPLAY=0` to unpin. Subsequent launches keep the saved choice. |

The temporary switch is on by default for a visible Weather outlook. It skips other sections, open dialogs, radar, kiosk mode and automatic rotation. A window can still be visible while another window has focus. The idle switch leaves the saved layout and pin choice alone.

## Measurements

The following historical comparison is useful for interpreting CPU measurements. It predates Wall display. It compares **two complete rendering configurations** on one Linux machine and does not estimate the performance of a current release on your hardware.

| Full motion, same forecast | Original portable build | Local experimental build |
| --- | ---: | ---: |
| Idle CPU with the window focused | 103.7% | 4.3% |
| CPU during interaction | 104.6% | 116.0% |
| Animation callbacks per second while active | 15.1 | 40.9 |
| CPU time per active callback | 69.5 ms | 28.4 ms |

The idle change saved almost a logical core. Active CPU increased while callback frequency rose by a factor of 2.7. A callback is an opportunity for the browser to draw. It tells us little on its own about displayed frame rate, latency, GPU power or battery life.

**How the comparison was made**

- One RTX 4080 drove a 3840 × 2160 Wayland display at 1.5× scale, giving the dashboard 2560 × 1440 logical pixels. CPU combined the GTK host and WebKit web process, with 100% equal to one logical core.
- The 4.13.3 AppImage used WebKitGTK 2.50.4 with DMABUF disabled. The dashboard files matched commit `46ccbc4`. The local variant used WebKitGTK 2.54.3 from the system, GPU rendering and a shared canvas for rain.
- The [preview server](../scripts/serve-design-preview.py) supplied identical simulated weather for ten days. The test counted animation callbacks during two five-second active samples, an idle transition, three idle samples and one sample after pointer input. The counter kept running throughout.
- A separate installed-session check that also counted the network process recorded 3.1%, 2.9% and 3.3% in ten-second idle intervals. Its sampling window differed from the controlled run.

Archive timing is a separate measurement. With 2,628,000 synthetic minute readings, a coverage query using independent SQLite aggregates took a median of 0.77 ms over seven runs, down from 122.19 ms. In another trial the first five-year daily summary took about three seconds and the cached result took 0.06 ms. Neither timing measures the time to paint a chart.

## Local packaging and recovery

For a machine-specific WebKit comparison on x86-64 Linux, start with the normal native build dependencies, Docker and `squashfs-tools`. Run from the repository root with a single portable AppImage in the build output.

```sh
bash scripts/build-appimage.sh
bash scripts/build-local-webkit.sh
```

The [second script](../scripts/build-local-webkit.sh) produces `src-tauri/target/appimage-ubuntu/release/bundle/appimage/StormDesk-local.AppImage`. On Wayland it tries system WebKitGTK when the executable can resolve its libraries. Otherwise it uses the bundled runtime. Launch with `WD_BUNDLED_WEBKIT=1` for a controlled fallback comparison.

Keep this variant local and unsigned. An upstream update can replace it. For a reproducible report, record the release, graphics vendor, renderer mode, scaling, visible layout and whether the screen had focus during each sample.
