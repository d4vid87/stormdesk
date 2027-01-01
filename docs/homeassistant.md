# Connect StormDesk to Home Assistant

[Documentation](README.md) · [Quick start](quickstart.md) · [Get help](../SUPPORT.md)

A computer running [StormDesk](hosting.md) can feed station readings to Home Assistant while every display sleeps. Choose the connection that suits your station.

| Goal | Start here |
| --- | --- |
| Discover a station with a saved ID as one device | [Publish over MQTT](#publishing-the-station) |
| Read a single measurement, including from a station without an ID | [Use the JSON feed](#the-json-api) |
| Send a notification based on wind, rain or an alert | [Try an automation](#blueprints) |
| Inspect Home Assistant entities from StormDesk | [Read entity states](#reading-home-assistant-back) |

Work from the desktop or a paired editor on a trusted network. Open **Settings** from the Station header. Keep credentials and exported settings private.

## Publishing the station

1. Confirm a recent observation and check **Layout → Trends** for readings from the last 24 hours. Check that the host has a nonempty station ID in [`/api/v1`](#the-json-api). The MQTT publisher needs this ID to name its topics. Saving a non-Tempest brand in the current settings form clears the ID. In that case use the REST example below.
2. Connect the [Home Assistant MQTT integration](https://www.home-assistant.io/integrations/mqtt/) to your broker and enable discovery. Note the discovery prefix, normally `homeassistant`.
3. In StormDesk, open **Settings → More tools → Home Assistant & MQTT → Publish the station**. Enter the broker address, username, password and matching prefix. Use `mqtts://broker.example:8883` for TLS or `mqtt://192.168.1.10:1883` for plain MQTT on a trusted LAN. Substitute your broker’s address.
4. Choose **Test both**. This saves the connection details and asks the broker to acknowledge a retained `online` message. Read the **broker** result. The separate **Home Assistant** result can report a missing URL if you only publish.
5. Choose **Save changes**. In Home Assistant, find the station device under the MQTT integration. Compare its temperature and update time with the next archived reading.

The broker account needs permission to publish to the station and discovery topics. A successful status test alone cannot confirm discovery permissions. A WebSocket listener (`ws://` or `wss://`) uses the browser publisher, which depends on an open page. Use the MQTT listener for unattended collection.

### The entities

For station ID `4312`, the host sends temperature to `stormdesk/4312/temp`. Its discovery record is `homeassistant/sensor/wd_4312_temp/config` with the default prefix. The host announces 15 measurement sensors and four derived or event sensors. Only available readings generate values.

| Topic suffix | Meaning and units on the broker |
| --- | --- |
| `temp`, `humidity`, `pressure` | °C, percent, hPa |
| `wind_avg`, `wind_gust`, `wind_lull`, `wind_dir` | Three speeds in m/s and direction in degrees |
| `rain`, `day_rain` | Interval amount and daily total in mm |
| `uv`, `solar`, `lux` | UV index, irradiance in W/m², illuminance in lx |
| `battery`, `strikes`, `strike_dist` | Volts, strike count, distance in km |
| `feels_like`, `pressure_trend` | Apparent temperature in °C and a trend based on a pressure reading at least three hours earlier |
| `alert`, `rule` | Alert title and last custom rule title |
| `status` | Connection availability, separate from the sensors. The broker publishes `offline` on unexpected disconnect. |

StormDesk retains sensor messages and repeats discovery every 15 minutes. Archive-based sensors have a 30-minute expiry. The two alert topics have no such timer. Check timestamps before relying on retained values. Changing the dashboard’s units leaves the published units unchanged.

## Blueprints

Open a file below and copy its GitHub URL. In Home Assistant, go to **Settings → Automations & scenes → Blueprints → Import blueprint**. Paste the URL and preview it. After [importing the blueprint](https://www.home-assistant.io/docs/automation/using_blueprints/), select it, choose the station’s MQTT sensor and save an automation. Enter thresholds in the units **Home Assistant** displays.

| Blueprint | What will happen |
| --- | --- |
| [Gust threshold](../blueprints/automation/stormdesk/wind-gust-threshold.yaml) | Runs an action after gusts stay above the threshold for the hold time. An optional second action runs after they stay below it for the same time. |
| [Rain and irrigation](../blueprints/automation/stormdesk/daily-rain-skip-irrigation.yaml) | Checks **day rain** at the scheduled time. Only a value strictly above the threshold skips watering. An equal or unavailable value takes the watering branch. |
| [Critical phone notification](../blueprints/automation/stormdesk/severe-alert-critical-push.yaml) | Requests a high-priority notification on a companion-app phone when the alert sensor changes to a usable, nonempty value. The blueprint does not filter by severity. |

Test both branches with notifications before connecting equipment. For instance, with a 5 mm irrigation threshold, a reading of 5 mm waters and 6 mm skips. If the unavailable case is unsuitable, add a separate availability check before using the automation.

### Alerts

In StormDesk, **Settings → Alerts & sound → Custom alert rules** configures the thresholds and hold times the host checks. The host also checks the official feed for the home location. Notification categories and quiet hours affect delivery.

> [!WARNING]
> **Push delivery → Test push channels** can send a real notification through ntfy, a webhook and the MQTT `alert` topic. An automation listening there can fire during the test. Check what it controls first.

The host can clear `alert` with an empty message when warnings end. A retained title can be old or come from a test. Check the [official warning source](provider-setup.md#forecasts-and-warnings) for current conditions.

## The JSON API

Read `GET /api/v1` from the host’s address. This works independently of MQTT. The host can also advertise `_stormdesk._tcp` over mDNS with `path=/api/v1` and its version.

```sh
curl -fsS http://192.168.1.20:8088/api/v1 |
  jq '{api, units, id: .station.id, time: .current.at, temperature: .current.temp}'
```

Expect `api` to be `1` and `units` to be `si`. The response includes station coordinates and device health. Keep it on a trusted network. The endpoint requires no editor credentials.

- `current` holds the newest usable archive row. Check `at` in Unix seconds. Missing measurements can be `null`, derived fields can be absent and an empty archive returns `current: null`.
- `forecast.days` contains up to five Open-Meteo days, cached for 15 minutes. The forecast can be `null`. This feed is independent of the dashboard’s ten-day view.
- `health` reports source activity and errors. When a value stops changing, check the source’s time and row count.

### One temperature sensor without a broker

Add a [REST integration](https://www.home-assistant.io/integrations/rest/) entry to Home Assistant’s `configuration.yaml`. Replace the host address. If you already have a `rest:` section, append the list item to it. Check the configuration before restarting Home Assistant.

```yaml
rest:
  - resource: "http://192.168.1.20:8088/api/v1"
    scan_interval: 60
    sensor:
      - name: "Garden air temperature"
        device_class: temperature
        state_class: measurement
        unit_of_measurement: "°C"
        availability: >-
          {% set sample = value_json.current | default({}, true) %}
          {{ sample.temp is number and sample.at is number
             and 0 <= as_timestamp(now()) - sample.at <= 1800 }}
        value_template: "{{ value_json.current.temp | default(none) }}"
```

After a poll, compare **Garden air temperature** with the JSON reading. The example marks missing, future or over-30-minute-old observations unavailable. It follows whichever station the host currently collects.

## Reading Home Assistant back

1. Open **Settings → More tools → Home Assistant & MQTT → Read entities back**. Enter your Home Assistant base URL, such as `http://homeassistant.local:8123`, and a [long-lived access token](https://developers.home-assistant.io/docs/api/rest/) from your profile’s **Security** page.
2. Choose **List entities**. This saves the URL and token and requests states through the host. Search for an entity, compare its current value with Home Assistant and tick its box.
3. Select **Save changes**. Reopen **Entities to show** to check the IDs. StormDesk reads state only. Station layouts omit the older entity panel. Use the picker to verify the connection.

The host route normally avoids cross-origin setup. A standalone page or browser fallback can contact Home Assistant directly with the token. Add only the trusted dashboard origin, including its scheme and port, to **CORS allowed origins** in [Home Assistant’s HTTP settings](https://www.home-assistant.io/integrations/http/) if you need this path. A static page also requires manual entry of entity IDs.

**Broker topics to show** uses the WebSocket client and accepts one line per topic, such as `greenhouse/air | Greenhouse | °C`.

## Radar card

Add a [Picture card](https://www.home-assistant.io/dashboards/picture/) and edit its YAML. Replace `KTLX` with your [NWS radar site](https://radar.weather.gov/), then update the description.

```yaml
type: picture
image: "https://radar.weather.gov/ridge/standard/KTLX_0.gif"
alt_text: "Oklahoma City area radar from Twin Lakes"
tap_action:
  action: url
  url_path: "https://app.hookecho.io/?dock=focus"
```

Tap the image to open HookEcho. Check the selected area and scan time there. Changing the radar site in the image URL only changes the Home Assistant card.

## Diagnose a missing device or reading

| Symptom | Next check |
| --- | --- |
| Broker test passes but no device appears | Compare broker addresses and discovery prefixes. Check write access for the discovery topics. |
| MQTT device appears twice after a station change | Look for retained configuration under the previous ID. Have the broker administrator remove only those obsolete records. |
| Some values go unavailable | Check the measurement in the [JSON feed](#the-json-api). A working connection cannot supply fields a sensor omits. |
| TLS connection fails | Check that the broker name matches its certificate and that the host trusts the issuing authority. |
| Entity list fails | Confirm editor access, the Home Assistant address as seen from the host, and the token. A broker password and an API token serve different connections. |

[Station setup](provider-setup.md) · [Host setup](hosting.md)
