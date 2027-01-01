# Find a dry window and check the result

[Documentation](README.md) · [Downloads](install.md) · [Get help](../SUPPORT.md)

Suppose you need two dry hours to paint a fence. Thursday has a 70% chance of rain. Is there time to paint before lunch? Walk through the decision using the simulated Fort Worth forecast below. You can follow the same steps for [your town](quickstart.md#use-your-location). The final check uses a station that records rainfall.

## Choose an hour

Open **All tools → Weather** from Station view. Look for the daily forecast with a temperature bar beside each date. If you see Classic, open **Customize desk → Forecast layout → Planner**. Custom header or panel arrangements take priority. **Restore default layout** resets that arrangement, so use it only if you want to give up the custom order.

![Planner with Thursday selected, a range of 49 to 67°F and rain chances by hour](images/planner.webp)

*Select a date on the left to change the hours on the right. On a narrow screen, look below the daily list. The example uses Central Standard Time.*

1. **Compare days.** All the temperature bars share a scale. Thursday ranges from 49 to 67°F. Wednesday has a warmer low of 56°F and shows 0% rain for the day, making it worth checking first.
2. **Select Thursday, December 24.** Confirm the date above the hours. The 70% figure covers the day as a whole. Use the hourly rows to judge a particular time.
3. **Check the gaps.** The first view jumps from 9 AM to noon. Select **All hours** to reveal 10 and 11 AM. When the provider supplies eight hours or fewer, Planner already shows every available hour.
4. **Open an hour** to inspect humidity, wind and gusts. For a project that needs time to dry, check the hours after you expect to finish, too.

| Thursday | Rain chance | Wind | Gusts |
| --- | ---: | ---: | ---: |
| 6 AM | 38% | 7 mph | 18 mph |
| 9 AM | 56% | 10 mph | 12 mph |
| Noon | 68% | 8 mph | 15 mph |
| 3 PM | 69% | 6 mph | 18 mph |

**The decision.** The chance of rain climbs through the morning. Check Wednesday’s hourly rows before committing to Thursday. If you have to wait until later in the week, select Friday and repeat the check. Friday’s daily 60% still leaves the timing open.

If a date has no hourly rows, try a nearer date or return after the forecast updates. Open **Changes & normals** to see how the outlook has shifted. A first visit may have no earlier forecast for comparison.

## When the models disagree

Choose the comparison that matches your question.

**What might happen over the next 24 hours?** In **Station view → Layout → Model lab**, compare the low and high columns. Select a source above **Hourly forecast** to see when it expects temperatures to change. Check for a stale label. An asterisk beside a model means it supplied fewer than 24 hourly temperatures.

[![Model lab with GFS predicting a high of 72°F, HRRR predicting 77°F and Tempest showing a peak rain chance of 25%](images/models.webp)](https://mystormdesk.com/sample/?layout=models&theme=sonar)

*The Fort Worth sample spans 5°F from the lowest to highest prediction. Only Tempest supplies a peak rain probability here. Dashes mean the value is missing. [Try Model lab with another sample](https://mystormdesk.com/sample/?layout=models&theme=sonar).*

**What is the forecast for a particular date?** In **All tools → Weather**, select that date in Planner and open **Compare models**. This comparison covers midnight to midnight at the selected place. The time window usually differs from Model lab’s rolling 24 hours.

<details>
<summary>Why can a daily high be warmer than every hourly forecast?</summary>

With a home Tempest station and the **Automatic** provider, StormDesk can adjust future daily highs and lows separately. For example, a model that repeatedly predicts tomorrow’s high too warm gets a downward correction. The hourly temperatures still come from Tempest.

For each forecast lead, at least three models need 25 matched days each in the past 30 days. Dates with less coverage keep the Tempest range. Today also keeps its original range. Look for **Station-adjusted** beneath the hours to see whether that date qualified.

[How the station adjustment works](technical-reference.md#station-adjusted-blend)

</details>

## As the weather arrives

Open **Radar** in Station view to launch HookEcho, or choose the **Radar** tab under **All tools** for the embedded view. Find your location and check the scan time before starting playback. On a screen showing a still image, [check the radar settings](technical-reference.md#read-radar-and-warnings-together).

A rain probability and a radar scan answer different questions. Use the hourly forecast to pick a time, radar to follow nearby rain and the [alert indicator](screens.md#check-alerts-and-sound) to read any official bulletin for your area.

## After the rain

In **Console**, choose the arrow beside **Rain today**. Select **24h** or **7d** and tap the graph to inspect a reading. For a closer look at your own measurements, return to the home station and open **All tools → History**.

![History showing a high of 78°F and 0.84 inches of rain in the seven days ending December 21](images/history.webp)

*This sample ends on Monday, December 21. Its 0.84 inches fell before the Thursday in Planner. Check the chart dates before drawing a conclusion.*

1. Set **Measurement → Rain** and **Range → Last 7 days**. Find the date you planned around. Expand the keyboard help below the chart for a table of readings.
2. For a comparison, choose **Compare with → Previous period**. A dashed purple line shows the earlier period when readings are available. Choose **No comparison** to return to one period.
3. Check the station’s coverage before recording a total. If it lost power during a shower, the rain gauge may have missed part of the event.

**Missing a day?** On a new Tempest host, leave the host running and check **History → Almanac · all time**. The host starts with recent observations and works backward. For an unexpected gap, [check the upload and repair history](provider-setup.md#archive-repair). For a suspect reading, use [Archive review, notes & reports](technical-reference.md#archive-review-and-sensor-history) to record maintenance or review an exclusion.

[Back up your archive](hosting.md#back-up-each-station) · [Use rain readings in Home Assistant](homeassistant.md)
