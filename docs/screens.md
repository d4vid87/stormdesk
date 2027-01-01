# Set up a screen

[Field guide](README.md) · [StormDesk](../README.md)

## Start with a place

1. Open [StormDesk](https://app.mystormdesk.com/). On the welcome screen select **Find my weather**.
2. Enter a town or postcode and press **Find weather**. Check the region before choosing a result. If there are no matches, try a nearby town.
3. Look for the selected location and a forecast. Until you [connect a station](provider-setup.md), the weather comes from a forecast service. A missing sensor value does not mean zero.

Already set up? Open **Settings → Everyday** to change the location or units. **My station** holds the connection details. If a setting is hard to find, enter part of its name in **Find a setting**. Use **Save changes** for edited preferences.

![Settings home with search and the six categories Everyday, Appearance, Alerts and sound, My station, Radar and More tools](images/settings.webp)

## Find your way around

In **Station view**, **Layout** changes which readings appear and **Theme** changes their appearance. Try **Console** with **Phosphor** to reproduce the [green display on the project page](../README.md). The choices stay on this screen. Reload to check them.

Choose **All tools** for the full **Weather**, **Radar** and **History** tabs. On Weather, **Station view** takes you back. An existing bookmark or customized display may take you directly to one of these views.

## One station, several screens

A [host](hosting.md) is the computer that receives and saves station readings. A screen displays them. Keep the host running, then open the address shown by the host on a second device on the same trusted network. For a guest display, use the host’s `/public` page.

For a trusted editor, open **Settings → More tools → Household access → Pair another device** on the owner screen. On the new screen, select **Join my home**, enter the host address and six-digit code, then select **Pair**. Paired editors can read private settings and administer the host. [Review household access](technical-reference.md#sharing-a-read-only-dashboard).

### Across the room

Choose **Layout → Wall** in Station view. Try **Broadcast** for bright digits against a dark background. Check the size from the doorway, then adjust the browser zoom or the screen’s text size. Leave the display awake and compare the observation time with the host after the next report.

The full dashboard also has a **Wall display** button. This display can open when the dashboard is idle. Under **Settings → Appearance → Display**, look for **Show Wall display after 5 minutes of inactivity**. Moving the pointer or tapping the screen ends an idle session.

### On a phone

<p align="center"><img width="280" src="images/phone.webp" alt="Pocket in the Lagoon theme showing 72 degrees, wind, humidity, pressure and a link to radar on a phone"></p>

Choose **Layout → Pocket** for a quick reading. For up to 12 hours ahead, switch the layout to **Hourly**. If the browser struggles with the full dashboard, open [Lite](https://app.mystormdesk.com/lite/) or append `/lite/` to your host’s address. Use **Full dashboard** to return. [See Lite in action](../design/stormdesk-lite/SPECIFICATION.md).

## Check alerts and sound

Look at the alert status separately from the observation time. An unavailable alert feed tells you nothing about whether a warning exists. Open a bulletin to check its area and expiry. The National Weather Service feed covers US locations.

On an owner or editor screen, check **Settings → Alerts & sound → Notification categories → Severe weather alerts**. Under **Warnings & voice**, select **Read warnings and watches aloud** and press **Enable / Test voice**. Listen on the actual display. Check the device volume and browser sound permission if it stays silent. Keep the dashboard open. See the [technical reference](technical-reference.md) for Linux speech, alert rules and quiet hours.

[Next — follow a day in Planner](forecast.md)
