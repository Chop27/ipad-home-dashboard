# Install guide

Step by step, from a working Home Assistant to the dashboard on your tablet. Read the [disclaimer](README.md#disclaimer) first, and take a backup.

## 1. Add the components

The full list, with what is required and what is optional, is under [Requirements](README.md#requirements).

In HACS, install **button-card**, **PirateWeather**, and if you want them **card-mod**, **kiosk-mode** and **Team Tracker**. Restart Home Assistant when HACS asks.

In Settings > Devices & services, add:

- **Sun** (usually already there) and **Moon**
- **PirateWeather**, with your API key. In its options, turn on the [forecast sensors](README.md#pirateweather-sensors)
- Optional, for the System card: **Glances**, **Backup**, **Speedtest.net**, **UPnP/IGD**, **Vodafone Station**

## 2. Copy the files

Copy the two folders inside `www` into `/config/www/`, so you end up with:

```
/config/www/ipad/            the cards and backgrounds
/config/www/weather_icons/   the weather icons (default, and default-light for the Light style)
```

The Samba share or the File editor app both work. If `/config/www` did not exist before, restart Home Assistant once.

## 3. Add the resources

Turn on advanced mode in your user profile if the menu below is missing. Then go to Settings > Dashboards > three-dot menu > Resources, and add these seven as **JavaScript module**:

```
/local/ipad/layout.js
/local/ipad/top-bar.js
/local/ipad/bottom-bar.js
/local/ipad/rooms-card.js
/local/ipad/consumers-card.js
/local/ipad/sports-card.js
/local/ipad/health-card.js
```

## 4. Add the calendar sensor

Add the [calendar block](README.md#calendar-sensor) to `configuration.yaml` and restart. If your file already has a `template:` key, add only the list item under it.

## 5. Create the dashboard

1. Settings > Dashboards > Add dashboard > New dashboard from scratch.
2. Open it, choose the pencil, then three-dot menu > Raw configuration editor.
3. Replace everything with the contents of `dashboard.yaml` and save.

## 6. Make it yours

In the same editor, change the [settings](README.md#settings-in-dashboardyaml):

- the top bar `alerts`, or delete them. To build them, see [appliance alerts](CARDS.md#dishwasher-and-washing-machine-alerts) and the [watering reminder](CARDS.md#watering-reminder)
- `weather.pirateweather` and `media_player.living_room`, if yours have other names
- `drive_entity` and `cabinet`, or delete those lines

Then add one Team Tracker sensor per league, with team `*`.

## 7. Label your devices

1. Settings > Areas: create your rooms, give each an icon, and drag them into the order you want.
2. Settings > Labels: create the [labels](README.md#labels).
3. Settings > Devices & services > Entities: select entities, then add labels and areas.

More detail: [setting up your rooms](CARDS.md#setting-up-your-rooms) and [setting up power](CARDS.md#setting-up-power).

For the Power Use **Today** and **Month** tabs, label each meter's daily energy sensor `energy_today` and its monthly one `energy_month`. If your plugs have none, as with Shelly, [create them as helpers first](CARDS.md#setting-up-power).

Start with one room: give a lamp the `lights` label and a temperature sensor the `thermometer` label. The room appears on the dashboard by itself.

## 8. Set up the tablet

- Open the dashboard in the Home Assistant app or Safari, in landscape.
- kiosk-mode hides the header on screens up to 1400 px wide. Add `?disable_km` to the address to get it back.
- To keep the screen on, set Auto-Lock to Never in iPad Settings, and keep it plugged in.

## If something is wrong

| What you see | What to check |
|---|---|
| "Custom element doesn't exist" | The resource address in step 3, then reload the page without cache |
| Weather card is empty or says sensors were not found | The PirateWeather forecast sensors are enabled |
| No rooms | Entities need both a label and an area |
| Calendar says no events | `sensor.calendar_events` exists, and your calendars are not hidden |
| System card shows dashes | That integration is not installed, or you are not an admin (router device list) |
| Game Day says to add a league | A Team Tracker sensor with team `*` |
| Old version still showing after an update | Add `?v=2` to the end of the resource address, and raise the number after each later update |
