[Field guide](../docs/README.md) · [Contributing](../CONTRIBUTING.md)

# Capture StormDesk for GitHub

Use [capture-field-guide.cjs](capture-field-guide.cjs) to regenerate the eight dashboard images in [docs/images](../docs/images). The script opens the application from this checkout in a temporary Chromium session. It supplies synthetic weather through the project’s fixture harness. It never needs a real station profile.

## Reproduce the screenshots

Run from the project root with Node.js, Chromium and Playwright. This example installs the browser driver outside the source tree. Use an existing installation instead if Node can already resolve `playwright`.

```sh
tools="$(mktemp -d)"
npm install --prefix "$tools" --no-save playwright@1.62.1
export NODE_PATH="$tools/node_modules"
export CHROME="$(command -v chromium)"
node scripts/capture-field-guide.cjs
git status --short docs/images
```

The command replaces the WebP files. Run it in a clean worktree. The cover, `stormdesk.jpg`, is a separate original illustration for the README and the repository social card. It is not a view of the app.

| File | Inspect before committing |
| --- | --- |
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

Open the loopback address it prints. Add `?demo=alerts#desk` to try warnings or `?view=radar&motion=off` for the [recorded radar fixture](fixtures/README.md). The preview helper is separate from the screenshot script. Stop it with Ctrl+C.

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
