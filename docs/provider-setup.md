[Field guide](README.md) · [StormDesk](../README.md)

# Choose where your weather comes from

Start with **Find my weather** if all you need is a forecast. Choose **Bring my station** to see your own measurements. If someone already runs a collector at home, open its address in a browser. **Join my home** is for pairing a trusted editor.

[Connect a station](#connect-a-station) · [Check the first reading](#check-the-first-reading) · [Repair gaps](#archive-repair) · [Add weather sources](#add-weather-sources)

## Connect a station

Use **All tools** to reach the full dashboard from Station view. Open **Settings → My station → Station connection** to pick a brand. For a station without a Tempest account, also set its town or postcode under **Everyday → Weather location**. The location tells forecast and warning services where to look.

### Tempest

1. Create a personal use token at [Tempest](https://tempestwx.com/) under **Settings → Data Authorizations**. Keep it private.
2. In **Bring my station**, choose **Tempest**, enter the token, select **Find stations** and choose your station.
3. If you started with a location, use **My station → Tempest connection** instead. Enter the token and the number from your `tempestwx.com/station/…` address in **Station ID**. Leave **Device ID** blank for the lookup. Choose **Save changes**.
4. Check the station name and reading time. The [Tempest API](https://weatherflow.github.io/Tempest/api/) uses a separate numeric device ID for sensor history. If history is missing, check that StormDesk found the sensor.

A desktop on the same network as the Tempest hub can also listen for live broadcasts without a token. Cloud history requires account access. For automatic history sync, leave your desktop or server running and check **History → Almanac · all time**.

### Consoles that send readings

Run a [StormDesk host](hosting.md) on a computer the console can reach. A standalone browser page or Android install cannot accept these uploads.

1. Select the brand. Expand **My station → Calibration & reporting**. Set a different random **Ingest key** for each station, using letters and digits. Choose **Save changes**.
2. Reopen **Station connection**. Copy **Point the console here**, including the key. On the console, enter the LAN address of the host, its port (normally `8088`) and the full path, such as `/ingest/YOUR_KEY`. If you used a local tunnel to configure the host, replace the tunnel address and port with the ones the console can reach.
3. Configure the matching upload method below. For consoles with an interval setting, start at 60 seconds. Keep this HTTP connection on a trusted network. A blank key leaves the upload route open to other devices that can reach the host.

| Station brand | Where to enter the address |
| --- | --- |
| Ecowitt, including Wittboy and GW gateways | Open the gateway’s **Customized** upload in WSView Plus and choose the Ecowitt protocol. You can collect locally without an Ecowitt cloud key. |
| Ambient Weather, including WS-2902, WS-2000 and WS-5000 | Use **Custom server** in awnet if your console firmware offers it. Otherwise try the Ambient cloud option below. |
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

Choose the brand, fill in its connection fields and select **Save changes**. Allow at least one polling cycle before checking the result.

| Source | What you need | Approximate interval |
| --- | --- | --- |
| Davis Vantage Pro2 or Vue via WeatherLink Live | Choose **Find it on my network** or enter the local address of a compatible WeatherLink Live device. | 10 seconds |
| Ambient Weather Network, including KestrelMet 6000 | Enter the account’s **AWN API key** and **AWN application key**. With several devices and no selected ID, the host uses the first one the account returns. Verify its measurements. | 1 minute |
| La Crosse Technology | Enter your account email and password on a trusted editor. This unofficial integration depends on the vendor’s app service and can stop working if that service changes. | 2 minutes |

## Check the first reading

Reopen **My station → Calibration & reporting → Station reporting** to refresh the report. Compare its latest time with the console. Then open **History** and check a known measurement. A forecast alone can appear before a station reports.

- **Waiting for next write slot** means the host has received data. It spaces archive writes for these uploads and polls at least 55 seconds apart. The live wind display can change more often.
- **Wrong ingest key** means the URL and the saved key differ. Copy the address again. A report for a different station can indicate a mismatched ID or MAC.
- If **pressure differs from the console**, check the station elevation in **Calibration & reporting** and whether the console displays station pressure or sea-level pressure.
- If **extra readings are missing**, open **History → Additional sensors**. Only supported fields in the upload appear. A battery flag, voltage and percentage are separate measurements.

To keep more than one station, choose **Remember this station** under **Calibration & reporting** before switching. Each saved profile has its own archive. The host collects for the active profile. Removing a profile leaves its archive on disk.

## Archive repair

Use an editor connected to the host. Confirm the selected station and [back up its archive](hosting.md#back-up-each-station) first.

| Source | What the host needs |
| --- | --- |
| Tempest | The personal token and numeric device ID for that sensor |
| Ecowitt | The Ecowitt station type, application key, API key and device MAC. Enter the three account values in **Weather sources, sensors & camera** and choose **Save weather sources**. StormDesk requests five-minute readings from the last 90 days. |
| Other sources | A supported [CSV export](weewx.md#bring-over-past-readings) |

1. Open **History → Archive review, notes & reports**. Choose an ending date and one to seven days, then select **Load period**.
2. Expand **Missing periods & recovery**. Gaps longer than three expected reporting intervals appear here. **Recover selected period** checks the whole loaded range, up to one day per request.
3. Review the number of added readings and reload the period. Existing timestamps stay intact. A result of zero can mean the provider had no rows to add.
4. If recovery stops, check the message and retry the remaining dates after correcting credentials or waiting for a rate limit to pass. Completed requests keep their inserts.

For Ecowitt, the host calculates interval rain only between adjacent five-minute readings of a cumulative counter. A gap or reset leaves the interval unknown. Recovered observations retain their source.

## Add weather sources

Select the place you want to change. Open **Settings → More tools → Weather sources, sensors & camera**. Choose **Save weather sources** and look for **Weather sources saved**. Forecast and warning choices follow the selected place. Sensor and camera settings belong to the home station. Expand the relevant panel on **Weather** to load its data.

### Forecasts and warnings

**Automatic** keeps Tempest hourly detail at a connected home station and can [adjust future daily temperatures](technical-reference.md#station-adjusted-blend) using past observations. **Tempest only (home)** skips this adjustment. Other locations use Open-Meteo. You can also choose GFS, ECMWF, ICON or GEM. Check the source label for a fallback to Open-Meteo automatic.

Set **Official warning source** to US NWS or [Canada ECCC](https://eccc-msc.github.io/open-data/en/msc-data/alerts/readme_alerts-geomet/). StormDesk checks Canadian warning areas against the selected point, removes duplicates and retains official wording and risk colour. **Unavailable** means coverage could not be verified. Check the issuing agency directly.

The [NOAA Winter Storm Severity Index](https://www.weather.gov/wssi/) covers the contiguous US. The outlook shows the highest mapped overall impact for days 1–3 together with its validity period. An empty map provides no assurance of safe conditions.

### Local PurpleAir

Enter the sensor’s private IPv4 address, such as `192.168.1.43`. The host also accepts `localhost`. It requests [the sensor’s local JSON](https://community.purpleair.com/t/view-sensor-data-locally-over-wifi-json-data/5513) on HTTP port 80 at `/json` without following redirects. If it fails, check access from the host itself.

**Local air quality** averages available A and B channels for uncorrected two-minute PM2.5 concentration in µg/m³. A reading older than ten minutes is stale. Use a separate source for daily AQI. StormDesk filters out Wi-Fi and hardware identifiers.

### River, pollen and camera

| Panel | Setup and interpretation |
| --- | --- |
| River conditions | Enter a gauge ID from [NOAA NWPS](https://water.noaa.gov/), for example `PTTP1`. Match the name, units and time. Readings older than two hours and forecasts issued over 36 hours ago appear stale. Stage thresholds require matching units. A forecast peak describes that gauge only. |
| Pollen forecast | Enable pollen for up to four days of [Open-Meteo CAMS forecasts](https://open-meteo.com/en/docs/air-quality-api) in season in Europe. Species include alder, birch, grass, mugwort, olive and ragweed. Mold is outside this feed. |
| Weather camera | Enter an HTTP or HTTPS image URL without credentials. Check that the screen can load it directly. **Received** records when the screen got the image. The camera may have captured it earlier. |

[Host setup](hosting.md) · [Home Assistant](homeassistant.md) · [WeeWX](weewx.md)
