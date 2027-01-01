[![StormDesk — a weather station on the prairie beneath a sweeping storm cloud](docs/images/stormdesk.jpg)](https://app.mystormdesk.com/)

<p align="center"><a href="https://app.mystormdesk.com/"><strong>Open StormDesk</strong></a> &nbsp;·&nbsp; <a href="https://github.com/d4vid87/stormdesk/releases/latest"><strong>Download</strong></a> &nbsp;·&nbsp; <a href="docs/README.md"><strong>Field guide</strong></a></p>

# Weather at your place

StormDesk is a free, open-source weather dashboard. Check the wind in your backyard, pick a dry hour for a ride, or see how much rain fell overnight. Start with a town or postcode. Add a personal weather station whenever you like.

[![Console in the Phosphor theme, with a wind compass and an hourly temperature curve that falls from 74°F to 55°F](docs/images/console.webp)](docs/screens.md)

*Station view · Console · Phosphor. All dashboard images in this guide use demo readings.*

## Start here

| What do you have? | Where to begin |
| --- | --- |
| A browser and a place in mind | Open the [web app](https://app.mystormdesk.com/), choose **Find my weather** and select your town. No StormDesk account needed. |
| A weather station | Choose **Bring my station**. [Find your model](docs/provider-setup.md) to see whether it connects through a provider or sends readings to a local host. |
| A computer to leave running | [Set up a host](docs/hosting.md) to collect readings, keep a local archive and serve the dashboard to other screens. |
| A second screen | Open the host’s address directly. Reserve **Join my home** for trusted editors. [Set up a wall display or phone](docs/screens.md#one-station-several-screens). |

## Pick a time to go out

In **Station view**, check when the last reading arrived. With a station connected, select **Wind** or **Rain today** in Console to see what changed. For radar, choose **Radar** to open [HookEcho](https://app.hookecho.io/?dock=focus).

For a longer look, open **All tools → Weather**. In Planner, select a day to see the hours behind the forecast. Thursday’s forecast shows a 70% chance of rain for the day and just 9% at midnight. Select **All hours** before you settle on a time.

[![Thursday selected in Planner, with ten daily temperature ranges at left and hourly chances of rain at right](docs/images/planner.webp)](docs/forecast.md)

[Read the forecast](docs/forecast.md) · [Compare weather models](docs/forecast.md#when-the-models-disagree) · [Check what actually happened](docs/forecast.md#after-the-rain)

## Install StormDesk

[Choose a download](docs/install.md) for Windows, macOS, Linux, Raspberry Pi or Android. For a server, see [Docker and NAS setup](docs/hosting.md#docker-on-linux). On a small or older browser, try [StormDesk Lite](https://app.mystormdesk.com/lite/).

<a id="other-weather-stations"></a>

## Connect your equipment

Find setup steps for [Tempest, Ecowitt, Wittboy, Ambient Weather, Davis, AcuRite and La Crosse](docs/provider-setup.md). You can also [send observations from WeeWX](docs/weewx.md) or [use readings in Home Assistant](docs/homeassistant.md).

## Work on StormDesk

[Run a local preview](CONTRIBUTING.md) · [Technical reference](docs/technical-reference.md) · [Report a problem](SUPPORT.md) · [Security](SECURITY.md) · [Release notes](CHANGELOG.md) · [MIT license](LICENSE)
