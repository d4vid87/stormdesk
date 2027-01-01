# Maintain the StormDesk GitHub page

[Documentation](../docs/README.md) · [Contributing](../CONTRIBUTING.md)

## Update the download buttons

After a release is public, list its assets with `gh release view --json tagName,assets --jq '.tagName, .assets[].name'`. Match the nine packages and `SHA256SUMS.txt` to [the install guide](../docs/install.md). Update the tag, file links and example commands there and in the [project README](../README.md) together. The version is part of each filename.

Run `node scripts/check-community-guides.mjs` and `node scripts/check-field-guide.mjs` from the project root. The checks work offline. Before merging, open the four buttons on the rendered branch and confirm that GitHub serves the expected release files.

The [buttons](../docs/downloads) use platform glyphs from [Phosphor Icons](https://github.com/phosphor-icons/core) under the [MIT license](../docs/downloads/Phosphor-LICENSE.txt). Keep the text alternatives in the README in sync with the artwork.

## Reproduce the screenshots

[capture-station-samples.cjs](capture-station-samples.cjs) loads the interactive sample from this checkout and exports the five layout and theme combinations below. [capture-field-guide.cjs](capture-field-guide.cjs) captures eight more views from the dashboard using the project’s test fixtures. Both use synthetic weather and a temporary browser session.

Run from the project root with Node.js, Chromium and Playwright. This example installs the browser driver outside the source tree. Use an existing installation instead if Node can already resolve `playwright`.

```sh
tools="$(mktemp -d)"
npm install --prefix "$tools" --no-save playwright@1.62.1
export NODE_PATH="$tools/node_modules"
export CHROME="$(command -v chromium)"
node scripts/capture-station-samples.cjs
node scripts/capture-field-guide.cjs
git status --short docs/images
```

The commands replace the WebP files. Run them in a clean worktree. Both leave the README header (`stormdesk.jpg`) untouched. GitHub stores the repository’s social preview separately.

| File | Inspect before committing |
| --- | --- |
| `console-phosphor.webp` | Greenville shows 78°F and the full compass fits next to the clock. |
| `wind-sonar.webp`, `comfort-bauhaus.webp`, `rain-blueprint.webp` | Check the three images together on a narrow screen. Their readings should agree with Console. |
| `models-copper.webp` | The hourly strip and the four forecast rows match the Model lab sample. |
| `console.webp` | The clock, compass and full hourly strip fit. |
| `wall.webp` | The Broadcast theme shows the three large readings and the hourly strip. |
| `models.webp` | Model lab lists the comparison sources. Missing rain probabilities display dashes. |
| `phone.webp` | Pocket fits a narrow screen without clipping the controls. |
| `planner.webp` | Thursday is selected. Check the numbers against the [forecast example](../docs/forecast.md). |
| `history.webp` | All four charts have readings and visible axis labels. |
| `settings.webp` | All six category cards fit and no personal settings are visible. |
| `lite.webp` | The Today screen shows demo weather and all five tabs. |

Check the rendered Markdown at phone and desktop widths. Keep important numbers and instructions in text and give each image an informative alternative. Font rendering and animation timing can change individual pixels between runs.

## Explore a fixture manually

```sh
python3 scripts/serve-design-preview.py 8145
```

Open the loopback address it prints. Add `?demo=alerts#desk` to try warnings or `?motion=off#lab` for the [recorded radar fixture](fixtures/README.md). The preview helper is separate from the screenshot script. Stop it with Ctrl+C.

## Rebuild a historical release campaign

The release scripts target the website’s versioned campaign, separate from the GitHub guide. Use a disposable checkout. They also write into `docs/` and can regenerate older filenames. Always run the media step before the social step, which reads its output.

```sh
node scripts/capture-release-media.cjs
node scripts/capture-release-social.cjs
node scripts/capture-release-hero.cjs
node scripts/capture-release-promo.cjs
uv run --with kokoro-onnx==0.6.1 --python 3.12 python scripts/build-release-promo.py
```

For the narrated video, provide Playwright’s video encoder, FFmpeg with libx264 and drawtext, Liberation Sans and the Kokoro model directory in `KOKORO_MODEL_DIR`. The directory needs `tokenizer.json`, `onnx/model.onnx` and `voices/af_heart.bin`. Check the captions, narration disclosure, transcript and video together. See [web deployment](../docs/web-deployment.md) for the separate site checks.
