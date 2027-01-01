[Field guide](../../docs/README.md) · [StormDesk](../../README.md)

# StormDesk Lite

[Open Lite](https://app.mystormdesk.com/lite/) on a small screen or add `/lite/` to the address of a running host. Lite is a separate page. **Pocket** is a layout within the full dashboard’s Station view.

<p align="center"><img width="300" src="../../docs/images/lite.webp" alt="Lite Today screen with a partly cloudy forecast, wind, humidity and rainfall from a demo station"></p>

## What belongs on each screen

| Tab | What to check |
| --- | --- |
| Today | The source and age of the current observation, warnings, upcoming hours and the next few days. |
| Forecast | Choose hourly or daily detail. Check the date before comparing rain chances. |
| Radar | Open the tab to request a still. Interactive playback depends on browser support. |
| History | Choose 24 hours or seven days. A host archive or Tempest history can supply observations from before the page opened. |
| More | Open the full dashboard for advanced station, archive, automation and access controls. |

## How Lite gets a reading

The [Lite entry point](../../site/lite/lite.js) looks for a host and can use its versioned API. With a hosted browser, a town search supplies a forecast. A connected station can replace available fields with measurements. A missing reading stays unavailable. A genuine zero for wind or rain stays zero.

When you look up a different town, use **Return to my station** to resume the home view. A temporary place has its own history context. Without a longer source, [local history](../../site/lite/history-cache.js) contains the samples the page collected while it was open.

## Browser selection

Some appliance browsers open Lite automatically. Use **Full dashboard** or `/?full=1` to try the full interface. A Chromebook or a browser with little memory can still choose either page. Both pages need connectivity for new forecasts.

[Review a visual change](VISUAL-REFRESH.md) · [Run the checks](VALIDATION.md) · [Connect equipment](../../docs/provider-setup.md)
