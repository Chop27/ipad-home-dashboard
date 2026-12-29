// Power Use: Current / Today / Month tabs, a ring split by device group, and the device list.
// Rows are reused and redrawn only when a listed sensor changes.
const TABS = [['power', 'Current', 'W', 0.5], ['day', 'Today', 'kWh', 0.005], ['month', 'Month', 'kWh', 0.005]];
const LABEL = 'current_consumption';
const TOTAL = 'sensor.total_power_consumption';
// [id, name, colour, labels]. The last group takes everything else.
const GROUPS = [
  ['computers', 'Computers', '#3b82f6', ['meter_computer', 'meter_server']],
  ['tvs', 'TVs', '#f59e0b', ['meter_tv']],
  ['ac', 'A/C', '#81d4fa', ['meter_ac']],
  ['appliances', 'Appliances', '#14b8a6', ['meter_appliance', 'meter_fridge', 'meter_vacuum']],
  ['other', 'Other', '#8e8e93', []],
];
// List tiles keep the original card's icons and colours; the ring uses the group colours.
const BLUE = 'var(--ip-tile-blue,linear-gradient(to bottom,#18bcf2,#0095c6))';
const GREY = 'var(--ip-tile-grey,linear-gradient(135deg,#d1d1d6,#8a8a8e 45%,#48484a))';
// [labels, icon background, picture, bar colour]
const STYLES = [
  [['meter_tv'], 'var(--ip-tile-tv,linear-gradient(135deg,#313131,#121212))', '', '#d1d1d6'],
  [['meter_appliance', 'meter_fridge'], GREY, '', '#aeaeb2'],
  [['meter_computer', 'meter_server'], BLUE, '', '#18bcf2'],
  [['meter_ac'], 'var(--ip-tile-ac,linear-gradient(135deg,#64d2ff,#ff9f0a))', '', '#64d2ff'],
  [['meter_vacuum'], 'var(--ip-tile-vacuum,linear-gradient(135deg,#141414,#0a0a0a))', '', '#d0a878'],
  [['meter_mosqitos'], 'var(--ip-tile-red,linear-gradient(135deg,#ff2d55,#af002d))', '', '#ff2d55'],
];
const PLAIN = [[], 'var(--ip-tile-plain,rgba(255,255,255,.1))', '', '#8e8e93'];
const R = 50;
const C = 2 * Math.PI * R;

