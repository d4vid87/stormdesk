# StormDesk release media

## Forecast planner · 4.14.1

The website and README use the same `stormdesk-4140-*` files in `docs/` and `marketing/images/`. The filenames stay consistent across the 4.14 series. The scripts open the shipped app in an isolated Chromium profile on loopback. They generate Fort Worth station readings, hourly weather, model forecasts and alerts. The app’s daily blend function runs on synthetic station and forecast pairs. The radar tab uses the labeled KFWS recording from September 26, 2026. These examples illustrate the interface and cannot establish forecast accuracy.

### Rebuild the current set

Use Node with Playwright, Chromium, Playwright’s video encoder and FFmpeg with libx264 and drawtext. Set `CHROME` if Chromium is outside `/usr/bin/chromium`. Run the following from the repository root. The first command generates the screenshots used by the social and tour covers.

```sh
export NODE_PATH=/path/to/playwright/node_modules
node scripts/capture-release-media.cjs
node scripts/capture-release-social.cjs
node scripts/capture-release-hero.cjs
node scripts/capture-release-promo.cjs
uv run --with kokoro-onnx==0.6.1 --python 3.12 python scripts/build-release-promo.py
```

The desktop views are 1440×1130 and the phone view is 390×844. The share card is 1200×630 and the tour cover is 1200×675. The GIF shows day selection and Wall display. The 30-second 1080p tour includes locally generated AI narration and a separate WebVTT caption track. Intermediates go in `shots/release-4140/`.

For narration, set `KOKORO_MODEL_DIR` to an existing Kokoro-82M directory containing `tokenizer.json`, `onnx/model.onnx` and `voices/af_heart.bin`. The default is `~/.cache/mimic/models/kokoro`. The build uses Liberation Sans under `/usr/share/fonts/liberation/`. Keep the watch page transcript synchronized with the narration and run the website checks before publishing.

```sh
for test in marketing/tests/*.mjs; do node "$test"; done
ffmpeg -v error -i docs/stormdesk-4140-promo.mp4 -f null -
```

### Interactive preview

Run `python3 scripts/serve-design-preview.py 8145` and open the loopback URL it prints. Add `?demo=alerts#desk` to inspect simulated warnings.

The helper serves a temporary copy of `site/` on loopback and resets its sample configuration on every page load. It does not edit the source app or use personal station settings or credentials. Planner is the default view. `?view=radar` opens the actual HookEcho iframe. Use `?theme=graphite` (or `violet`, `carbon`, `abyss`, `spruce`, `oxblood`, `copper`, `indigo`, `petrol`, `espresso`, `blue`, `light`, `oled`, `contrast`, or `eink`) to capture existing app themes. Combine options with `&`. `?view=radar&motion=off` uses the labelled September 26, 2026 recorded HookEcho still in the preview.

All station readings, forecast, historical readings, model estimates, and intercepted NWS/NOAA outlook responses are illustrative **DEMO DATA**. The ten-day forecast includes matching sun, cloud, rain, and thunderstorm conditions. Hourly timestamps are whole hours and temperatures follow a local day/night cycle. Model soil readings are estimates. Nearby observation reports and unprovided archive products may remain unavailable. HookEcho's live radar is separate from these fixtures and can show a different region. Identify that region and the capture date when publishing.

To reproduce a selected live HookEcho scene, save its full `https://app.hookecho.io/#scene=...` URL as a plain-text file outside the repository and restart the helper with:

```sh
STORMDESK_CAPTURE_RADAR_SCENE=/absolute/path/radar-scene-url.txt \
  python3 scripts/serve-design-preview.py 8145
```

Then open `http://127.0.0.1:8145/?view=radar`. The helper validates the HookEcho URL and uses it verbatim in the temporary app's radar iframe. No screenshot is substituted for live radar; the `motion=off` still behavior is unchanged. Omit the environment variable to use the app's normal radar location. Restart after changing the scene file or helper, and keep opaque scene URLs out of commits.

## Historical captures

The `stormdesk-4131-*` series covered Home alerts and gauge activity in 4.13.1. Earlier versions remain available for historical comparisons. The original `capture-marketing.cjs` script targets the legacy gallery.

Historical `docs/stormdesk-461-*.jpg` captures remain mirrored in `marketing/images/`. Desktop views are 1600×1000, phone 390×844, social 1200×630, and gauge close-ups 696×74. They document the shipped 4.6.1 interface.

The historical 4.10.0 Balanced Desk screenshot is `docs/stormdesk-4100-balanced.jpg`, mirrored in `marketing/images/`, at 1610×1132. It combines demo station readings with forecast and regional data for illustration, captured November 1, 2026. The weather is illustrative.

The first 4.11.0 Observatory preview, `docs/stormdesk-4110-observatory.jpg` (1662×1161), remains as an earlier capture. The previous website and README used the November 17, 2026 `stormdesk-4110-weather`, `radar`, `history`, `settings`, and theme captures: 1662×1164 desktop, 390×844 mobile, and 1631×138 eight-gauge strips. These are mirrored in `docs/` and `marketing/images/`. The Lite social image, `stormdesk-lite-desktop.png`, was also recaptured from the current Lite interface with demo data.

The full HookEcho viewer shows real MRMS reflectivity over Florida and the Gulf, captured November 17 around 4:52 PM CST. It is separate from the Fort Worth demo station, and published media is recorded, not current weather. The radar capture is a paused live field, not a fabricated timelapse. Capture through the browser tools, inspect every view, and keep personal station settings and credentials out of public images. A website-only media refresh does not imply a new installer release.

The matching `stormdesk-4110-promo.mp4` is a 30-second, 1920×1080 H.264/AAC video with faststart (about 3 MB). The hero GIF is a 12-second, 960×540 loop (about 4.7 MB); the social poster is 1200×630. The website provides an English WebVTT caption track, transcript, playback controls, and a still-image fallback for reduced motion. GitHub links to the same narrated tour.

The 4.11.0 narration was generated locally with the preexisting [Kokoro-82M v1.0 ONNX](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX) model (Apache-2.0), voice `af_heart`, using `kokoro-onnx` 0.6.1 (MIT). It is disclosed as AI-generated, with no cloned personal voice. The source speech was normalized to −16.07 LUFS / −1.50 dBTP. Video duration, full decode, faststart order, media dimensions, browser playback, and visible captions were verified; no human headphone audition was performed.
