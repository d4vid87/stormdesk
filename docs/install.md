# Install StormDesk

[Field guide](README.md) · [StormDesk](../README.md)

## Open in a browser

- [Full dashboard](https://app.mystormdesk.com/) lets you choose a place or a station. New screens normally open Console after setup. Select **All tools → Weather** for Planner. On an appliance that opens Lite automatically, append `?full=1` to switch to the full dashboard.
- [StormDesk Lite](https://app.mystormdesk.com/lite/) offers Today, Forecast, Radar and History on smaller screens.

## Choose a download

Under Assets in the [latest release](https://github.com/d4vid87/stormdesk/releases/latest), match your device to one filename below. The asterisk stands for the release-specific part.

| Device | Package |
| --- | --- |
| Windows 10 or 11 | `StormDesk_*_x64-setup.exe` or `StormDesk_*.msi` |
| Intel or Apple silicon Mac | `StormDesk_*_universal.dmg` |
| Debian or Ubuntu x86-64 | `StormDesk_*_amd64.deb` |
| Debian or Raspberry Pi OS ARM64 | `StormDesk_*_arm64.deb` |
| Portable Linux x86-64 | `StormDesk_*_amd64.AppImage` |
| Android or Fire tablet | `StormDesk_v*.apk` |
| Linux browser launcher, x86-64 | `StormDesk_v*_browser_amd64.tar.gz` |
| Linux browser launcher, ARM64 | `StormDesk_v*_browser_arm64.tar.gz` |

Before upgrading, [back up each station](hosting.md#back-up-each-station) and keep the previous package for rollback. The hosted dashboard updates separately.

Download `SHA256SUMS.txt` from the same release. Compute the package hash on Linux with `sha256sum`, on macOS with `shasum -a 256` or on Windows with `certutil -hashfile "filename" SHA256`. Supply the exact downloaded filename. Compare all 64 digits with the entry for that file. Stop if the entry is missing or the hash differs.

## Launch the dashboard

- **Windows** Run the verified installer and open StormDesk from Start.
- **Mac** Open the disk image, drag StormDesk to Applications and launch it there. If macOS blocks the verified app, review it under System Settings → Privacy & Security.
- **Linux** In the download folder, install the matching Debian package with `sudo apt install ./filename.deb`, substituting its actual name. Open StormDesk from the application menu. For the AppImage, make it executable with `chmod +x StormDesk_*_amd64.AppImage` and run `./StormDesk_*_amd64.AppImage` with only the selected version in the folder.
- **Android** Transfer the verified APK to your device, open it in Files and follow the installation prompts. Open StormDesk to see the dashboard.

Choose **Find my weather** and select your town. Check the place and the forecast time. For a personal station choose **Bring my station** and follow the [connection guide](provider-setup.md).

The desktop window title shows the address for other screens. If a Linux window stays blank, quit the app and try `WD_RENDER=safe stormdesk` to retry the desktop window with safer rendering. Use `stormdesk --browser` to switch to your default browser. For the AppImage, substitute its executable path for `stormdesk`.

## Run without a desktop window

On Linux, extract the browser archive into a fresh directory. From there run `./stormdesk-browser.sh`. The launcher starts the local host and opens the dashboard in your system browser.

For a headless Linux server with Docker, follow the [Docker instructions](hosting.md#docker-on-linux) to start the container with host networking. From a browser on your trusted network, open `http://<host>:8088` using the server address. The dashboard should load while the container runs.

For permissions and sharing, see the [technical reference](technical-reference.md). For connection problems, see [support](../SUPPORT.md).
