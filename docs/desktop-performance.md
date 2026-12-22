# StormDesk desktop performance review

The largest steady cost on the tested Linux desktop was painting a mostly unchanged forecast. Its 4.13.3 AppImage used WebKitGTK 2.50.4. A full-screen weather window stayed visible on a second monitor even when another window had focus. Animated SVG images, CSS effects and the rain canvas continued running. The 4.13.5 main branch at `46ccbc4` had the same dashboard files as 4.13.3.

## Measurements

These figures describe one NVIDIA RTX 4080 running Wayland at 3840 × 2160 with 1.5× scaling. The dashboard had 2560 × 1440 logical pixels. CPU figures use 100% for one logical core. They include the GTK host and its WebKit web process.

| Controlled replay with Full motion | Before | Local build |
| --- | ---: | ---: |
| CPU while idle, window still focused | 103.7% | 4.3% |
| CPU with animation active | 104.6% | 116.0% |
| Animation frame callbacks per second while active | 15.1 | 40.9 |
| CPU time per active frame callback | 69.5 ms | 28.4 ms |

The idle workload consumed about 96% less CPU. During interaction the renderer delivered roughly 2.7 times as many callbacks, using about 11% more CPU in total. Callback counts measure the browser's opportunity to draw. They do not measure displayed frames, input latency, network responsiveness, GPU power or battery life.

The comparison used a separate Wayland session and the same synthetic ten-day forecast, including showers and a thunderstorm, from `scripts/serve-design-preview.py`. The original used the bundled WebKitGTK with DMABUF disabled. The local variant used host WebKitGTK 2.54.3 with GPU rendering and the shared rain canvas. A GTK web view loaded each version with Full motion and a requestAnimationFrame counter. After startup, two five-second samples ran with motion active, followed by a transition interval, three idle samples, and one active sample after pointer input. CPU came from process CPU time divided by elapsed time. The counter itself ran during idle. This measures the combined changes to rendering and application code.

On the installed dashboard, three subsequent ten-second idle samples measured 3.1%, 2.9% and 3.3% of a core, including the network process. The original app had averaged approximately one core over the first 23 minutes of its session. Those live observations cover different intervals. Use the controlled comparison above for before-and-after estimates.

## Changes

- On Linux WebKit, Full motion pauses decorative weather artwork after 12 seconds without input or on loss of window focus. Pointer movement, a click, scrolling, typing or renewed focus restarts the artwork. The clock, weather updates, gauge activity, alerts and radar scheduling remain independent. **Settings → Appearance → Motion → Continuous** keeps visible artwork moving for wall displays. Hidden pages and reduced-motion preferences still take priority.
- Desktop WebKit shares the forecast rain canvas even when GPU rendering is available. The current conditions image switches to its static counterpart when the desk is resting.
- Numeric transitions skip text writes when the value displayed to the user has not changed. The raw observation still advances. Local wind widgets paint the newest sample when opened. Gauges still receive every rapid wind event. Device status changes no longer rebuild unrelated astronomy content.
- The coverage endpoint uses independent SQLite aggregates in one statement. On 2,628,000 synthetic minute observations, a seven-run median dropped from 122.19 ms to 0.77 ms. This result applies only to the coverage query. Another test of the five-year daily summary cache measured about 3 seconds cold and 0.06 ms cached.
- The archive browser test now uses a completed calendar year. The old UTC fixture could send a date in the future to a browser in a US time zone.

## Local packaging and recovery

The standard portable AppImage build remains available. The extra local package is intended for a machine where the host graphics stack has been verified. With the normal Linux build prerequisites, Docker and squashfs-tools installed, run these from the project root.

```sh
scripts/build-appimage.sh
scripts/build-local-webkit.sh
```

The local variant is written to `src-tauri/target/appimage-ubuntu/release/bundle/appimage/StormDesk-local.AppImage`. It uses system libraries on Wayland when the executable's dependencies resolve. Otherwise it starts the portable runtime. The launcher sets `WD_PREFER_GPU=1` for the system path. Explicit Safe mode still takes precedence. To test the portable fallback after quitting, launch the local AppImage with `WD_BUNDLED_WEBKIT=1`. A subsequent upstream update may replace this local build.

## Wall display

Pin the distance-readable view with **Settings → Appearance → Keep Wall display on this screen**. The working display takes its readings from the existing forecast, station updates and gauge calculations. It uses static artwork, updates the visible clock once per minute and keeps the existing alert banner. Choose **Full dashboard** to restore the normal layout.

**Forecast & sky** switches to Wall display after five minutes without input by default. This uses a single timeout and a timestamp updated on input. It runs on visible dashboards even when another window has focus. It skips dialogs, radar, other sections, kiosk mode and rotation. Input wakes the dashboard and restores the scroll position. This temporary view never changes the saved layout. Turn off **Show Wall display after 5 minutes of inactivity** under **Settings → Appearance** to opt out on this screen.

Use the **Wall display** button on Weather to pin the view. Launch with `WD_WALL_DISPLAY=1` or open `?wall=1` to pin it explicitly. Launch the desktop with `WD_WALL_DISPLAY=0` to unpin it without changing the idle preference. Ordinary launches keep the saved choice. The measurements above were taken on the standard dashboard before adding Wall display.