class IpadConsumersCard extends HTMLElement {
  setConfig(config) {
    this._config = config || {};
    this._tab = 'power';
    this._group = null;
    this._key = null;
    this._rows = new Map();
    const root = this.shadowRoot || this.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>
      /* inline by default, which pushes the icon off centre in its box */
      ha-state-icon{display:flex}
      :host{display:block;height:var(--ipad-h,auto)}
      .card{box-sizing:border-box;height:var(--ipad-h,420px);max-height:var(--ipad-max,none);display:flex;flex-direction:column;padding:5px 10px 8px;border-radius:24px;background:var(--glass-fill,rgba(255,255,255,.08));-webkit-backdrop-filter:var(--glass-blur,blur(28px) saturate(190%));backdrop-filter:var(--glass-blur,blur(28px) saturate(190%));border:1px solid var(--ip-line,rgba(255,255,255,.08));border-top-color:var(--ip-line,rgba(255,255,255,.26));border-left-color:var(--ip-line,rgba(255,255,255,.26));box-shadow:var(--ip-shadow,inset 0 1px 1px rgba(255,255,255,.18),0 8px 28px rgba(0,0,0,.22));text-shadow:var(--ip-tshadow,0 1px 3px rgba(0,0,0,.22));color:var(--ip-text,#fff);font-family:-apple-system,BlinkMacSystemFont,'SF Pro Text','Helvetica Neue',var(--ha-font-family-body,Roboto),sans-serif}
      header{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 0 4px 10px}
      h2{margin:0;font-size:15px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .tabs{flex:none;display:flex;padding:2px;border-radius:18px;background:var(--ip-seg,rgba(0,0,0,.22));border:1px solid var(--ip-line,rgba(255,255,255,.08))}
      button{border:0;background:none;color:inherit;font-family:inherit;touch-action:manipulation;cursor:pointer;-webkit-user-select:none;user-select:none}
      /* 30px to look compact, 44px to touch */
      .tabs button{position:relative;height:30px;padding:0 13px;border-radius:15px;color:var(--ip-muted,rgba(255,255,255,.65));font-size:12px;font-weight:500}
      .tabs button::after{content:"";position:absolute;inset:-7px 0}
      .tabs button[aria-selected=true]{background:var(--ip-sel-bg,#f2f2f7);color:var(--ip-sel-fg,#14141c)}
      .body{flex:1;min-height:0;display:flex;gap:10px;padding-top:8px;margin-right:-6px}
      .side{flex:none;width:45%;min-height:0;overflow:hidden;display:flex;flex-direction:column;justify-content:center;gap:6px}
      .ring{position:relative;flex:0 1 189px;min-height:0;width:90%;max-width:189px;align-self:center}
      svg{display:block;width:100%;height:100%;transform:rotate(-90deg)}
      circle{fill:none;stroke-width:13;cursor:pointer}
      .mid{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;pointer-events:none;text-align:center}
      .mid b{font-size:18px;font-weight:600;white-space:nowrap;font-variant-numeric:tabular-nums}
      .mid small{font-size:11px;color:var(--ip-muted,rgba(255,255,255,.65))}
      .legend{flex:none;display:grid;grid-template-columns:1fr 1fr}
      .legend button{display:flex;align-items:center;gap:5px;height:28px;padding:0 2px;font-size:11px;color:var(--ip-muted,rgba(255,255,255,.65));text-align:left;white-space:nowrap}
      .legend i{width:8px;height:8px;border-radius:50%;flex:none}
      .dim{opacity:.3}
      ul{list-style:none;margin:0 0 10px;padding:0 10px 0 0;flex:1;min-width:0;min-height:0;overflow-y:auto}
      ul::-webkit-scrollbar{width:4px}ul::-webkit-scrollbar-thumb{background:var(--ip-thumb,rgba(255,255,255,.2));border-radius:2px}
      li{cursor:pointer;touch-action:manipulation;position:relative;display:grid;grid-template-columns:27px minmax(0,1fr) auto 28px;align-items:center;gap:7px;height:42px;font-size:13px;font-weight:500}
      /* the separator doubles as the device's share, in its ring colour */
      li:active{background:var(--ip-inner,rgba(255,255,255,.06))}
      li::after{content:"";position:absolute;left:0;right:0;bottom:0;height:2px;border-radius:1px;background:linear-gradient(90deg,var(--c) var(--s),var(--ip-track,rgba(255,255,255,.12)) var(--s))}
      .i{width:27px;height:27px;border-radius:7px;display:grid;place-items:center;--mdc-icon-size:16px;color:#fff;box-shadow:var(--ip-tile-shadow,inset .5px .5px 0 rgba(255,255,255,.4),0 2px 4px rgba(0,0,0,.4))}
      .n{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .v,.p{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
      .p{color:var(--ip-muted,rgba(255,255,255,.65));font-size:11px;font-weight:400}
    </style>
    <div class="card">
      <header><h2>Power Use</h2>
      <div class="tabs" role="tablist">${TABS.map(([id, label]) => `<button type="button" role="tab" data-tab="${id}">${label}</button>`).join('')}</div></header>
      <div class="body">
        <div class="side"><div class="ring"><svg viewBox="0 0 120 120"></svg><div class="mid"><b></b><small></small></div></div><div class="legend"></div></div>
        <ul></ul>
      </div>
    </div>`;
    root.querySelector('.tabs').addEventListener('click', (e) => {
      const tab = e.target.dataset.tab;
      if (!tab) return;
      this._tab = tab;
      this._key = null;
      root.querySelector('ul').scrollTop = 0;
      this._render();
    });
    // Tapping a slice or its legend entry shows that group; tapping again goes back to the total.
    root.querySelector('.side').addEventListener('click', (e) => {
      const hit = e.target.closest('[data-group]');
      const group = hit ? hit.getAttribute('data-group') : null;
      this._group = group === this._group ? null : group;
      this._key = null;
      this._render();
    });
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  // Every sensor carrying the label; names come from Home Assistant. A config `devices` list can still
  // override a name or an energy sensor.
  _devices() {
    const list = [...(this._config.devices || [])];
    const known = new Set(list.map((d) => d.power));
    for (const [id, entry] of Object.entries(this._hass.entities || {})) {
      if (!known.has(id) && !entry.hidden && entry.labels?.includes(LABEL)) {
        list.push({ power: id, day: this._energy(id, /today|daily/, 'daily', 'energy_today'), month: this._energy(id, /month/, 'monthly', 'energy_month') });
      }
    }
    return list;
  }

  // In order: a sensor with the label (on the meter's device, or with an ID that starts with the meter's name),
  // then the device's own "today" or "month" sensor, then a utility meter named after it (sensor.<name>_daily_energy).
  _energy(power, pattern, period, label) {
    const { entities, states } = this._hass;
    const device = entities[power]?.device_id;
    const short = (id) => id.replace(/^sensor\.(meter_)?/, '');
    const nameOf = (id) => short(id).replace(/_(current_consumption|power)$/, '');
    const name = nameOf(power);
    const energy = (id) => states[id]?.attributes.device_class === 'energy';
    const named = (id) => short(id).startsWith(`${name}_`);
    const labelled = Object.keys(entities).filter((id) => entities[id].labels?.includes(label) && energy(id));
    const onDevice = labelled.filter((id) => device && entities[id].device_id === device);
    // A meter with a longer name that also fits wins, so "tv" does not take "tv_bedroom" sensors.
    const longer = (id) => Object.keys(entities).some((other) => other !== power && entities[other].labels?.includes(LABEL)
      && nameOf(other).length > name.length && short(id).startsWith(`${nameOf(other)}_`));
    const tagged = onDevice.find(named) || onDevice[0] || labelled.find((id) => named(id) && !longer(id));
    if (tagged) return tagged;
    const own = device && Object.keys(entities).find((id) => entities[id].device_id === device && pattern.test(id) && energy(id));
    return own || [`sensor.${name}_${period}_energy`, `sensor.meter_${name}_${period}_energy`].find((id) => states[id]);
  }

  _name(id, fallback) {
    const state = this._hass.states[id];
    if (!state || !this._hass.formatEntityName) return fallback || id;
    const own = this._hass.formatEntityName(state, { type: 'entity' });
    const device = this._hass.formatEntityName(state, { type: 'device' });
    return (!own || /^(power|current consumption)$/i.test(own) ? device : own) || fallback || id;
  }

  _row(id) {
    let li = this._rows.get(id);
    if (li) return li;
    li = document.createElement('li');
    li.innerHTML = '<span class="i"></span><span class="n"></span><span class="v"></span><span class="p"></span>';
    const labels = this._hass.entities?.[id]?.labels || [];
    const [, background, picture] = STYLES.find(([names]) => names.some((n) => labels.includes(n))) || PLAIN;
    const tile = li.querySelector('.i');
    tile.style.background = picture ? `url('${picture}') center/100% no-repeat, ${background}` : background;
    if (!picture) {
      const icon = document.createElement('ha-state-icon');
      icon.hass = this._hass;
      icon.stateObj = this._hass.states[id];
      tile.appendChild(icon);
    }
    // same history pop-up as the old dashboard
    li.addEventListener('click', () => this.dispatchEvent(new CustomEvent('hass-more-info', { detail: { entityId: id }, bubbles: true, composed: true })));
    this._rows.set(id, li);
    return li;
  }

  _render() {
    if (!this._hass) return;
    const [, tabName, unit, min] = TABS.find(([id]) => id === this._tab);
    const read = (id) => parseFloat(this._hass.states[id]?.state);
    const devices = this._devices().map((d) => ({ ...d, value: read(d[this._tab]) }));
    const home = this._tab === 'power' ? read(TOTAL) : NaN;
    const key = this._tab + this._group + home + devices.map((d) => d.value).join();
    if (key === this._key) return;
    this._key = key;

    const root = this.shadowRoot;
    root.querySelectorAll('.tabs button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === this._tab)));

    const fmt = (v) => `${unit === 'W' ? Math.round(v * 10) / 10 : v.toFixed(v < 10 ? 2 : 1)} ${unit}`;
    const groupOf = (id) => {
      const labels = this._hass.entities?.[id]?.labels || [];
      return GROUPS.find(([, , , names]) => names.some((n) => labels.includes(n))) || GROUPS[GROUPS.length - 1];
    };
    const sum = devices.reduce((s, d) => s + (d.value > 0 ? d.value : 0), 0);
    const share = (v) => (sum ? `${Math.round((v / sum) * 100)}%` : '0%');
    const totals = GROUPS.map(([id, name, color]) => ({
      id, name, color,
      value: devices.reduce((s, d) => s + (d.value > 0 && groupOf(d.power)[0] === id ? d.value : 0), 0),
    })).filter((g) => g.value > min);
    const picked = totals.find((g) => g.id === this._group);
    if (!picked) this._group = null;

    let offset = 0;
    const gap = totals.length > 1 ? 2.5 : 0;
    root.querySelector('svg').innerHTML = '<circle cx="60" cy="60" r="50" style="stroke:var(--ip-track,rgba(255,255,255,.08))"></circle>' + totals.map((g) => {
      const length = (g.value / sum) * C;
      const slice = `<circle cx="60" cy="60" r="${R}" data-group="${g.id}" class="${picked && picked !== g ? 'dim' : ''}" stroke="${g.color}" stroke-dasharray="${Math.max(1, length - gap)} ${C}" stroke-dashoffset="${-offset}"></circle>`;
      offset += length;
      return slice;
    }).join('');
    root.querySelector('.mid b').textContent = fmt(picked ? picked.value : home >= 0 ? home : sum);
    root.querySelector('.mid small').textContent = picked ? `${picked.name} · ${share(picked.value)}` : tabName;
    root.querySelector('.legend').innerHTML = totals.map((g) => `<button type="button" data-group="${g.id}" class="${picked && picked !== g ? 'dim' : ''}"><i style="background:${g.color}"></i>${g.name}</button>`).join('');

    const rows = devices.filter((d) => d.value > min).sort((a, b) => b.value - a.value);
    root.querySelector('ul').replaceChildren(...rows.map((d) => {
      const [group, , color] = groupOf(d.power);
      const li = this._row(d.power);
      li.style.setProperty('--c', color);
      li.style.setProperty('--s', `${Math.max(1.5, (d.value / sum) * 100)}%`);
      li.className = picked && picked.id !== group ? 'dim' : '';
      li.querySelector('.n').textContent = this._name(d.power, d.name);
      li.querySelector('.v').textContent = fmt(d.value);
      li.querySelector('.p').textContent = share(d.value);
      return li;
    }));
  }

  getCardSize() { return 7; }
}

customElements.define('ipad-consumers-card', IpadConsumersCard);
