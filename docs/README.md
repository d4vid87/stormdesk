# StormDesk documentation

[Open StormDesk](https://app.mystormdesk.com/) · [Downloads](install.md) · [Troubleshooting](../SUPPORT.md) · [Project home](../README.md)

**First visit?** [Try a sample station](quickstart.md#try-the-sample) to see the difference between calm wind and a missing sensor. Or go straight to [your town](quickstart.md#use-your-location) or [your weather station](quickstart.md#connect-a-station).

[![Try Wall in Broadcast. A simulated weather display with a large clock, temperature, wind and rain above an hourly forecast.](images/wall.webp)](https://mystormdesk.com/sample/?layout=wall&theme=broadcast)

*Wall with the Broadcast theme. [Try all 15 layouts](layouts.md) using sample data.*

## Choose a setup

| Start here | Then |
| --- | --- |
| [Browser, phone or Lite](install.md#open-in-a-browser) | [Set your place and units](quickstart.md#use-your-location) |
| [Windows](install.md#windows), [macOS](install.md#macos) or [Linux](install.md#linux-appimage) | [Connect a station and check its first reading](provider-setup.md) |
| [Android or Fire tablet](install.md#android-and-fire-tablets) | [Set up a wall display](screens.md#across-the-room) |
| [Raspberry Pi](install.md#debian-ubuntu-and-raspberry-pi-os) or [Linux server](install.md#run-without-a-desktop-window) | [Run a collector without a desktop window](hosting.md#run-without-a-desktop) |
| [Docker](hosting.md#docker-on-linux) or [Synology NAS](hosting.md#synology-with-portainer-or-dockhand) | [Open the owner screen](hosting.md#open-the-owner-screen) and [check the host](hosting.md#check-the-installation) |

## Read the weather

- **Plan an afternoon.** [Find two dry hours](forecast.md#choose-an-hour), [compare models](forecast.md#when-the-models-disagree) and [check the rain gauge afterward](forecast.md#after-the-rain).
- **Follow a storm.** [Choose a radar site](technical-reference.md#read-radar-and-warnings-together), [configure warnings](provider-setup.md#forecasts-and-warnings) and [test sound and alerts](screens.md#check-alerts-and-sound).
- **Look back.** [Review sensor history](technical-reference.md#archive-review-and-sensor-history), [repair a gap](provider-setup.md#archive-repair) and [back up the archive](hosting.md#back-up-each-station).

## Connect another system

| System | Guide |
| --- | --- |
| Weather station or radio sensor | [Tempest](provider-setup.md#tempest) · [Console uploads](provider-setup.md#consoles-that-send-readings) · [Local and cloud polling](provider-setup.md#stations-the-host-polls) · [rtl_433](provider-setup.md#radio-example) |
| WeeWX | [Forward new observations](weewx.md) · [Import past readings](weewx.md#bring-over-past-readings) |
| Home Assistant | [Publish over MQTT](homeassistant.md) · [Automation blueprints](homeassistant.md#blueprints) · [JSON API](homeassistant.md#the-json-api) |
| Extra sensors and feeds | [PurpleAir](provider-setup.md#local-purpleair) · [River, pollen and camera](provider-setup.md#river-pollen-and-camera) |
| Another display or station | [Share a dashboard](screens.md#one-station-several-screens) · [Manage several stations](hosting.md#manage-more-than-one-station) |

## Find a fix

[Blank window](desktop-performance.md#recover-a-blank-window) · [Old readings](../SUPPORT.md#the-weather-looks-old) · [Missing history](../SUPPORT.md#history-is-missing) · [Updates and recovery](install.md#updates-and-recovery) · [Get help](../SUPPORT.md)

## Look under the hood

[Contribute](../CONTRIBUTING.md) · [Technical reference](technical-reference.md) · [Web deployment](web-deployment.md) · [Reproduce screenshots](../scripts/README.md) · [Security](../SECURITY.md) · [Release history](../CHANGELOG.md)
