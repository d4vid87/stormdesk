# Set up a phone, desktop or wall display

[Documentation](README.md) · [Downloads](install.md) · [Get help](../SUPPORT.md)

[Wall display](#across-the-room) · [Phone and Lite](#on-a-phone) · [Share a station](#one-station-several-screens) · [Test alerts](#check-alerts-and-sound)

## Start with a place

Open [StormDesk](https://app.mystormdesk.com/) and choose **Use a location**. Enter your town or postcode, press **Find weather** and select the right region. If you have a sensor or want to try sample data, [choose a starting point](quickstart.md).

## Find your way around

**Station view** is the starting screen after setup. **Layout** changes the information you see. **Theme** changes its colors and type. Use the links below to try each combination with sample readings, then choose the same settings on your own screen.

Open **Settings → Appearance** to preview all 15 themes. **Save changes** applies your choice to Station, Settings, radar controls and in-app notices on this screen. **Close** discards a preview. The layout and theme controls at the top of Station still apply immediately.

Use **Find a setting** to jump to a submenu. On a phone, tap **All settings** to return to the list. To turn forecast banners on or off, search for **Forecast changes** and select **Notification categories**. The switch applies immediately.

| Try a layout | What to look for |
| --- | --- |
| [Console · Phosphor](https://mystormdesk.com/sample/?layout=console&theme=phosphor) | Check current conditions, then open the arrow beside Wind or Rain today for a chart. |
| [Wall · Broadcast](https://mystormdesk.com/sample/?layout=wall&theme=broadcast) | Read the temperature, wind and rain from across a room. |
| [Pocket · Lagoon](https://mystormdesk.com/sample/?layout=pocket&theme=lagoon) | Check gusts and rain without scrolling through a forecast. |
| [Hourly · Alpine](https://mystormdesk.com/sample/?layout=hourly&theme=alpine) | Compare up to 12 upcoming hours. |
| [Model lab · Sonar](https://mystormdesk.com/sample/?layout=models&theme=sonar) | Compare the next 24 hours across available forecasts. |

[Try all 15 layouts and themes](layouts.md), including Nightstand, Storm watch and Week in review.

**Looking for the old tabs?** StormDesk opens in Station view. Old bookmarks such as `#desk`, `#data` and `#lab` return to `#station`. Use the controls at the top of the screen.

| To see | Choose |
| --- | --- |
| Hourly and daily forecasts together | **Layout → Planner** |
| Weather, models and a recent history chart | **Layout → Classic** |
| Temperature, rain or wind from the last day or week | **Layout → Trends**, then **24h** or **7d** |
| A radar map | **Radar** opens HookEcho in a new browser tab. In the native app, select **Back to Station** to close the radar panel. |
| Your location, station or alert preferences | **Settings** on an owner or paired editor screen |

### Across the room

1. In **Station view**, select **Layout → Wall** and **Theme → Broadcast**. Check the digits from the doorway and adjust browser zoom until the wind and rain fit.
2. Reload on that device. Confirm the layout returns and the observation time advances after the next station report.
3. For a dedicated display, check the device’s sleep settings. If updates become sluggish, [check the refresh settings](desktop-performance.md#motion-eco-mode-and-pacing).

![Wall layout with large temperature, wind compass and rain total above a row of hourly forecasts](images/wall.webp)

*Wall with the Broadcast theme. The compass shows where the wind comes from. Check the gust below it for a stronger burst.*

For a bedside clock, try **Layout → Nightstand**. Return to **Wall** when you want the hourly forecast in view again. Each browser remembers the last layout you chose.

### On a phone

<p align="center">
  <img src="images/phone.webp" width="42%" alt="Pocket layout with the clock, current conditions and six compact readings">
  <img src="images/lite.webp" width="42%" alt="Lite Today page with a forecast, wind, humidity, rain and five navigation tabs">
</p>

*Pocket on the left puts the current readings below the clock. Lite on the right has five tabs along the bottom.*

- **Pocket** keeps the Station controls and **Radar** link. Switch **Layout** to **Hourly** for the rest of the afternoon or **Ten day** for a longer view.
- **[Lite](https://app.mystormdesk.com/lite/)** gives older browsers a simpler interface with Today, Forecast, Radar, History and More. To use your own host, append `/lite/` to its address. Tap **Station** to return to Station view. If the appliance keeps reopening Lite, try `/?full=1` at the host root. [Explore Lite](../design/stormdesk-lite/SPECIFICATION.md).

## One station, several screens

The [host](hosting.md) receives and stores readings. Keep it running. On another device on the same trusted network, open the address in the desktop window title. Check the station name and observation time against the host before choosing a layout. Each browser can keep a different layout and theme.

| Who uses the screen? | How to connect |
| --- | --- |
| Someone checking the weather | Open the host’s ordinary address in an unpaired browser. With the default permissions, viewers can read weather and history while Settings stays hidden. |
| Visitors using a shared tablet | Use a separate, unpaired browser profile and open `/public` on the host. Choose **Radar** to open HookEcho. Opening a public page leaves any existing editor session in that browser intact. |
| Someone who manages the host | Pair a trusted editor using the steps below. Editors can read private settings, change configuration and restore backups. |

### Pair an editor

1. On the owner screen, select **Settings → More tools → Household access → Pair another device**.
2. On the new device, open the host’s ordinary address and find **Viewer mode**. If **Connect your Tempest** appears, choose **Join my home**. The guest page at `/public` hides the pairing form.
3. Enter the host address, six-digit code and a device name. Select **Pair** within ten minutes. The code works once.
4. On the owner screen, check **Paired devices**. You can revoke the device there. On an older host, [check the legacy access setting](technical-reference.md#sharing-a-read-only-dashboard) before sharing.

## Check alerts and sound

Open the alert indicator to check its last update, area and expiration. The observation time and alert feed update separately. **Update failed** means StormDesk could not verify the current warnings. Check your official weather service directly. The app supports NWS for the US and ECCC for Canada.

On the owner or editor screen, open **Settings → Alerts & sound**. Check **Notification categories → Severe weather alerts** and **Warnings & voice → Read warnings and watches aloud**. Press **Enable / Test voice** on the device you want to hear, then save. Keep the dashboard open. If the test is silent, check the device volume, browser sound permission and [voice settings](technical-reference.md#quiet-hours-and-speech).

![Alerts and sound settings with Forecast changes under Notification categories](images/settings.webp)

*Search for “voice” to jump to Warnings & voice. Voice actions and notification switches take effect immediately. Select Save changes to keep other edits.*

[Compare forecasts](forecast.md#when-the-models-disagree) · [Check a station feed](provider-setup.md#check-the-first-reading) · [Troubleshoot a blank display](desktop-performance.md#recover-a-blank-window)
