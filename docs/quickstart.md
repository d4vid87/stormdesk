# Your first weather dashboard

[Documentation](README.md) · [Downloads](install.md) · [Get help](../SUPPORT.md)

Choose [a sample station](#try-the-sample), [your town](#use-your-location) or [your own equipment](#connect-a-station). If you already have a StormDesk computer at home, [open its address on your new screen](screens.md#one-station-several-screens) to see the same readings and history.

## Try the sample

[Open the interactive Console](https://mystormdesk.com/sample/?layout=console&theme=phosphor). The sample uses fictional weather and alerts. You can change the conditions without connecting a device or changing your dashboard.

1. Under **Sample data**, choose **Breezy afternoon**. With **°F** selected, look for a southeast wind of **14 mph** and gusts of **24 mph**. Select the arrow beside **Wind** and move across the chart to inspect earlier readings.
2. Switch to **Calm wind**. The station has measured zero wind. Now try **Missing sensors**. A dash means the station has no value to show.
3. Choose **Delayed feeds**. The last reading is 12 minutes old, and **Update failed** appears on the alert control. Open it to see when the alert feed last checked in.

Like this layout? In the live app, choose **Layout → Console** and **Theme → Phosphor** to recreate it.

## Use your location

1. [Open StormDesk](https://app.mystormdesk.com/) and select **Use a location** below the Tempest setup. A forecast works without a StormDesk account or a sensor.
2. Enter a town or postcode, select **Find weather**, then choose the matching region in the results. If the list is empty, try the nearest larger town.
3. Look for **Your weather is ready**. The **Station reading** step says **not required** because you chose a place. If the forecast fails to load, select **Retry weather check**. Choose **Open Station view** to continue.
4. When Station view opens, check the place name above the temperature. **Estimate** identifies conditions from a forecast service. Read across **Hourly forecast** to find the next temperature change. Choose **Layout → Planner** to see the hourly and daily forecasts together.

**Already past setup?** Open **Settings → Everyday → Weather location** to change places. Use **Region & units** for the clock and measurement system, then choose **Save changes**. Use **°F** or **°C** in the Station header to change units on this screen only.

## Connect a station

The first screen is **Connect your Tempest**. For another brand, choose **Other stations** and select your model. If you started with a town or chose **Explore without setup**, open **Settings → My station**.

| Where your readings come from | First step |
| --- | --- |
| [Tempest](provider-setup.md#tempest) | Choose **Open Tempest settings** to get a personal use token. Copy it, return to StormDesk and choose **Paste**. Select **Find stations**, choose your station and select **Open Station view**. |
| [A console that sends readings](provider-setup.md#consoles-that-send-readings) | Run a [desktop or server host](hosting.md) on your network. Choose the brand and town, then configure the console to upload to that host. The public web app cannot receive those uploads. |
| [A device StormDesk polls](provider-setup.md#stations-the-host-polls) | Check the address or provider credentials for your model. For WeatherLink Live, try **Find console** on the host. |
| [WeeWX](weewx.md) | Set up the StormDesk receiver, then configure WeeWX to forward the observations. |

**Check the next reading.** Compare the displayed station name, observation time and temperature with your console. The clock keeps ticking even if the feed stops. Wait for the observation time to advance after a report. Then choose **Layout → Trends** and select **Temp** and **24h** for recent measurements.

If **Station reading** says **needs attention**, [check the connection](provider-setup.md#check-the-first-reading). If a temperature arrived but **Local forecast** failed, check the location and internet connection before changing the sensor setup.

![Console showing the observation time, temperature, wind and rain above the hourly forecast](images/console.webp)

*Fort Worth demo readings. The large clock shows the time of day. The smaller time in the header tells you when the station reported.*

## What would you like to do next?

[Choose a phone or wall layout](screens.md) · [Plan a dry afternoon](forecast.md) · [Save readings around the clock](hosting.md) · [Connect Home Assistant](homeassistant.md)
