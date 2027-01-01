# Deploy the right StormDesk build

[Documentation](README.md) · [Quick start](quickstart.md) · [Get help](../SUPPORT.md)

Choose the target before preparing a release. The browser app, public website and installed host have separate delivery paths. A changed GitHub guide alone requires no Pages deployment.

| Intended result | Source | Delivery |
| --- | --- | --- |
| The [browser dashboard](https://app.mystormdesk.com/) or Lite changes | [site/](../site/) | Cloudflare Pages project `stormdesk` |
| The [public website](https://mystormdesk.com/) changes | [marketing/](../marketing/) | Pages project `mystormdesk`, connected to GitHub `main` |
| An installed app or collector changes | [src-tauri/](../src-tauri/) and the embedded `site/` | [Release workflow](../.github/workflows/release.yml) |
| Existing Docker users can pull the new version as `latest` | Published versioned container | [Container promotion](../.github/workflows/promote-container.yml) |

## Preview the dashboard

From the repository root, run the targeted startup checks, then serve the directory on loopback.

```sh
node scripts/check-startup.mjs
node scripts/check-shell-cache.mjs
node scripts/check-station-display.mjs
python3 -m http.server 8090 --bind 127.0.0.1 --directory site
```

Visit [the local page](http://127.0.0.1:8090/) and [Lite](http://127.0.0.1:8090/lite/). Test both a new browser profile and a returning one. The static preview has no station receiver or shared database. For those paths, use a separate [test host](hosting.md#run-without-a-desktop) with disposable data.

Before a release, run the [repository checks](../.github/workflows/ci.yml). The browser harness runs three motion settings at five viewport sizes, saves screenshots in `shots/` and checks that startup and the fixture assertions finish.

```sh
CHROME=chromium bash .github/ci/selftest.sh
```

## Publish the dashboard

Use a clean checkout of the reviewed commit after it reaches `main` and passes CI. Record the currently working production deployment and its commit in case a rollback is needed. Verify the account and project before starting Wrangler.

```sh
git fetch origin main
git status --short
git rev-parse HEAD origin/main
```

Stop if the working tree has changes or the two full commit IDs differ. Check for untracked or ignored local files in `site/` too. Deploying a directory can include files that Git does not track. A non-production branch name is for a preview. The following command targets production.

```sh
npx wrangler pages deploy site \
  --project-name stormdesk \
  --branch main \
  --commit-hash "$(git rev-parse HEAD)"
```

### Verify the result

1. Match the Pages deployment to the reviewed commit. Open the production domain in a clean profile. Choose a place and confirm the name, forecast and source.
2. Select a different Station layout and theme, then reload. Open `/#desk`, `/#data` and `/#lab` directly. Each should lead to `/#station` with the same layout and theme. Verify **Settings** still opens.
3. Choose **Radar** in the Station header and verify HookEcho opens. Return to Station view and confirm the layout stayed put. Check `/lite/` separately on a small viewport, including its radar snapshot and history range controls.
4. Revisit from a browser with the preceding version cached. Check first load, reload and a return from offline mode. Already loaded assets may come from the [shell cache](../site/sw.js) during a failure. Weather, configuration and history requests must still use their own data paths.
5. If startup or an important route regresses, restore the recorded working deployment for **stormdesk**. Repeat the checks in both profiles. Keep local station data intact while diagnosing the failure.

A Pages rollout changes the hosted interface. The desktop, APK, browser-server package and Docker image each contain their own copy of the dashboard and require an updated build.

## Marketing site

Preview the website separately. Run these commands from the repository root.

```sh
for check in marketing/tests/*.mjs; do
  node "$check" || exit 1
done
npx wrangler pages dev marketing
```

Check the home page, download links, help, guide navigation, redirects and changed page at the address Wrangler prints. For a guide or tour, keep [promotion records](../marketing/promotion.json), the [updates feed](../marketing/updates/feed.xml) and [canonical sitemap](../marketing/sitemap.xml) aligned. A video’s thumbnail and content URLs should also match the watch page and [video sitemap](../marketing/video-sitemap.xml). Verify captions and the transcript. The update card reads the accepted HookEcho promotion state and has a tour fallback.

After a merge, check the **mystormdesk** Pages deployment. The [Index changed marketing pages](../.github/workflows/marketing-indexnow.yml) workflow follows deployment. It compares canonical pages against the last successful checkpoint, falling back to the prior commit. The [submission script](../scripts/indexnow-marketing.py) waits for the matching production HTML and verification file, then submits changed URLs to IndexNow.

If indexing fails, check the actual deployment, canonical URLs and verification file first. An empty list of changed canonical pages can be correct for an assets-only change. A failed submission and a failed deployment are separate events. If the site itself needs rollback, restore the known good **mystormdesk** deployment and reconcile the source on `main`.

## Native builds and containers

For local development, build the server with the GUI feature disabled. The desktop build also requires the Tauri CLI and the platform’s native build dependencies.

```sh
cargo build --locked --release --no-default-features \
  --manifest-path src-tauri/Cargo.toml --bin stormdesk
(cd src-tauri && cargo tauri build)
```

### Prepare a version

- Match the version in the Cargo manifest and lockfile, Tauri configuration, packaging files and the first release section of [CHANGELOG.md](../CHANGELOG.md). Keep the `## [x.y.z]` heading format. The release workflow extracts that section for the draft and updater notes.
- Check the [Arch recipe](../PKGBUILD) and [Flatpak manifest](../flatpak/io.github.davidmay87.stormdesk.yml). After a lockfile change, use `flatpak-cargo-generator.py src-tauri/Cargo.lock -o flatpak/cargo-sources.json` from flatpak-builder-tools and review the generated list.
- Run `node scripts/check-release-version.mjs` and `python3 scripts/check-flatpak-sources.py`. Confirm that the complete CI run covers the intended source commit.
- Confirm the release environment holds the existing updater signing key and password, plus the Android keystore and password. Preserve the key corresponding to the updater public key in [tauri.conf.json](../src-tauri/tauri.conf.json). Keep signing material out of the checkout and logs.

### Check the draft and promote

A release tag of the form `vX.Y.Z` starts the release workflow. Inspect the draft while the platform jobs and checksums finish. Compare the draft tag, release notes, desktop packages, Android APK, both Linux browser archives, updater metadata and `SHA256SUMS.txt`. Confirm the AppImage audio check passed. The updater signature and a platform certificate serve different purposes.

The image jobs publish architecture-specific tags and combine them under the version tag. Confirm that the manifest includes both amd64 and arm64. After the matching GitHub release is published as a stable release, run **Promote published container** with that exact tag as the `version` input. The workflow checks the release and points `latest` at the existing image.

```sh
docker buildx imagetools inspect ghcr.io/d4vid87/stormdesk:latest
```

Compare the advertised platforms and image digests with the intended version. If promotion must be reversed, run the same workflow with the previous published stable tag. Existing containers keep their current image until an operator pulls and recreates them. Check [station backups](hosting.md#back-up-each-station) and compatibility before changing a deployed host.
