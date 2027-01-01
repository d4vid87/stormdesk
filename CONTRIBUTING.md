# Contribute to StormDesk

[Documentation](docs/README.md) · [Quick start](docs/quickstart.md) · [Downloads](docs/install.md) · [Get help](SUPPORT.md)

Start with a result someone can check. For a display fix, give the screen size and control that failed. For a guide, name the step where you got stuck. [Search existing issues](https://github.com/d4vid87/stormdesk/issues) or [send a report](SUPPORT.md#send-a-useful-report) if you have an example but no patch yet.

## Find the right files

| Change | Start here | Verify with |
| --- | --- | --- |
| GitHub home or setup instructions | [README](README.md) and [guides](docs/README.md) | Follow the steps in GitHub’s Markdown preview and run the guide checks below. |
| Station layouts and themes | [Station view](site/station/index.js) | Try the affected layout with demo weather at phone and desktop widths. |
| Startup, navigation or Lite | [Startup](site/js/boot.js), [Station](site/js/station-screen.js) and [Lite](site/lite/index.html) | Reload with a saved layout, try an old bookmark and check Lite separately. |
| Station collection, storage or HTTP routes | [Rust host](src-tauri/src/lib.rs) | Exercise the host with disposable data and run the Rust tests. |
| Public website | [Marketing site](marketing/index.html) | Follow the [marketing preview and checks](docs/web-deployment.md#marketing-site). |

## Work on a branch

[Fork the repository](https://github.com/d4vid87/stormdesk/fork). Replace `YOUR-USERNAME` with your GitHub name and choose a branch name that describes your change.

```sh
git clone https://github.com/YOUR-USERNAME/stormdesk.git
cd stormdesk
git switch -c fix-wind-graph
```

## Preview the site

**To test the first visit**, serve the dashboard from the repository root with Python 3. The browser loads plain JavaScript modules directly.

```sh
python3 -m http.server 8088 --bind 127.0.0.1 --directory site
```

Open [the dashboard](http://127.0.0.1:8088/) in a fresh browser profile. Check that **Connect your Tempest** appears. Choose **Use a location**, select a town and check the place after a reload. Open [Lite](http://127.0.0.1:8088/lite/) and try **Today** and **Forecast**. If a host already uses port 8088, use a free port in the command and both addresses. Stop the server with Ctrl+C.

**To reproduce a display problem without a real station**, start the [demo server](scripts/serve-design-preview.py) in a separate terminal.

```sh
python3 scripts/serve-design-preview.py 8145
```

Open [sample alerts](http://127.0.0.1:8145/?demo=alerts#station). Choose **Layout → Classic**, reload and try [an old bookmark](http://127.0.0.1:8145/?demo=alerts#desk). Verify that it lands on `#station` with Classic selected and that **Radar** opens HookEcho. The server uses a temporary copy. Restart it after editing source files. For station uploads, shared settings or archive changes, use a [local host](docs/hosting.md) with a separate data directory.

## Check your changes

Run the checks that match your patch from the repository root. CI uses Node.js 22. Each command should exit with status zero.

**Guides and community links** · Check installer names and commands, then local links, anchors and issue templates.

```sh
node scripts/check-community-guides.mjs
node scripts/check-field-guide.mjs
```

**Station and Lite** · The browser checks need Chromium on the path as `chromium` or a path set in `CHROME`. The full run checks five screen sizes at three motion settings and saves captures in `shots/`.

```sh
node scripts/check-startup.mjs
node scripts/check-stormdesk-lite.mjs
CHROME=chromium bash .github/ci/selftest.sh
```

**Host** · Use stable Rust. The [CI workflow](.github/workflows/ci.yml) lists the Linux build dependencies and additional checks for archives and uploads.

```sh
cargo test --locked --manifest-path src-tauri/Cargo.toml
cargo test --locked --manifest-path src-tauri/Cargo.toml -p tiny_http
cargo check --locked --manifest-path src-tauri/Cargo.toml --no-default-features
```

## Open a pull request

Review `git diff`, stage the intended files with `git add` and check `git diff --cached` for unrelated changes. Commit your patch and push the branch to your fork.

```sh
git push -u origin fix-wind-graph
```

Open a pull request against `d4vid87/stormdesk` on `main`. Describe the user-visible result, give a short way to reproduce it and list the checks you ran. For a bug, show how the same steps behave before and after the fix. For a visual change, include [screenshots with demo data](scripts/README.md).

Keep credentials, personal station details and exported configurations out of commits and screenshots. For suspected vulnerabilities, follow the [security policy](SECURITY.md#report-a-concern).
