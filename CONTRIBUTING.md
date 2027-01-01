# Contribute to StormDesk

Fork StormDesk on GitHub. Replace YOUR-USERNAME with your account name and use Git to create a branch from your fork.

```sh
git clone https://github.com/YOUR-USERNAME/stormdesk.git
cd stormdesk
git switch -c improve-dashboard
```

## Preview the site

With Python 3, run this from the repository root.

```sh
python3 -m http.server 8088 --bind 127.0.0.1 --directory site
```

If a local StormDesk host already uses port 8088, choose another free port in both the command and the links. Open [the dashboard](http://127.0.0.1:8088/) and [Lite](http://127.0.0.1:8088/lite/). Look for the full dashboard controls and Lite’s Today and Forecast tabs. Refresh after editing to check your changes. Stop the server with Ctrl+C.

This loopback preview serves the static site. To exercise station collection or shared settings, use a host as described in the [technical reference](docs/technical-reference.md).

## Check your changes

Run the relevant commands from the root with Node.js. The Lite check also needs Chromium available as `chromium` or via the `CHROME` environment variable.

```sh
node scripts/check-stormdesk-lite.mjs
node scripts/check-community-guides.mjs
node scripts/check-field-guide.mjs
```

The first check covers Lite markup and browser behavior. The second verifies the [installation guide](docs/install.md) and this guide offline. The third follows local links across the documentation and issue chooser. For screenshot changes, [reproduce the captures](scripts/README.md). Expect exit status zero for each successful check. Investigate any reported failure before pushing.

## Open a pull request

Review your diff, stage only the intended files with `git add` and commit with a descriptive message. Push your branch to your fork.

```sh
git push -u origin improve-dashboard
```

On GitHub, open a pull request from your fork’s branch into `d4vid87/stormdesk` on `main`. Describe the change, list the checks you ran and include screenshots for visual changes.
