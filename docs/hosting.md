# Run a station host

[Documentation](README.md) · [Quick start](quickstart.md) · [Get help](../SUPPORT.md)

A **host** is the computer that keeps collecting readings after you close the dashboard on your phone. Use one host per archive. If you already have one running, [connect another screen](screens.md#one-station-several-screens).

| What stays on at home? | Choose one setup | Where to find the address |
| --- | --- | --- |
| Windows PC, Mac or Linux desktop | [Desktop app](#use-the-desktop-app) | Window title |
| Linux server or 64-bit Raspberry Pi without a monitor | [Linux browser archive and user service](#run-without-a-desktop) | Terminal or service journal |
| Linux machine running Docker | [Compose or Docker run](#docker-on-linux) | Container logs |
| Synology NAS with Container Manager | [Portainer or Dockhand stack](#synology-with-portainer-or-dockhand) | Stack logs |

Give the host a stable local network address before configuring a console. After startup, [open the owner screen](#open-the-owner-screen), [check that readings are saved](#check-the-installation) and [back up each station](#back-up-each-station).

<details>
<summary>How the devices connect</summary>

```mermaid
flowchart LR
    Hub["Tempest hub"] -->|UDP 50222| Host["StormDesk host"]
    Console["Upload console"] -->|HTTP| Host
    Host -->|Writes| DB[("Station archive")]
    Host -->|Dashboard| Screen["Phone or wall screen"]
    Host -->|Optional MQTT| Broker["Home Assistant broker"]
```

</details>

## Use the desktop app

1. Use the [installation guide](install.md) to select and verify the desktop package for your computer.
2. Start StormDesk and read the tablet address in the window title. Minimize the window to keep the collector running. Closing the app can stop collection.
3. [Connect a station](provider-setup.md#connect-a-station) from the desktop window. Open the tablet address in another browser on the same network. The station name should match on both screens.
4. [Check that the host saved the readings](#check-the-installation). The service and container instructions below are separate installation options.

If a Linux desktop opens a blank window, see [renderer recovery](desktop-performance.md#recover-a-blank-window). The Linux browser package uses the system browser and starts the same collector. Extract it and run `./stormdesk-browser.sh` from that folder.

For unattended login, add the desktop application to macOS **Login Items** or put a shortcut in the Windows `shell:startup` folder. On Linux, a desktop session that supports autostart can read `~/.config/autostart/stormdesk.desktop`. This example assumes the package installed `stormdesk` on your path.

```ini
[Desktop Entry]
Type=Application
Name=StormDesk
Exec=stormdesk
```

## Run without a desktop

Download the [Linux browser archive](install.md#choose-a-download) for your processor. Extract it and open a terminal in the folder containing `stormdesk`. Start one foreground process with its configuration and database together.

```sh
mkdir -p "$HOME/.local/share/stormdesk-host"
WD_DATA_DIR="$HOME/.local/share/stormdesk-host" ./stormdesk --headless
```

Look for the line beginning with `stormdesk: http://`. Write down the address and port. For a trial, leave this terminal open and [connect as the owner](#open-the-owner-screen). To run at login, stop the foreground process with Ctrl+C before installing the service.

For a user service, place the binary at `~/.local/bin/stormdesk`. Save this unit as `~/.config/systemd/user/stormdesk.service`. Use the same data directory for both launches.

```ini
[Unit]
Description=StormDesk station collector
After=network-online.target

[Service]
Environment=WD_DATA_DIR=%h/.local/share/stormdesk-host
ExecStart=%h/.local/bin/stormdesk --headless
Restart=on-failure

[Install]
WantedBy=default.target
```

```sh
systemctl --user daemon-reload
systemctl --user enable --now stormdesk.service
journalctl --user -u stormdesk.service -n 20
```

Check the journal for the current port and [open the owner screen](#open-the-owner-screen). If the service must survive logout, arrange user lingering on the host (`loginctl enable-linger "$USER"` on systems that allow it). Check the journal after the next boot. Serving the `site/` directory with a static HTTP server gives you a browser interface only. It cannot collect console uploads or run a station database.

## Docker on Linux

The image supports amd64 and arm64. From the repository root, [docker-compose.yml](../docker-compose.yml) uses host networking and keeps data in `./data`. Reserve that directory exclusively for StormDesk. The [entrypoint](../Dockerfile) recursively assigns ownership of the mounted directory to UID and GID 1000 before starting the server under that account.

```sh
mkdir -p ./data
docker compose pull
docker compose up -d
docker compose logs --tail 20 stormdesk
```

For an installation without a checkout, run this alternative in a dedicated directory.

```sh
mkdir -p ./data
docker run -d --name stormdesk --restart unless-stopped \
  --network host --volume "$PWD/data:/data" \
  ghcr.io/d4vid87/stormdesk:latest
docker logs --tail 20 stormdesk
```

Find the line beginning with `stormdesk: http://` in the logs. Use the port from that line to [open the owner screen](#open-the-owner-screen).

- **Host networking** lets the listener receive Tempest hub broadcasts on UDP 50222. Publishing a port on a bridged network alone does not deliver the subnet broadcast. No `ports` section is needed in host mode.
- **Persistent storage** is the directory mounted at `/data`. Check write permissions and ownership support if the container exits at startup. A read-only mount or NAS access rule that prevents ownership changes will break the setup.
- **Version selection** is independent of the browser site. Use a published version tag instead of `latest` if you want to control upgrades. For Compose, back up each station, pull the selected image and run `docker compose up -d` again with the same mount. Verify archive coverage after every update.

## Synology with Portainer or Dockhand

Install Container Manager on a compatible 64-bit NAS. In File Station, create a dedicated folder for this service. Use the real volume number in the following stack. Other files placed in the mounted folder will also be subject to the ownership change described above.

```yaml
services:
  stormdesk:
    image: ghcr.io/d4vid87/stormdesk:latest
    network_mode: host
    restart: unless-stopped
    volumes:
      - /volume1/docker/stormdesk/data:/data
```

Select the NAS environment. In Portainer, choose **Stacks → Add stack → Web editor**. In Dockhand, create a managed Compose stack under **Stacks**. Deploy the YAML and check the container logs for the address and port. Limit DSM firewall access to your trusted network.

Use the [owner connection](#open-the-owner-screen) for initial setup. To update later, pull the desired image and redeploy the stack with the existing volume path. Verify that the earliest observation from before the update is still present.

## Open the owner screen

On the computer running the server, open `http://127.0.0.1:8088/` or use the desktop window. If the server chose a different port, substitute the one it printed. The server tries the configured port, then 8088, then an available port. Set **LAN dashboard port** under **Settings → More tools → Server & weather network reporting** and restart to change the preference.

On a headless host with SSH access, run this from your workstation. Replace `user@weather-host` with the account and hostname you normally use, and the final `8088` with the server’s actual port.

```sh
ssh -N -L 127.0.0.1:18088:127.0.0.1:8088 user@weather-host
```

While that session is open, visit `http://127.0.0.1:18088/` on the workstation. This connects to the host over its own loopback interface. A browser opening the NAS address directly normally starts in viewer mode.

On first launch, [connect your Tempest](provider-setup.md#tempest) or choose **Other stations** and follow the [instructions for your device](provider-setup.md). For an existing dashboard, open **Settings → My station**. Confirm the location and save your changes.

### Which address goes where?

Suppose the host reports `http://192.168.1.42:8088`. Replace the address and port below with your own. Use the loopback address `127.0.0.1` only on the host or through the SSH tunnel.

| Device | Example | Purpose |
| --- | --- | --- |
| Console | `http://192.168.1.42:8088/ingest/YOUR_KEY` | Copy the [upload path and key](provider-setup.md#consoles-that-send-readings) from the owner screen. Use the host's LAN address even if you set it up over SSH. |
| Phone or tablet | `http://192.168.1.42:8088/` | View the dashboard. To manage settings, [pair a trusted editor](screens.md#pair-an-editor). |
| Guest screen | `http://192.168.1.42:8088/public` | Show the [read-only dashboard](technical-reference.md#sharing-a-read-only-dashboard). |

Keep the server on a trusted network. Never expose it directly to the internet. Once the station reports, [test that the host is recording](#check-the-installation).

### Tempest on the LAN

A desktop or headless host listens for the hub on UDP 50222. With an accessible hub and no token, local broadcasts can still supply measurements such as temperature, wind, rain, pressure and lightning. The hub reports pressure at the sensor. The cloud forecast, station lookup and automatic historical sync need their own connection and credentials.

If the host cannot bind the UDP socket, check for another listener. Put the host and hub on the same broadcast network. Cloud readings may continue even when the local listener cannot hear the hub. A standalone browser or Android screen cannot receive these broadcasts directly.

### Reports and integrations

- [Home Assistant and MQTT](homeassistant.md) covers discovery, reading entities and testing the connection. The host publishes to the configured broker while it runs.
- In **Server & weather network reporting**, a CWOP callsign enables public reporting on a ten-minute schedule. Check coordinates and station identity before enabling it.
- For Weather Underground or PWSWeather, supply that service’s station ID and key. The relay checks for readings each minute. A console sending *to* StormDesk and a host relaying *from* StormDesk use separate credentials.

## Manage more than one station

Choose **Remember this station** under **My station → Calibration & reporting** after saving each setup. When two or more profiles exist, use **Switch station** in Station view to change the active profile. Check the active name before backing up or restoring a station.

The active station controls collection. Profiles retain connection details, provider choices and alert rules. Each station has its own SQLite archive. Removing a saved profile leaves its archive on disk. A saved forecast place only changes where you look up weather.

| Installation | Where to look |
| --- | --- |
| Linux headless with no override | `~/.config/io.github.davidmay87.stormdesk/config.json` for settings and `~/.local/share/io.github.davidmay87.stormdesk/` for data |
| Linux browser launcher or headless with `WD_DATA_DIR` | Both settings and data use the specified directory |
| Container | Both live under `/data` inside the container |
| Desktop | Platform app configuration and data directories for `io.github.davidmay87.stormdesk` |
| Flatpak | Within `~/.var/app/io.github.davidmay87.stormdesk/` |

The original database is `stormdesk.db`. Additional identities can have separate database files in `stations/`. Keep that directory when moving a host. Use backups for transfers between installations. Copying an open SQLite file can miss changes still in its journal.

## Back up each station

Under **Settings → More tools → Data & backups**, choose an export according to what you need to keep.

| Action | Contents |
| --- | --- |
| **History CSV** | Usable readings for the selected station in SI units. Excluded rows and settings are omitted. |
| **Complete backup** | A SQLite `.wdbak` with one station’s history, extra channels, exclusions, notes, snow entries and metadata, plus the saved configuration, profiles and rules. |

**Repeat Complete backup for every station.** The profile list can name other stations whose observations are absent from this file. Keep backups private because the configuration can include credentials. Record the station and date with each file and keep a copy off the host.

**Keep history for** defaults to forever. Shortening it to 1, 2, 5 or 10 years permanently removes older observations and channels during scheduled maintenance. The server prunes in week-sized batches. SQLite can reuse the space, so the database file may stay the same size. Export first. Increasing retention later cannot guarantee recovery of deleted measurements.

### Restore and verify

1. Restore only a backup you trust. Make a separate backup of the current state. Restrict access to the host during recovery and use the owner screen.
2. Choose **Restore backup** and inspect the station, reading count and date span. Cancel if they differ from what you expect.
3. Confirm only when ready to replace that station’s archive and apply the saved settings. Other station files remain on disk. Restoring several stations in sequence also reapplies settings each time.
4. The saved settings can bring back old access records. Before making the host available again, open **Settings → More tools → Household access → Paired devices** on the owner screen. Use **Revoke** for any device that should no longer have access.
5. In **Household access**, clear **Temporarily allow unpaired LAN devices to edit settings** and choose **Save changes**. Verify with an unpaired browser that the normal Settings drawer is hidden.
6. Check the active station, integrations, archive range and a recent observation. Confirm that new reports still arrive after the next reporting interval.

The host retains recovery files named `pre-restore.wdbak` and, for a separate replacement target, `pre-restore-target.wdbak`. Later operations can replace those files. Format 2 includes channel and note data. Earlier format 1 files can be inspected but lack those tables. A newer unsupported format or a failed inspection should be resolved before attempting a restore.

## Check the installation

**Test collection with the phone closed.** Leave the desktop app, service or container running throughout this check.

1. [Confirm the first reading](provider-setup.md#check-the-first-reading). Note the station name and observation time, then close the dashboard on your phone.
2. Wait for several reports. For a console uploading once a minute, give it three minutes.
3. Reopen the host’s address on your phone. Confirm the observation time advanced. Choose **Layout → Trends**, select **Temp** or **Wind**, then choose **24h**. The chart groups readings into 30-minute averages, so several reports can share a point.
4. To verify the exact timestamps, use **Settings → More tools → Data & backups → History CSV** on the owner screen. Check for rows recorded while the phone was closed. A new forecast alone cannot confirm that the host saved an observation.

**Optional terminal check.** Run this on the host with `curl` and `jq`, substituting the actual port. The output shows only the API revision, software version, unit system and latest observation timestamp.

```sh
curl --fail --silent --show-error http://127.0.0.1:8088/api/v1 |
  jq '{api, version, units, last_sample: .current.at}'
```

Expect `api` to be `1` and `units` to be `si`. A missing timestamp can mean there are no archived observations yet. Compare the value across two station reports. The full response can contain identifiers and exact coordinates, so avoid posting it publicly.

| Symptom | First check |
| --- | --- |
| Owner page works but a tablet cannot connect | Use the LAN address from the title or logs. Check the port, private-network firewall and Wi-Fi client isolation. |
| The page loads but editing is unavailable | Leave `/public` and use the [pairing procedure](technical-reference.md#sharing-a-read-only-dashboard). |
| Data vanishes after a restart | Verify the mount source or `WD_DATA_DIR`, write access and active station profile. |
| A healthy forecast sits over an empty archive | Check the incoming path, actual LAN port, station ID and ingest key. For cloud sync, check the Tempest token and numeric device ID. |
| The wrong station appears after a switch | Check whether the host saved the change. Reload the connected screen and compare both names before writing anything. |
| A new browser site still lacks a host feature | Compare the host version with the [release notes](../CHANGELOG.md). Updating the hosted web interface leaves installed collectors unchanged. |

For missing periods, see [archive checks and automatic recovery](technical-reference.md#archive-review-and-sensor-history). For service limits and network dependencies, see the [technical reference](technical-reference.md#host-routes-and-limits).
