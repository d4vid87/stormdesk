# Choose where your weather comes from

[Documentation](README.md) · [Quick start](quickstart.md) · [Get help](../SUPPORT.md)

For a forecast without equipment, [look up your town](quickstart.md#use-your-location). If a computer at home already collects the readings, [open its address on your screen](screens.md#one-station-several-screens).

## Connect a station

StormDesk opens to **Connect your Tempest** on first launch. For another brand, choose **Other stations**, pick the brand and search for your town or postcode. Select the matching place.

If you already have a dashboard, choose **Settings** in the Station header. Choose the brand under **My station → Station connection** and the location under **Everyday → Weather location**.

| What do you have? | How to connect it |
| --- | --- |
| Tempest | [Use a personal token](#tempest) for cloud data and history, or [listen to the hub locally](hosting.md#tempest-on-the-lan) for live readings. |
| Ecowitt, Wittboy or a console with custom Weather Underground uploads | [Send readings to a StormDesk host](#consoles-that-send-readings) on your network. |
| Ambient Weather | Use [Custom server](#consoles-that-send-readings) if the console offers it. Otherwise [connect your Ambient Weather Network account](#stations-the-host-polls). |
| Davis WeatherLink Live, KestrelMet 6000 or La Crosse | [Have StormDesk request readings](#stations-the-host-polls) from the device or account. |
| AcuRite or another compatible radio transmitter | [Filter one transmitter with rtl_433](#radio-example) and send its reports to the host. |
| WeeWX | [Forward observations or import older readings](weewx.md). |

[Check the first reading](#check-the-first-reading) · [Repair gaps](#archive-repair) · [Add forecasts, warnings or sensors](#add-weather-sources)

### Tempest

If you already have a personal use token, copy it and start at step 3. Keep the token private.

1. In StormDesk, select **Open Tempest settings**. Sign in to [Tempest](https://tempestwx.com/settings/tokens) with the account that owns your station.
2. In **Settings → Data Authorizations**, select **Create Token** and copy the new token.
3. Return to StormDesk and choose **Paste** beside **Personal use token**. If the app cannot read the clipboard, paste directly into the field with Ctrl+V, Command+V on a Mac or a long press on a phone.
4. Select **Find stations**. Under **Choose your station**, pick the station by name and location. Select **Open Station view**.

**Existing dashboard.** Open **Settings → My station → Tempest connection**. Paste the token. In **Station ID**, enter the number from your `tempestwx.com/station/…` address. Leave **Device ID** blank for the lookup. Choose **Save changes**.

Check the station name and reading time. The [Tempest API](https://weatherflow.github.io/Tempest/api/) uses a separate numeric device ID for sensor history. If history is missing, check that StormDesk found the sensor.

A desktop on the same network as the Tempest hub can also listen for live broadcasts without a token. Cloud history requires account access. For automatic history sync, leave your desktop or server running. Choose **Layout → Week in review** to check the most recent seven days.

### Consoles that send readings

Run a [StormDesk host](hosting.md) on a computer the console can reach. A standalone browser page or Android install cannot accept these uploads.

1. Select the brand. Expand **My station → Calibration & reporting**. Set a different random **Ingest key** for each station, using letters and digits. Choose **Save changes**.
2. Reopen **Station connection**. Copy **Point the console here**, including the key. On the console, enter the LAN address of the host, its port (normally `8088`) and the full path, such as `/ingest/YOUR_KEY`. If you used a local tunnel to configure the host, replace the tunnel address and port with the ones the console can reach.
3. Configure the matching upload method below. For consoles with an interval setting, start at 60 seconds. Keep this HTTP connection on a trusted network. A blank key leaves the upload route open to other devices that can reach the host.

| Station brand | Where to enter the address |
| --- | --- |
| Ecowitt, including Wittboy and GW gateways | Open the gateway’s **Customized** upload in WSView Plus and choose the Ecowitt protocol. You can collect locally without an Ecowitt cloud key. |
| Ambient Weather, including WS-2902, WS-2000 and WS-5000 | Use **Custom server** in awnet if your console firmware offers it. Otherwise try the [Ambient cloud option](#stations-the-host-polls). |
| Weather Underground protocol | Use the console’s custom WU server. Verify that the console accepts HTTP and the host’s port. For a software uploader, follow the [WeeWX recipe](weewx.md). |
| rtl_433, including compatible AcuRite transmitters | Forward one transmitter’s JSON reports to the address. See the [radio example](#radio-example). |

Some consoles fix the path at `/updateweatherstation.php`, `/weatherstation/updateweatherstation.php` or `/data/report/`. The host accepts those routes. For a keyed upload, the sender must also supply the key in the URL path or a `key` query parameter. The WU password field cannot satisfy this check. Use a compatible bridge if the console cannot supply the key.

If an Ecowitt MAC address is saved, StormDesk checks it against uploads that include a MAC. Reports without a MAC can still arrive. Keep the key unique even when you have configured cloud recovery.

### Radio example

With an SDR receiver and [rtl_433](https://github.com/merbanan/rtl_433), run `rtl_433 -C si -F json` first. Identify your transmitter’s `model` and `id`. Confirm that it reports fields such as `temperature_C` or `wind_avg_m_s`. Stop the preview, then substitute your values in this Bash example, which also uses `jq` and `curl`.

```bash
model='Acurite-5n1'
sensor_id='1234'
read -rs -p "StormDesk upload URL: " upload_url
printf '\n'
rtl_433 -C si -F json |
  jq --unbuffered -c --arg model "$model" --arg id "$sensor_id" \
    'select(.model == $model and (.id | tostring) == $id)' |
  while IFS= read -r report
  do
    curl -fsS --max-time 10 -H 'Content-Type: application/json' \
      --data-binary "$report" "$upload_url"
  done
```

Look for `success` in the terminal. If no reports pass the filter, compare the exact model spelling and transmitter ID with the preview. Keep unrelated transmitters out of the same archive.

### Stations the host polls

After choosing the brand and place, open **Settings → My station → Station connection**, fill in the fields for your model and select **Save changes**. Allow at least one polling cycle before [checking the result](#check-the-first-reading).

| Source | What you need | Approximate interval |
| --- | --- | --- |
| Davis Vantage Pro2 or Vue via WeatherLink Live | In **Other stations**, select WeatherLink Live and choose **Find console**. In Settings, choose **Find it on my network**. You can also enter the local address of a compatible WeatherLink Live device. | 10 seconds |
| Ambient Weather Network, including KestrelMet 6000 | Enter the account’s **AWN API key** and **AWN application key**. With several devices and no selected ID, the host uses the first one the account returns. Verify its measurements. | 1 minute |
| La Crosse Technology | Enter your account email and password on a trusted editor. This unofficial integration depends on the vendor’s app service and can stop working if that service changes. | 2 minutes |

## Check the first reading

1. **Check the source.** Compare the station name, observation time and a measurement such as outdoor temperature with your console or provider app. A forecast can appear before a station reports.
2. **Watch a second report arrive.** For uploads and polls, reopen **Settings → My station → Calibration & reporting** to refresh **Station reporting**. Find your source and check how many seconds ago it reported. For a console set to 60 seconds, check again after two minutes. Look for a higher row count.
3. **Check the archive.** On a host, choose **Layout → Trends**. In the **History** chart, select **Temp**, **Wind** or **Rain**, then **24h**. If the chart is empty, confirm that the device reports that measurement and check the [archive status](#archive-repair).

| What you see | What to check |
| --- | --- |
| No report from your console | Verify the host's LAN address, actual port and upload path in the console. Keep the host running. |
| `ok · waiting for next write slot` | The host received data. It spaces archive writes for uploads and polls at least 55 seconds apart. Live wind can change more often. |
| `wrong ingest key` | Copy **Point the console here** again, including the key. |
| `report belongs to a different station` | Compare the active profile and saved device ID or MAC with the sender. |
| Pressure differs from the console | Check the station elevation in **Calibration & reporting** and whether the console displays station pressure or sea-level pressure. |
| Extra readings are missing | Station charts cover temperature, rain and wind. The host can store [additional sensor channels](technical-reference.md#extra-sensors) separately. |

To keep more than one station, choose **Remember this station** under **Calibration & reporting** before switching. Each saved profile has its own archive. The host collects for the active profile. Removing a profile leaves its archive on disk.

## Archive repair

**First check the source.** A gap on a chart can mean the station sent no value for the selected measurement. Check [Station reporting](#check-the-first-reading) and verify the active profile. On an owner or paired editor screen, run **Settings → More tools → Troubleshooting → Diagnostics**. Then open **My station → Device health & diagnostics** and check the **Archive** row in Health Center.

- **Tempest.** Check the personal token and the numeric sensor **Device ID**. A new host starts with recent readings and works backward. [See how automatic sync handles gaps](technical-reference.md#follow-a-gap-from-collection-to-recovery).
- **Other stations.** Correct the upload address or polling credentials first. Verify that new readings arrive. Keep any exports from the console or [WeeWX](weewx.md#bring-over-past-readings) with the original timestamps.
- **Older readings.** Use **Settings → More tools → Data & backups → History CSV** to check individual stored timestamps beyond the seven-day chart. [Complete backup](hosting.md#back-up-each-station) preserves more data, including settings.

Station view and Lite have no manual repair or CSV import screen. Restoring a backup replaces the station archive and applies saved settings. It cannot merge a missing interval into your current archive.

<details>
<summary>How earlier releases recovered a selected period</summary>

The former archive review listed gaps longer than three expected reporting intervals. It checked one to seven days, requested one day at a time and kept existing timestamps. A result of zero could mean the provider had no rows to add.

Tempest recovery used a personal token and numeric device ID. Ecowitt recovery needed the Ecowitt station type, application key, API key and device MAC. It requested five-minute readings within the last 90 days. The host calculated interval rain only between adjacent five-minute readings of a cumulative counter. A gap or reset left the interval unknown.

</details>

## Add weather sources

Select the place you want to change. Open **Settings → More tools → Weather sources, sensors & camera**. Choose **Save weather sources** and look for **Weather sources saved**. Forecast and warning choices follow the selected place. Sensor and camera settings belong to the home station. Station shows forecasts and alerts. The former Weather panels for local air quality, river conditions, pollen and camera images are absent from Station layouts.

### Forecasts and warnings

**Automatic** keeps Tempest hourly detail at a connected home station and can [adjust future daily temperatures](technical-reference.md#station-adjusted-blend) using past observations. **Tempest only (home)** skips this adjustment. Other locations use Open-Meteo. You can also choose GFS, ECMWF, ICON or GEM. Check the source label for a fallback to Open-Meteo automatic.

Set **Official warning source** to US NWS or [Canada ECCC](https://eccc-msc.github.io/open-data/en/msc-data/alerts/readme_alerts-geomet/). StormDesk checks Canadian warning areas against the selected point, removes duplicates and retains official wording and risk colour. **Unavailable** means coverage could not be verified. Check the issuing agency directly.

The former Weather panel used the [NOAA Winter Storm Severity Index](https://www.weather.gov/wssi/), which covers the contiguous US. The outlook shows the highest mapped overall impact for days 1–3 together with its validity period. An empty map provides no assurance of safe conditions.

### Local PurpleAir

The legacy panel used the sensor’s private IPv4 address, such as `192.168.1.43`. The host also accepts `localhost`. It requests [the sensor’s local JSON](https://community.purpleair.com/t/view-sensor-data-locally-over-wifi-json-data/5513) on HTTP port 80 at `/json` without following redirects. If it fails, check access from the host itself.

The former **Local air quality** panel averaged available A and B channels for uncorrected two-minute PM2.5 concentration in µg/m³. It marked readings older than ten minutes as stale. Use a separate source for daily AQI. StormDesk filters out Wi-Fi and hardware identifiers.

### River, pollen and camera

| Former Weather panel | Saved settings and interpretation |
| --- | --- |
| River conditions | A gauge ID such as `PTTP1` identifies a single [NOAA NWPS](https://water.noaa.gov/) gauge. The panel marked readings older than two hours and forecasts issued over 36 hours ago as stale. Stage thresholds required matching units. |
| Pollen forecast | The panel used up to four days of [Open-Meteo CAMS forecasts](https://open-meteo.com/en/docs/air-quality-api) in season in Europe. Species include alder, birch, grass, mugwort, olive and ragweed. Mold is outside this feed. |
| Weather camera | The panel used a direct HTTP or HTTPS image URL without credentials. **Received** recorded when the screen got the image. The camera could have captured it earlier. |

[Host setup](hosting.md) · [Home Assistant](homeassistant.md) · [WeeWX](weewx.md)
