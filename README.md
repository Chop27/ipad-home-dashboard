# iPad home dashboard for Home Assistant

**A note before you start.** This started as my own home dashboard and was never meant to be public. People asked me to share it, so I used Claude to remove the hard-coded parts and rewrite much of the code so others can use it. It has rough edges and may not be the best approach, and it hasn't been tested on another home. Use it as a starting point. To adapt it, you can give an AI assistant the card files and describe what you want. Back up first and don't paste passwords or tokens.

![The whole dashboard on a clear night](docs/images/dashboard.png)

A lightweight, iOS-style wall dashboard. Built for iPad, ideally 12.9": top bar, three columns (40/30/30), bottom bar, no page scroll. Plain JavaScript cards, no build step.

Made for tablets, and it works on phones too. On a phone held upright (screens up to 500px wide) the cards stack in one scrolling column, none taller than 410px. Set their order with `phone:` in `dashboard.yaml`, and use `phone_hide_pressure` on the Home card to leave out pressure readings for chosen areas. A phone held sideways gets the iPad layout, which is cramped there.

## Version 1

- **Three styles:** Light, Dark (charcoal) or Weather, picked with the round button left of the clock. Weather is the default and shows the sky background. Light and Dark are flat. Each device remembers its own choice
- **Home:** one box per area, with readings, open doors, plants and switches
- **Power Use:** current, today and month, split by device group
- **Weather, calendar, speaker** cards
- **Game Day:** the next round of each league you follow
- **System:** server, external drive, cabinet sensors, router, speed test, guest Wi-Fi
- A sky background (Weather style) that follows the sun, the weather and the moon phase

[Install guide](INSTALL.md) · [The cards and where their data comes from](CARDS.md)

## Disclaimer

- The look is iOS-style. This project is not affiliated with, endorsed by or sponsored by Apple.
- Match data and team logos come from ESPN and belong to their owners. The ESPN address used here is not a documented or guaranteed API and can change or stop.
- It was built for one home and **has not been tested on any other**. Back up your configuration before you try it, and expect to adjust things.

## Requirements

Home Assistant with areas and labels set up.

**Required**

