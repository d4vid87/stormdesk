# Follow a day from forecast to rainfall

[Field guide](README.md) · [StormDesk](../README.md)

Suppose you have a free afternoon on Thursday and an outdoor job that needs two dry hours. Here's how to read the forecast, compare alternatives and check the result. The dates and measurements in this walkthrough come from a simulated Fort Worth station.

## Choose an hour

From **Station view**, open **All tools → Weather**. To switch from Classic, select **Customize desk → Forecast layout → Planner**. A custom header or panel arrangement takes precedence. Only use **Restore default layout** if you are willing to reset that arrangement.

![Planner for December 24 with chances of rain rising from 38% at 6 AM to 68% at noon and 69% at 3 PM](images/planner.webp)

1. Find Thursday in the ten-day list. Its yellow bar spans **49–67°F**. All ten bars share one scale, so you can see at a glance which mornings will be coldest.
2. Select the row. Check the date above the hours. The **70%** beside the storm icon applies to the day. It can't tell you whether the afternoon will be dry.
3. Read down the hours. In this example the chance is **68% at noon** and **69% at 3 PM**. Choose **All hours** to check the gap and look at gusts as well as steady wind.
4. Compare Friday before making the call. To check whether the forecast has shifted since your last visit, open **Changes & normals**. A first visit may have no saved forecast to compare.

## When the models disagree

Open **Station view → Layout → Model lab**. Compare the time window and units first. In the example, the next 24 hours have highs ranging from 72°F to 77°F. A dash means that value is missing. It says nothing about the likelihood of rain.

![Model lab in Sonar with six forecast sources and their high, low and peak rain columns](images/models.webp)

Planner’s **Compare models** shows more detail about the daily forecast. With a home Tempest station and **Automatic** selected, StormDesk can adjust future daily highs and lows using your observations. A model that repeatedly runs too warm for tomorrow’s high can get a downward correction. Its overnight low gets a separate correction.

At least three models need 25 matched days each in the last 30. Until then, expect the Tempest range. The hourly values still come from Tempest, so the warmest hour may differ from the daily high. [How the calculation works](technical-reference.md#station-adjusted-blend)

## As the weather arrives

Select **Radar** in Station view to open HookEcho. In **All tools**, the **Radar** tab offers playback. Check the frame time and location before interpreting movement. Use the alert indicator to read the issuing agency’s bulletin and check the affected area.

## After the rain

On a connected station, the arrow beside **Rain today** in Console opens the rain graph. Compare **24h** and **7d**. Tap the graph to inspect a reading. For the weekly summary, open **All tools → History**. For a longer record, open **Almanac · all time** there.

![History reports 0.84 inches over seven days alongside temperature, wind and pressure charts](images/history.webp)

This week ends December 21, before the Thursday forecast. Its total is **0.84 in**. To check the forecast, wait for Thursday’s readings and inspect that date. Before using a total in a report, check for gaps. A station that lost power for an hour may have missed the heaviest shower.

- **New Tempest host** — leave the computer running. **History → Almanac · all time** shows progress as the host works backward from recent readings.
- **Unexpected gap** — compare the station’s reporting times with the host’s. [Check the connection and repair history](provider-setup.md#archive-repair).
- **Questionable reading** — use [Archive review, notes & reports](technical-reference.md#archive-review-and-sensor-history) to document maintenance or exclude a suspect interval.

[Back up the archive](hosting.md#back-up-each-station) · [Use rain readings in Home Assistant](homeassistant.md)
