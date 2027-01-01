# Find a dry window and check the result

[Documentation](README.md) · [Downloads](install.md) · [Get help](../SUPPORT.md)

Suppose you need two hours to move furniture across town. Would you start at 4 PM or 6 PM? Try the [Greenville sample in Planner](https://mystormdesk.com/sample/?layout=planner&theme=field) with **Breezy afternoon**, **°F** and **Tempest** selected. The sample uses fictional readings. You can repeat the check for [your town](quickstart.md#use-your-location).

## Choose an hour

Choose **Layout → Planner**. The **Hourly forecast** shows up to 12 upcoming hours. On a phone, swipe across the strip. Each column pairs an hour and temperature with a precipitation chance.

| Greenville | Temperature | Rain chance |
| --- | ---: | ---: |
| 4 PM | 79°F | 10% |
| 5 PM | 78°F | 15% |
| 6 PM | 76°F | 30% |
| 7 PM | 72°F | 65% |
| 8 PM | 70°F | 80% |

**Start at 4 PM.** Both early hours have lower chances than the later pair. Leave some time to unload before 7 PM, when the chance rises to 65%. Even a 10% chance leaves room for rain.

Planning further ahead? Scroll to **10-day outlook**. The bars put each day’s low and high on the same scale. Use the daily rain chance to shortlist a date. Check again when the time you need comes into the hourly strip. A missing day or a dash means the forecast lacks that value.

## When the models disagree

Choose **Layout → Model lab**. The table covers the next 24 hours. For each model, **Peak rain** is the highest available hourly probability in that window. Two forecasts can have similar peaks at different times.

[![Model lab showing Tempest's hourly forecast and the 24-hour ranges for Tempest, GFS, ECMWF and ICON](images/models-copper.webp)](https://mystormdesk.com/sample/?layout=models&theme=copper)

*The four Greenville forecasts put peak rain chances between 65% and 85%. [Try the comparison](https://mystormdesk.com/sample/?layout=models&theme=copper) and check whether each model favors an early start.*

1. Select another source beside **Hourly forecast**. Compare 4 PM and 5 PM with the same hours in the first forecast. In the sample, ECMWF gives 15% and 20% for those hours.
2. Check the source and any **Update delayed** message. An asterisk beside a model means it supplied fewer than 24 hourly temperatures. **Comparison models unavailable** means only one source or none is available.
3. Switch to **Layout → Classic** to see the hourly strip, daily ranges, model table and recent station history together. Check the source name on the outlook after switching models. Some feeds have gaps in their daily coverage.

<details>
<summary>Why can a daily high be warmer than the hourly temperatures?</summary>

A 12-hour strip can miss the warmest part of a calendar day. With a home Tempest station and the **Automatic** provider, StormDesk can also adjust future daily highs and lows separately. The hourly temperatures still come from Tempest.

For each forecast lead, at least three models need 25 matched days each in the past 30 days. Dates with less coverage keep the Tempest range. Today also keeps its original range.

[How the station adjustment works](technical-reference.md#station-adjusted-blend)

</details>

## As the weather arrives

Choose **Radar** in the Station header to open HookEcho. Find the location and check the scan time before starting playback. Return to StormDesk and open the [alert indicator](screens.md#check-alerts-and-sound) to read any official bulletin for the area.

For a quick comparison, choose **Layout → Rain**. Check the labels above the two numbers.

[![Rain showing 0.18 inches since midnight and an 80% forecast peak at 8 PM](images/rain-blueprint.webp)](https://mystormdesk.com/sample/?layout=rain&theme=blueprint)

*In the Greenville sample the gauge already recorded 0.18 inches today. The 80% chance at 8 PM is still a forecast. A place without a sensor can show the forecast chance while the gauge reads “—”.*

## After the rain

Use a connected station for this check. If you were viewing a saved place, open **Settings → Everyday → Weather location** and select the home icon to return to your station.

1. In **Rain** or **Console**, choose the arrow beside **Rain today**. Or choose **Layout → Trends** and select **Rain** in the **History** chart.
2. Choose **24h** for 30-minute rain totals or **7d** for three-hour totals. Move across the graph or focus the slider and press the arrow keys. Each label gives the end of the interval. To check 4–6 PM in the 24-hour view, inspect the bars around those times.
3. Check **Recorded** and **Partial**. The total covers the selected rolling window. **Rain today** starts at midnight, so the values can differ. Missing intervals can also lower the total.

For wind and temperature, the graph shows averages over each interval. A brief gust can exceed every value on the graph. For individual readings, an owner or paired editor can export **Settings → More tools → Data & backups → History CSV** from the host.

**Missing a day?** Leave a new Tempest host running while it collects recent days and works backward. [Check the source and archive](provider-setup.md#archive-repair) if a gap persists.

[Back up your archive](hosting.md#back-up-each-station) · [Use rain readings in Home Assistant](homeassistant.md)
