# Install StormDesk

[Documentation](README.md) · [Quick start](quickstart.md) · [Get help](../SUPPORT.md)

For a forecast, [open StormDesk](https://app.mystormdesk.com/) and choose **Use a location**. To collect station readings around the clock, install StormDesk on one computer that stays on. Other screens can open that host’s address.

## Choose a download

**[StormDesk 4.15.4](https://github.com/d4vid87/stormdesk/releases/tag/v4.15.4)** · [Check for a newer release](https://github.com/d4vid87/stormdesk/releases/latest) · [Verify a file](#check-your-download) · [Upgrade an existing install](#updates-and-recovery)

| Device | Download | Instructions |
| --- | --- | --- |
| Windows 10 or 11, x64 | [Setup EXE](https://github.com/d4vid87/stormdesk/releases/download/v4.15.4/StormDesk_4.15.4_x64-setup.exe) · [MSI](https://github.com/d4vid87/stormdesk/releases/download/v4.15.4/StormDesk_4.15.4_x64_en-US.msi) | [Windows](#windows) |
| Mac, Apple silicon or Intel | [Universal DMG](https://github.com/d4vid87/stormdesk/releases/download/v4.15.4/StormDesk_4.15.4_universal.dmg) | [macOS](#macos) |
| Debian or Ubuntu, Intel or AMD | [AMD64 DEB](https://github.com/d4vid87/stormdesk/releases/download/v4.15.4/StormDesk_4.15.4_amd64.deb) | [Install with apt](#debian-ubuntu-and-raspberry-pi-os) |
| Raspberry Pi OS or Debian, 64-bit ARM | [ARM64 DEB](https://github.com/d4vid87/stormdesk/releases/download/v4.15.4/StormDesk_4.15.4_arm64.deb) | [Install with apt](#debian-ubuntu-and-raspberry-pi-os) |
| Portable Linux, Intel or AMD | [AMD64 AppImage](https://github.com/d4vid87/stormdesk/releases/download/v4.15.4/StormDesk_4.15.4_amd64.AppImage) | [Run one file](#linux-appimage) |
| Linux host with a browser interface | [AMD64 archive](https://github.com/d4vid87/stormdesk/releases/download/v4.15.4/StormDesk_v4.15.4_browser_amd64.tar.gz) · [ARM64 archive](https://github.com/d4vid87/stormdesk/releases/download/v4.15.4/StormDesk_v4.15.4_browser_arm64.tar.gz) | [Launch a host](#run-without-a-desktop-window) |
| Android or Fire tablet | [APK](https://github.com/d4vid87/stormdesk/releases/download/v4.15.4/StormDesk_v4.15.4.apk) | [Install on a tablet](#android-and-fire-tablets) |

**Which Linux package?** On Debian, Ubuntu or Raspberry Pi OS, run `dpkg --print-architecture` and pick the matching `amd64` or `arm64` package. If it prints `armhf`, use [Lite](https://app.mystormdesk.com/lite/) on that screen.

<details>
<summary>How to recognize the files in another release</summary>

The asterisk stands for the part of the filename that changes between builds.

- Windows installers use `StormDesk_*_x64-setup.exe` or `StormDesk_*.msi`.
- Macs use `StormDesk_*_universal.dmg`.
- Linux desktop builds use `StormDesk_*_amd64.deb`, `StormDesk_*_arm64.deb` or `StormDesk_*_amd64.AppImage`.
- Linux browser hosts use `StormDesk_v*_browser_amd64.tar.gz` or `StormDesk_v*_browser_arm64.tar.gz`.
- Android devices use `StormDesk_v*.apk`.

The desktop updater handles `.sig` files, `latest.json` and the Mac app archive automatically.

</details>

## Open in a browser

On a phone, iPad or computer, open [Station view](https://app.mystormdesk.com/). A slow tablet or appliance can use [StormDesk Lite](https://app.mystormdesk.com/lite/). If Lite opens automatically, [try Station view directly](https://app.mystormdesk.com/?full=1).

Already running a host? Open the **tablet address** in the desktop window title on your home network. Add `/lite/` to that address for a lighter view of the same station. Reserve **Join my home** for [trusted editors](technical-reference.md#sharing-a-read-only-dashboard).

## Check your download

Download [the 4.15.4 checksums](https://github.com/d4vid87/stormdesk/releases/download/v4.15.4/SHA256SUMS.txt). For any other version, get `SHA256SUMS.txt` from its own release. Open a terminal in the download folder. Replace the example name with the exact file you downloaded.

| System | Command |
| --- | --- |
| Windows PowerShell | `Get-FileHash .\StormDesk_4.15.4_x64-setup.exe -Algorithm SHA256` |
| macOS | `shasum -a 256 StormDesk_4.15.4_universal.dmg` |
| Linux | `sha256sum StormDesk_4.15.4_amd64.deb` |

For the APK, check the file on a computer before transferring it. Compare all 64 characters with the line for your file, ignoring letter case. Stop if the entry is missing or differs.

> [!IMPORTANT]
> The Windows and Mac installers are unsigned. A matching checksum confirms the file matches the release list. It cannot verify who published it. If your device blocks the installer, keep its protections enabled and use the web app.

## Launch the dashboard

### Windows

Use **Setup EXE** for a personal PC. Choose **MSI** if your administrator deploys Windows Installer packages. Run one installer, then open **StormDesk** from Start.

### macOS

Open the DMG, drag **StormDesk** into Applications, eject the disk image and launch the copy in Applications.

### Debian, Ubuntu and Raspberry Pi OS

From the download folder, run the command for your architecture. Then open **StormDesk** in the applications menu.

| Architecture | Command |
| --- | --- |
| AMD64 | `sudo apt install ./StormDesk_4.15.4_amd64.deb` |
| ARM64 | `sudo apt install ./StormDesk_4.15.4_arm64.deb` |

### Linux AppImage

Keep the file in a permanent folder. From there, run both commands.

```sh
chmod +x StormDesk_4.15.4_amd64.AppImage
./StormDesk_4.15.4_amd64.AppImage
```

**Blank Linux window?** Try **Open dashboard in browser** from the tray. To restart a Debian installation, quit the running copy and try `WD_RENDER=safe stormdesk` or `stormdesk --browser`. For an AppImage, substitute its path for `stormdesk`. [More display fixes](desktop-performance.md#recover-a-blank-window)

### Android and Fire tablets

The APK supports ARM64 and ARMv7 devices. Open the verified file in Files and follow the installation prompts. The tablet can display readings from an existing host. For direct console uploads or local Tempest packets, run the collector on a [desktop or server](hosting.md).

## Run without a desktop window

The Linux browser archive includes a collector and a launcher. Extract it into a new folder and keep the files together. Run `./stormdesk-browser.sh` from that folder. The dashboard opens in your default browser. Leave the collector running to keep recording.

For a machine without a monitor, use the [Linux service](hosting.md#run-without-a-desktop), [Docker](hosting.md#docker-on-linux) or [Synology](hosting.md#synology-with-portainer-or-dockhand) instructions.

## First run

1. On **Connect your Tempest**, [find and enter your token](provider-setup.md#tempest). For another brand, choose **Other stations** and [connect your model](provider-setup.md). For a forecast alone, choose **Use a location** and select your town.
2. Check the place, source and time. With a station connected, watch for the timestamp to advance when it sends a new reading.
3. For a second screen, open the host’s tablet address and check that the station matches. [Set up a wall display](screens.md#one-station-several-screens)

## Updates and recovery

**Before updating a host**, save a [complete backup for each station](hosting.md#back-up-each-station) and keep the working installer. A CSV export leaves out your configuration.

- **Windows, Mac and AppImage** — In the desktop app, open **Settings → More tools → Data & backups → Check for updates**. Check the offered version before confirming the restart.
- **Debian packages, browser archives and Android** — Download and verify the new package for the same architecture. Repeat the installation steps. Stop a running collector before replacing its files.
- **Hosted web app** — Reload the page. Updates to the public app leave your installed host unchanged.

After restarting, check the active station and the latest observation time. Choose **Layout → Week in review** to check the last seven days. If something goes wrong, [check the running host](hosting.md#check-the-installation) first.

**Rolling back a host?** Preserve the current data separately. Reinstall the earlier package and [review the restore steps](hosting.md#restore-and-verify) if you need the previous archive. Restoring a backup replaces that station’s records and reapplies saved settings.

[Quick start](quickstart.md) · [Technical reference](technical-reference.md) · [Troubleshooting](../SUPPORT.md)