| Name | Type | Used for |
|---|---|---|
| [PirateWeather](https://github.com/Pirate-Weather/pirate-weather-ha) | integration, HACS (free API key) | weather card and the background's weather. Needs the forecast sensors below |
| [button-card](https://github.com/custom-cards/button-card) | card, HACS | weather, calendar and speaker cards |
| Sun | built-in integration | time of day in the background |

**Optional.** Without one of these, that part stays empty, shows dashes or is left out.

| Name | Type | Used for |
|---|---|---|
| [Team Tracker](https://github.com/vasqued2/ha-teamtracker) | integration, HACS | Game Day |
| Moon | built-in integration | moon in the background |
| A calendar (CalDAV, Google, Local Calendar and so on) | built-in integration | calendar events, through the sensor below |
| A media player | any integration | speaker card |
| Glances | built-in integration, plus the Glances server | System card: CPU, memory, temperature, disk |
| Backup | built-in integration | System card: last backup |
| Speedtest.net | built-in integration (turn polling off) | System card: speed test |
| UPnP/IGD | built-in integration | System card: internet status and live traffic |
| Vodafone Station | built-in integration | System card: router, Wi-Fi, guest network, connected devices |
| [kiosk-mode](https://github.com/NemesisRE/kiosk-mode) | frontend add-on, HACS | hides the header on the tablet |
| [card-mod](https://github.com/thomasloven/lovelace-card-mod) | frontend add-on, HACS | weather card layout |
| Samba NAS and Advanced SSH & Web Terminal | apps | only for the external drive script |

### What I use

None of these brands is required. Any device works if Home Assistant gives you the entity and you label it.

| For | Mine |
|---|---|
| Plugs and power meters | Tapo, Shelly |
| Lights | Shelly, Philips Hue, IKEA Tradfri |
| Temperature sensors | Sonoff, ESP32 |
| Door and window sensors | Aqara, Sonoff |
| Soil moisture | cheap sensors from AliExpress |
| Air conditioning | Midea AC LAN |
| Speaker | Apple HomePod mini |

### PirateWeather sensors

The weather card reads sensors named after your weather entity (`weather.pirateweather` gives `sensor.pirateweather_...`). Enable them in the PirateWeather options:

- hourly 1 to 12: `temperature_Nh`, `icon_Nh`, `wind_speed_Nh`
- daily 0 to 7: `daytime_high_temperature_Nd`, `overnight_low_temperature_Nd`
- `sunrise_0d`, `sunrise_1d`, `sunset_0d`, `sunset_1d`
- `alerts` (optional)

### Calendar sensor

The calendar card reads `sensor.calendar_events`. Add this to `configuration.yaml`. It collects the next five days from every calendar that is visible in Home Assistant.

```yaml
template:
  - trigger:
      - trigger: time_pattern
        minutes: /15
      - trigger: homeassistant
        event: start
      - trigger: time
        at: "00:01:00"
    action:
      - action: calendar.get_events
        target:
          entity_id: "{{ states.calendar | rejectattr('state', 'in', ['unavailable', 'unknown']) | map(attribute='entity_id') | reject('is_hidden_entity') | list }}"
        data:
          duration:
            days: 5
        response_variable: cal_response
      - variables:
          merged: "{{ merge_response(cal_response) | sort(attribute='start') | list }}"
    sensor:
      - name: Calendar Events
        unique_id: calendar_events
        icon: mdi:calendar
        state: "{{ merged | count }}"
        attributes:
          events: "{{ merged }}"
```

### Team Tracker

Add one sensor per league you want, with team `*`. Each one gets its own tab, named after the sensor. A tab is hidden while its league has no matches nearby.

## Setup

Follow the [install guide](INSTALL.md). The settings and labels it refers to are below.

### Settings in `dashboard.yaml`

| Card | Setting | What it is |
|---|---|---|
| Top bar | `alerts` | list of `entity`, `name`, `label`, `icon`, `color` (red, orange, green, blue), `dismiss`. A chip shows while the entity is on. The ones in the file are examples and need your own sensors and helpers |
| Weather | `entity`, `variables` | your weather entity; city name (blank uses your time zone's city), language, colours, sizes |
| Speaker | `entity` | your media player. The buttons control it; the volume bar only shows the level |
| Calendar | `entity` | `sensor.calendar_events` |
| System | `drive_entity` | external drive sensor, see below. Remove the line to hide that section |
| System | `cabinet` | `area` and `name` of a server cabinet with sensors. Remove to hide |
| Layout, on each card entry | `phone` | position in the single column on phones, lowest first |
| Home | `phone_hide_pressure` | list of area IDs (such as `server`, not the area name) whose pressure reading is left out on phones |
| Layout, optional | `weather_entity`, `moon_entity` | only if the automatic choice for the background is wrong |

The top bar shows every person that is not hidden, with the icon set on the person.

### Labels

Create these labels and put them on entities. Rooms are your Home Assistant areas, with their names, icons and order. An area appears once it has something to show.

| Label | Put it on | Used by |
|---|---|---|
| `lights` | lights and switches for lamps | rooms, bottom bar |
| `ac_unit` | air conditioners | rooms |
| `mosquitos` | plugs you want switchable from the dashboard | rooms, bottom bar |
| `on_off_plugs` | other plugs, shown but never switched | bottom bar |
| `room_status` | plugs shown as a status icon in their room | rooms |
| `door` | door, window and fridge contact sensors | rooms |
| `moisture` | plant moisture sensors | rooms |
| `battery` | battery level sensors | bottom bar |
| `thermometer` | room temperature sensor (humidity from the same device is picked up) | rooms, cabinet |
| `humidity` | humidity sensor, when it is a separate device | rooms, cabinet |
| `pressure` | pressure sensor | rooms, cabinet |
| `current_consumption` | power meters in watts | rooms, Power Use |
| `energy_today`, `energy_month` | a meter's daily and monthly energy sensors (optional, see [setting up power](CARDS.md#setting-up-power)) | Power Use |
| `total_room_consumption` | a sensor with a room's total watts | rooms |
| `meter_computer`, `meter_server`, `meter_tv`, `meter_appliance`, `meter_fridge`, `meter_ac`, `meter_vacuum`, `meter_mosqitos` | power meters, to pick the group and colour | Power Use |

`meter_mosqitos` is spelled that way in the code.

Power Use takes Today and Month from sensors labelled `energy_today` and `energy_month`, or finds them by name. See [setting up power](CARDS.md#setting-up-power). `sensor.total_power_consumption` is optional. Without it the card adds up the meters.

## External drive health (optional, read first)

`scripts/drive_health.py` publishes `sensor.external_drive` for a USB drive mounted by the Samba NAS app. It runs inside the Advanced SSH & Web Terminal app and uses `docker exec`, which needs **protection mode off** on that app. That gives the app full control of the host. Skip it if you are not comfortable with that, and remove `drive_entity`.

Set `MOUNT` in the script, check the container name, copy it to `/config/scripts/`, and start it from the app's `init_commands`:

```
nohup python3 -I /homeassistant/scripts/drive_health.py >/dev/null 2>&1 &
```

## Preview the backgrounds

These work with the Weather style. Add to the dashboard address: `?sky=day|night|sunrise|sunset`, `?weather=clear|partly|overcast|rain|snow|storm`, `?moon=full|first-quarter|...`, `?blur=off`.

## Licence

MIT, see [LICENSE](LICENSE). It covers the code and pictures in this repository, not ESPN data or logos or the components listed above.
