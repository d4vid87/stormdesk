# StormDesk field guide

[Open the dashboard](https://app.mystormdesk.com/) · [Download StormDesk](install.md) · [Project home](../README.md)

**First visit?** Pick **Find my weather**, enter a town or postcode and select a result. Check the place name before reading the forecast. If you already run StormDesk at home, open that host’s address on the new screen to see its station and archive.

## Choose a setup

| I want to… | Start with | How to tell it worked |
| --- | --- | --- |
| Check the weather without hardware | [Browser or Lite](screens.md#start-with-a-place) | Your town appears beside the forecast. |
| Use a backyard sensor | [Station connections](provider-setup.md) | The latest observation time advances with the next report. |
| Keep collecting while my phone sleeps | [A desktop or server host](hosting.md) | History gains readings after you close the phone’s browser. |
| Put a display in the kitchen | [Wall and Pocket](screens.md#one-station-several-screens) | A layout change on the tablet leaves the desktop alone. |
| Plan around wind and rain | [A day in Planner](forecast.md) | The selected day and the hourly detail show the same date. |

[![Wall in the Broadcast theme, with large temperature, clock, wind and rain readings above the hourly outlook](images/wall.webp)](screens.md#one-station-several-screens)

*Station view on a wide display. The readings in these walkthroughs are simulated.*

## Connect another system

- **Receiving observations** — [WeeWX uploads](weewx.md) and [station protocols](provider-setup.md).
- **Using observations elsewhere** — [Home Assistant, MQTT and automation examples](homeassistant.md).
- **Sharing at home** — [Owner, editor and viewer access](technical-reference.md#sharing-a-read-only-dashboard) and [backup and recovery](hosting.md#back-up-each-station).

## Find a fix

For a blank screen or stale readings, follow [the diagnostic steps](../SUPPORT.md). For slow drawing on Linux or a busy wall display, see [desktop performance](desktop-performance.md). For sensitive reports, read [the security policy](../SECURITY.md) before posting.

## Look under the hood

[Technical reference](technical-reference.md) · [Web deployment](web-deployment.md) · [Contributing](../CONTRIBUTING.md) · [Reproduce the screenshots](../scripts/README.md) · [Release history](../CHANGELOG.md)
