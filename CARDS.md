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

### Setting up your rooms

1. Go to **Settings > Areas** and create one area for each room. Give each an icon (without one you get a house).
2. Drag the areas into the order you want. The card shows them in that order. Floors are ignored.
3. Give each device an area. All its entities follow, unless you set a different area on one of them.
4. Add the [labels](README.md#labels) to the entities. A temperature or humidity sensor must also be that kind of sensor in Home Assistant.

A room appears as soon as it has a reading, a button, a sensor or a status icon. The `battery` and `on_off_plugs` labels alone do not count. To leave something off the card, hide the entity or remove its label.

## Top bar

![The top bar](docs/images/top-bar.png)

| What you see | Where it comes from |
|---|---|
| People | every `person` that is not hidden. Name and icon from the person, Home or Away from its state |
| Alert chips | the `alerts` list in the card settings. A chip shows while its entity is `on` |
| Date and clock | the tablet |
| Menu button | hides or shows the Home Assistant sidebar on this device |
| Style button | Light, Dark or Weather (the sky backgrounds, the default). Each device remembers its own choice. Light uses the icons in `weather_icons/default-light` |

Tapping a chip opens the entity. With `dismiss: true` it turns the `input_boolean` off.

The alert sensors are yours to make. The two recipes below match the chips already in `dashboard.yaml`. Delete the chips you do not want.

### Dishwasher and washing machine alerts

These need only a smart plug that measures power.

| Chip | When it shows |
|---|---|
| Running | the machine draws more than 2 W for 30 seconds. It stays until the power has been low for 15 minutes, so pauses in a cycle do not end it |
| Finished | 5 minutes after Running ends. It stays until you tap it |

1. In **Settings > Devices & services > Helpers**, create two **Toggle** helpers named `Dishwasher finished` and `Washing machine finished`.
2. Add this to `configuration.yaml`, with your own power sensors. If you already have a `template:` key, add only the lines under it.

```yaml
template:
  - binary_sensor:
      - name: Dishwasher Running
        state: "{{ states('sensor.dishwasher_power') | float(0) > 2 }}"
        device_class: running
        delay_on:
          seconds: 30
        delay_off:
          minutes: 15
      - name: Washing Machine Running
        state: "{{ states('sensor.washing_machine_power') | float(0) > 2 }}"
        device_class: running
        delay_on:
          seconds: 30
        delay_off:
          minutes: 15
```

3. Create an automation for each machine. In **Settings > Automations & scenes**, create a new automation, choose **Edit in YAML** from the three-dot menu, and paste this. For the washing machine, replace `dishwasher` with `washing_machine`.

```yaml
alias: Dishwasher finished
triggers:
  - trigger: state
    entity_id: binary_sensor.dishwasher_running
    from: "on"
    to: "off"
    for:
      minutes: 5
actions:
  - action: input_boolean.turn_on
    target:
      entity_id: input_boolean.dishwasher_finished
```

To get a phone notification too, add a second action that calls your `notify.mobile_app_...` service.

### Watering reminder

Any soil moisture sensor works. I use cheap ones from AliExpress. Put the `moisture` label on each, and it also shows on the Home card.

1. Create a **Toggle** helper named `Plants watered`. Despite the name, **on means a plant needs water**, and that is when the chip shows.
2. Add this sensor to `configuration.yaml`. It checks every sensor labelled `moisture`, so there are no plant names to type. `configuration.yaml` can have only one `template:` key, so if you have one already (from the calendar sensor or the step above), leave that line out and add the rest under it.

```yaml
template:
  - binary_sensor:
      - name: Plants Need Watering
        state: "{{ label_entities('moisture') | map('states') | map('float', 100) | select('lt', 50) | list | count > 0 }}"
        device_class: moisture
```

3. Create these two automations, the same way as above.

```yaml
alias: Plants need water
triggers:
  - trigger: state
    entity_id: binary_sensor.plants_need_watering
    to: "on"
    for:
      minutes: 30
actions:
  - action: input_boolean.turn_on
    target:
      entity_id: input_boolean.plants_watered
```

```yaml
alias: Plants watered
triggers:
  - trigger: state
    entity_id: binary_sensor.plants_need_watering
    to: "off"
    for:
      hours: 2
actions:
  - action: input_boolean.turn_off
    target:
      entity_id: input_boolean.plants_watered
```

Good to know:

- The reminder starts below 50% moisture. The Home card turns a plant red below 40%. Change the `50` if you want them to match.
- If you tap the chip while a plant is still dry, you are not reminded again until the plants have recovered and dried out once more.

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
| Today | an energy sensor labelled `energy_today`. Without the label: the same device's "today" or "daily" sensor, or a utility meter `sensor.<name>_daily_energy` |
| Month | the same, with `energy_month`, "month" or `sensor.<name>_monthly_energy` |

The ring groups them by label: `meter_computer` and `meter_server` (Computers), `meter_tv` (TVs), `meter_ac` (A/C), `meter_appliance`, `meter_fridge` and `meter_vacuum` (Appliances), everything else (Other).

### Setting up power

Label each power meter (in watts) `current_consumption`, give it an area, and add one `meter_` label to choose its group. The room totals and the Current tab then work. You need no helpers.

**Today and Month tabs.** If your plug already has "today" and "month" energy sensors, you are done. If its sensors are named differently, for example in another language, label them `energy_today` and `energy_month`.

Some devices, such as Shelly plugs, have no daily or monthly sensors. Create them as helpers in **Settings > Devices & services > Helpers**. The example is for a meter called `sensor.fridge_power`.

1. Only if the plug has no energy (kWh) sensor: create an **Integral** helper. Input: the power sensor. Method: left. Metric prefix: k. Time unit: hours.
2. Create a **Utility Meter** helper named `Fridge daily energy`. Input: the energy sensor. Reset cycle: daily.
3. Create another named `Fridge monthly energy` with a monthly cycle.
4. Label the first `energy_today` and the second `energy_month`.

**How a helper is matched to its meter.** If Home Assistant lists the helper under the plug's device, the label is enough. If the helper stands on its own, its entity ID must also start with the meter's name (`sensor.fridge_...` for `sensor.fridge_power`). Naming it as above does that.

**Optional: history of a room's total.** To open a graph when you tap a room's watts, create a **Template** helper of type **Sensor**, for example `Kitchen Current Consumption`, with this state:

```
{{ label_entities('current_consumption') | select('in', area_entities('Kitchen')) | map('states') | map('float', 0) | sum }}
```

Set the unit to `W`, device class Power, state class Measurement. Then give it the label `total_room_consumption` and the area Kitchen. Do not label it `current_consumption`.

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

Shows one media player: title, artist, artwork, play state and volume. Previous, play or pause, next, volume down and volume up control the player. The volume bar only shows the level.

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
