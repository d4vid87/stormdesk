[![StormDesk — a shelf cloud sweeping across the plains in black and white](docs/images/stormdesk.jpg)](https://app.mystormdesk.com/)

<p align="center">
  <a href="https://github.com/d4vid87/stormdesk/releases/download/v4.15.4/StormDesk_4.15.4_x64-setup.exe"><img src="docs/downloads/windows.svg" width="141" alt="Download StormDesk for Windows x64 (EXE)"></a>
  <a href="https://github.com/d4vid87/stormdesk/releases/download/v4.15.4/StormDesk_4.15.4_universal.dmg"><img src="docs/downloads/macos.svg" width="141" alt="Download StormDesk for Intel or Apple silicon (DMG)"></a>
  <a href="https://github.com/d4vid87/stormdesk/releases/download/v4.15.4/StormDesk_4.15.4_amd64.AppImage"><img src="docs/downloads/linux.svg" width="141" alt="Download StormDesk for Linux x64 (AppImage)"></a>
  <a href="https://github.com/d4vid87/stormdesk/releases/download/v4.15.4/StormDesk_v4.15.4.apk"><img src="docs/downloads/android.svg" width="141" alt="Download StormDesk for Android (APK)"></a>
</p>

<p align="center">
  <a href="https://github.com/d4vid87/stormdesk/releases/tag/v4.15.4">v4.15.4</a> ·
  <a href="docs/install.md#choose-a-download">All downloads</a> ·
  <a href="docs/hosting.md#docker-on-linux">Docker</a> ·
  <a href="docs/install.md#check-your-download">Verify</a>
</p>

<p align="center">
  <strong><a href="https://app.mystormdesk.com/">Open StormDesk</a> · <a href="https://mystormdesk.com/sample/?layout=console&amp;theme=phosphor">Try demo</a> · <a href="docs/README.md">Docs</a></strong>
</p>

# StormDesk

StormDesk is a free, open-source weather dashboard for your town or personal weather station. Choose a layout in Station view to compare forecasts, watch the wind or check how much rain fell in your backyard. **Radar** opens HookEcho.

[![Try Console in Phosphor. The sample station in Greenville shows 78°F with a southeast wind of 14 mph and gusts of 24 mph.](docs/images/console-phosphor.webp)](https://mystormdesk.com/sample/?layout=console&theme=phosphor)

**Connect a station.** [Open StormDesk](https://app.mystormdesk.com/) and [get your Tempest token](docs/provider-setup.md#tempest). Choose **Paste**, then **Find stations** and select your station. For another brand, choose **Other stations** and [find your device](docs/provider-setup.md).

**Start with a town.** Choose **Use a location** and enter a town or postcode. You can read the forecast without a sensor or a StormDesk account.

**Need a different package?** [Find MSI, Debian, Raspberry Pi and server downloads](docs/install.md#choose-a-download) with step-by-step installation instructions.

## One station, three screens

Keep wind on a phone, comfort on a desk and rain on a kitchen tablet. Each browser remembers its own layout and theme. **Select a screen to try it** with the same fictional afternoon in Greenville, Texas.

<p align="center">
  <a href="https://mystormdesk.com/sample/?layout=wind&amp;theme=sonar"><img src="docs/images/wind-sonar.webp" width="32%" alt="Try Wind in Sonar. The compass shows a southeast wind gusting to 24 mph."></a>
  <a href="https://mystormdesk.com/sample/?layout=comfort&amp;theme=bauhaus"><img src="docs/images/comfort-bauhaus.webp" width="32%" alt="Try Comfort in Bauhaus. It feels like 81°F with 72% humidity."></a>
  <a href="https://mystormdesk.com/sample/?layout=rain&amp;theme=blueprint"><img src="docs/images/rain-blueprint.webp" width="32%" alt="Try Rain in Blueprint. The gauge recorded 0.18 inches today and the forecast peaks at 80% at 8 PM."></a>
</p>

[Try 15 layouts and 15 themes](docs/layouts.md) · [Set up a wall display](docs/screens.md#across-the-room) · [Open Lite for older devices](https://app.mystormdesk.com/lite/)

## Will the rain reach you?

The gauge above shows **0.18 inches since midnight**. The **80% at 8 PM** is a forecast. Choose [Layout → Planner](docs/forecast.md#choose-an-hour) to find a dry stretch. Switch to [Model lab](docs/forecast.md#when-the-models-disagree) to compare forecasts or [Trends](docs/forecast.md#after-the-rain) to check your gauge afterward.

To see how a storm moved through Dallas, select the map below. It opens a **historical replay** from October 20, 2019.

[![Replay the Dallas storm in HookEcho. The KFWS radar scan at 9:28 PM CDT shows a band of storms and warning polygons across the metro area.](https://raw.githubusercontent.com/d4vid87/hookecho/0d0867e7116192ee5c325881a21843c9afc603ee/docs/tour/open-sky.webp)](https://app.hookecho.io/?dock=focus#goto=KFWS,-96.84,32.94,9.33,2019-10-21T02:26:00Z)

[Walk through the Dallas replay](https://github.com/d4vid87/hookecho/blob/main/docs/tour/README.md) · [Read radar and warnings together](docs/technical-reference.md#read-radar-and-warnings-together) · [Test alerts](docs/screens.md#check-alerts-and-sound)

<a id="other-weather-stations"></a>

## Connect your equipment

| What you have | How to get readings into StormDesk |
| --- | --- |
| [WeatherFlow Tempest](docs/provider-setup.md#tempest) | Find your station with a personal token or listen for local broadcasts on a desktop. |
| [Ecowitt, Wittboy or Ambient Weather](docs/provider-setup.md#consoles-that-send-readings) | Point a compatible console at a StormDesk computer on your network. |
| [Davis, La Crosse or Ambient cloud](docs/provider-setup.md#stations-the-host-polls) | Set up the local address or provider account for your model. |
| [AcuRite and other radio sensors](docs/provider-setup.md#radio-example) | Forward readings from a compatible transmitter with rtl_433. |
| [WeeWX](docs/weewx.md) | Forward new archive records to your StormDesk host. |

### Keep a local archive

Leave **one** [desktop, Raspberry Pi or NAS](docs/hosting.md) running. It collects observations while your other screens sleep. Open the host’s address on a second device to [share the same history](docs/screens.md#one-station-several-screens). Use **Layout → Week in review** to see seven days of readings. You can also [publish readings to Home Assistant over MQTT](docs/homeassistant.md) or [back up your station](docs/hosting.md#back-up-each-station).

## Project links

[Quick start](docs/quickstart.md) · [All documentation](docs/README.md) · [Troubleshooting](SUPPORT.md) · [Releases](https://github.com/d4vid87/stormdesk/releases/latest) · [Changelog](CHANGELOG.md)

[Contribute](CONTRIBUTING.md) · [Technical reference](docs/technical-reference.md) · [Report a security issue](SECURITY.md) · [MIT license](LICENSE)
