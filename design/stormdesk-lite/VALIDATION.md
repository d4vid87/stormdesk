[Lite guide](SPECIFICATION.md) · [Contributing](../../CONTRIBUTING.md)

# Check Lite before a release

From the repository root, run the relevant checks with Node.js and Chromium. Set `CHROME` to your Chromium executable if necessary.

```sh
node scripts/check-browser-compat.mjs
node scripts/check-stormdesk-lite.mjs
node scripts/check-lite-readings.mjs
node scripts/check-lite-history.mjs
node scripts/check-lite-lifecycle.mjs
```

## Repeat the visible steps

| Action | Expected result |
| --- | --- |
| Open `/lite/` in a clean profile and choose a place | Today shows the place you selected and a forecast once the request finishes. |
| Change units and reopen the page | The reading converts and the browser remembers the choice. |
| Compare zero wind with an absent reading in a fixture | Calm or zero stays distinguishable from unavailable wind. |
| Switch places and inspect History | A chart from the previous place never appears as a reading for the new one. |
| Open Radar, try playback where available, then leave | The viewer stops when you leave the tab. A constrained screen can still use the still image. |
| Choose **Full dashboard** | The browser reaches the full interface even if the device normally starts in Lite. |

Record the browser, viewport, source and result. Label fixture runs separately from a physical device trial. A simulated appliance user agent can exercise routing, but gives no measurement of that device’s graphics performance.

[Rebuild the example screens](../../scripts/README.md) · [Report a failure](../../SUPPORT.md)
