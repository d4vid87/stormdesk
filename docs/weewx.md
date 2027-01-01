# Send WeeWX readings to StormDesk

[Documentation](README.md) · [Quick start](quickstart.md) · [Get help](../SUPPORT.md)

Keep WeeWX in charge of the instruments. Its [Weather Underground uploader](https://www.weewx.com/docs/5.2/reference/weewx-options/stdrestful/#wunderground) can deliver each new archive record to a StormDesk desktop or server on the same network. For measurements you already have on disk, go straight to [CSV import](#bring-over-past-readings).

> [!IMPORTANT]
> Changing the uploader’s destination stops that uploader from sending to Weather Underground. Back up `weewx.conf` first. If you need both destinations, leave that uploader in place and arrange a separate feed.

## Set the destination

1. On the host, open **All tools → Settings → My station → Station connection**. Set **Station brand** to **Weather Underground protocol (other clones)**.
2. Under **Calibration & reporting**, enter a unique, random **Ingest key** using letters and digits. Select **Save changes**. Reopen the station settings and copy **Point the console here**. Use the host’s LAN address if WeeWX runs on another machine.
3. In `weewx.conf`, edit the existing `[[Wunderground]]` section under `[StdRESTful]`. Replace the example `server_url` below with the address you copied. If StormDesk already has a station ID configured, match it in `station`.

```ini
[StdRESTful]
    [[Wunderground]]
        enable = true
        station = GARDEN
        password = unused
        server_url = http://192.168.1.20:8088/ingest/REPLACE_WITH_INGEST_KEY
        archive_post = true
        rapidfire = false
```

WeeWX requires a password field. Keep the harmless placeholder here. StormDesk checks the key in the URL and ignores the WU `PASSWORD` field. The [WeeWX uploader](https://github.com/weewx/weewx/blob/master/src/weewx/restx.py) adds its own query string, so leave the URL free of query parameters. Keep the path private, including in debug logs. HTTP sends it in plain text. Use this example only on a trusted network.

## Check one upload

Restart WeeWX using your normal service manager (`sudo systemctl restart weewx` on a systemd installation with that service name). After the next archive interval, reopen **My station → Calibration & reporting → Station reporting**. Look for a recent `push` entry, then compare the temperature in **History** with the WeeWX record.

| Symptom | What to check |
| --- | --- |
| No report | From the WeeWX machine, open the host’s base address, such as `http://192.168.1.20:8088/`. Check the port and the WeeWX service log. |
| HTTP 401 | Copy the entire path again. A missing key, a different key or a trailing slash after the key fails the check. |
| HTTP 409 | Verify the active station, source and any configured ID against the uploader’s `station`. |
| HTTP 400 | Confirm that the record includes a supported measurement such as outdoor temperature or wind speed. |
| `success` but fewer rows than requests | The host can acknowledge repeated uploads while spacing stored observations at least 55 seconds apart. |

The host timestamps uploads when they arrive. Supported fields include temperature, humidity, pressure, wind speed, gust, direction, solar radiation and UV. StormDesk uses changes in the daily rain total to calculate interval rain. A reading of 77 °F and 0.10 inches for the day becomes 25 °C and 2.54 mm in storage.

## Bring over past readings

Use a trusted editor on the intended station and [back up its archive](hosting.md#back-up-each-station) first. Replaying old uploads would give them today’s timestamps.

1. Export a CSV with column names and one unit system per file. Use epoch seconds or ISO dates with an explicit UTC offset. Split files larger than 4 MB or 10,000 data rows.
2. Open **History → Archive review, notes & reports → Import CSV history**. Choose **US** for °F, mph, inHg and inches, **WeeWX metric** for °C, km/h, hPa and cm, or **SI** for °C, m/s, hPa and mm.
3. Select **Preview import**. Check the date range, duplicates and ignored columns. For station pressure use `pressure`. A `barometer` column is ignored.
4. Choose **Import previewed rows**. Compare the inserted count and a known reading in **History**. Existing timestamps keep their original measurements.

This sample shows the column names for a WeeWX metric file. Its 18 km/h wind and 0.2 cm of interval rain convert to 5 m/s and 2 mm.

```csv
dateTime,outTemp,outHumidity,windSpeed,pressure,rain
2026-05-10T09:00:00-05:00,17.5,72,18,988,0.2
```

[Other station connections](provider-setup.md#connect-a-station) · [Read the host’s JSON feed](homeassistant.md#the-json-api)
