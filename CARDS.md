# The cards, and where their data comes from

Nothing about your rooms or devices is typed into the cards. They read Home Assistant's areas, labels and integrations. Labels are explained in the [README](README.md#labels).

## Home (rooms)

![The Home card](docs/images/rooms.png)

One box per Home Assistant area, with the area's name, icon and order. An area appears once it has something to show.

| What you see | Where it comes from |
|---|---|
| Temperature | the area's first available sensor labelled `thermometer` |
| Humidity | the humidity sensor on the same device, or one labelled `humidity` |
| Pressure | the area's sensor labelled `pressure` |
| Watts | **the sum of every sensor labelled `current_consumption` in the area** |
| A/C, light and mosquito buttons | entities labelled `ac_unit`, `lights`, `mosquitos` |
| Door, window, fridge icons | sensors labelled `door`. Orange when open |
| Plant with a percentage | sensors labelled `moisture`. Red below 40% |
| Status icons (computer, server and so on) | plugs labelled `room_status`. Lit above 4 W if the plug has a power meter, otherwise when on |
| Line under the name | what is open, how many devices are on, how many are running |
| Amber room icon | a light, A/C or mosquito plug is on |

**About the room's total power.** The number is added up by the card from the individual meters. You do not need a total sensor. If you have one, label it `total_room_consumption`: tapping the watts then opens its history. Without it, tapping opens history only when the room has a single meter. Do not give a total sensor the `current_consumption` label, or it is counted twice.

Tap a light or mosquito button to switch it, and hold it for details. Tapping an A/C, a sensor or a reading opens its details and switches nothing.

## Top bar

![The top bar](docs/images/top-bar.png)

| What you see | Where it comes from |
|---|---|
| People | every `person` that is not hidden. Name and icon from the person, Home or Away from its state |
| Alert chips | the `alerts` list in the card settings. A chip shows while its entity is `on` |
| Date and clock | the tablet |
| Menu button | hides or shows the Home Assistant sidebar on this device |

Tapping a chip opens the entity. With `dismiss: true` it turns the `input_boolean` off.

The alert sensors are yours to make. For example, a "dishwasher running" sensor from its power meter:

```yaml
template:
  - binary_sensor:
      - name: Dishwasher Running
        state: "{{ states('sensor.dishwasher_power') | float(0) > 2 }}"
        device_class: running
```

## Bottom bar

![The bottom bar](docs/images/bottom-bar.png)

| Pill | Counts | List |
|---|---|---|
| Lights | entities labelled `lights` that are on | tap to switch |
| Smart Plugs | entities labelled `on_off_plugs` or `mosquitos` that are on | only `mosquitos` ones can be switched |
| Batteries | sensors labelled `battery` below 25% | lowest first, tap for history |

## Power Use

![The Power Use card](docs/images/power-use.png)

Lists every sensor labelled `current_consumption` that is using power.

| Tab | Where the numbers come from |
|---|---|
| Current | the meter itself, in watts. The centre shows `sensor.total_power_consumption` if you have it, otherwise the sum |
| Today | the same device's "today" or "daily" energy sensor, or a utility meter `sensor.<name>_daily_energy` |
| Month | the same, with "month" or `sensor.<name>_monthly_energy` |

The ring groups them by label: `meter_computer` and `meter_server` (Computers), `meter_tv` (TVs), `meter_ac` (A/C), `meter_appliance`, `meter_fridge` and `meter_vacuum` (Appliances), everything else (Other).

## Weather

![The weather card](docs/images/weather.png)

| What you see | Where it comes from |
|---|---|
| City | the last part of your time zone, or `city_name` in the settings |
| Current temperature and condition | your weather entity |
| Today's high and low, the daily bars | PirateWeather daily sensors |
| Hourly row, with sunrise and sunset | PirateWeather hourly and sun sensors |
| Warning line | PirateWeather's `alerts` sensor, shown only when there is one |

The [sensor list](README.md#pirateweather-sensors) is in the README. A windy hour (above 20 km/h, no rain) shows the wind icon.

## Calendar

![The calendar card](docs/images/calendar.png)

Shows today's events and the next five days, next to the current month. It reads `sensor.calendar_events`, which you [add once](README.md#calendar-sensor). That sensor collects every calendar that is visible in Home Assistant, so hiding a calendar removes it from the card. All-day events are pink.

## Speaker

![The speaker card](docs/images/speaker.png)

Shows one media player: title, artist, artwork, play state and volume. It displays only. The buttons and the volume bar do not control the player.

## Game Day

![The Game Day card](docs/images/game-day.png)

1. You add one Team Tracker sensor per league, with team `*`.
2. The card reads from those sensors only **which leagues you follow**.
3. The tablet then asks ESPN for that league's matches.

Each league gets a tab while it has matches nearby. It refreshes every 15 minutes, and every minute while a match is on.

## System

![The System card, Server tab](docs/images/system-server.png)

**Server tab**

| Tiles | Where they come from |
|---|---|
| CPU, Memory, Temp, disk | Glances |
| Backup | the Backup integration's last successful automatic backup |
| Updates | how many `update` entities are on |
| External drive: space, health, temperature | the sensor named in `drive_entity`, made by [the drive script](README.md#external-drive-health-optional-read-first) |
| Cabinet: temperature, humidity, pressure | labelled sensors in the area named in `cabinet`, picked as on the Home card |

**Network tab**

| Tiles | Where they come from |
|---|---|
| Internet, live traffic | UPnP/IGD |
| Download, Upload, Speed Test | Speedtest.net. Tapping Speed Test runs one |
| Router CPU and memory, Wi-Fi, Guest | Vodafone Station |
| Connected devices | the Vodafone Station diagnostics, for admin users only |

Only two things here act: the speed test, and the guest Wi-Fi, which asks before it turns on.
