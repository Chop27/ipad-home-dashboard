// System card: Server and Network tabs. Only two things act: the speed test and the guest Wi-Fi (after a confirmation).
// Server, router, speed test and backup entities are found by the integration that made them, so none are typed here.
// Server readings need Glances. Card option `drive_entity` adds the external drive section.
const VF = 'vodafone_station';
const UPNP = 'upnp';
const TABS = [['server', 'Server', 'mdi:server'], ['network', 'Network', 'mdi:lan']];
const COLORS = ['var(--ip-ok,#2bbf5e)', 'var(--ip-warn,#eab308)', 'var(--ip-bad,#e53935)'];
const [OK, WARN, BAD] = [0, 1, 2];

const ago = (ms) => {
  const h = (Date.now() - ms) / 3600000;
  return h < 1 ? `${Math.max(1, Math.round(h * 60))} min` : h < 48 ? `${Math.round(h)} h` : `${Math.round(h / 24)} d`;
};
const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
};

class IpadHealthCard extends HTMLElement {
  setConfig(config) {
    this._config = config || {};
    this._tab = 'server';
    this._key = null;
    this._clients = null;
    this._fetched = 0;
    this._overlay = null;
    const root = this.shadowRoot || this.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>
      :host{display:block;height:var(--ipad-h,auto)}
      .card{position:relative;box-sizing:border-box;height:var(--ipad-h,380px);max-height:var(--ipad-max,none);display:flex;flex-direction:column;gap:6px;padding:5px 10px 10px;border-radius:24px;background:var(--glass-fill,rgba(255,255,255,.08));-webkit-backdrop-filter:var(--glass-blur,blur(28px) saturate(190%));backdrop-filter:var(--glass-blur,blur(28px) saturate(190%));border:1px solid var(--ip-line,rgba(255,255,255,.08));border-top-color:var(--ip-line,rgba(255,255,255,.26));border-left-color:var(--ip-line,rgba(255,255,255,.26));box-shadow:var(--ip-shadow,inset 0 1px 1px rgba(255,255,255,.18),0 8px 28px rgba(0,0,0,.22));text-shadow:var(--ip-tshadow,0 1px 3px rgba(0,0,0,.22));color:var(--ip-text,#fff);font-family:-apple-system,BlinkMacSystemFont,'SF Pro Text','Helvetica Neue',var(--ha-font-family-body,Roboto),sans-serif;overflow:hidden}
      h2{margin:0;padding-left:6px;font-size:15px;font-weight:600;white-space:nowrap}
      header{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 0 0}
      ha-icon{display:flex;flex:none;--mdc-icon-size:14px;width:14px;height:14px}
      button{border:0;background:none;padding:0;color:inherit;font-family:inherit;touch-action:manipulation;cursor:pointer;-webkit-user-select:none;user-select:none}
      .tabs{flex:none;display:flex;padding:2px;border-radius:18px;background:var(--ip-seg,rgba(0,0,0,.22));border:1px solid var(--ip-line,rgba(255,255,255,.08))}
      .tabs button{position:relative;height:30px;padding:0 13px;border-radius:15px;color:var(--ip-muted,rgba(255,255,255,.65));font-size:12px;font-weight:500;display:flex;align-items:center;gap:6px}
      .tabs button::after{content:"";position:absolute;inset:-7px 0}
      .tabs button[aria-selected=true]{background:var(--ip-sel-bg,#f2f2f7);color:var(--ip-sel-fg,#14141c)}
      .body{flex:1;min-height:0;display:flex;flex-direction:column;gap:8px;overflow-y:auto;margin-right:-6px;padding-right:6px}
      .body::-webkit-scrollbar{width:4px}.body::-webkit-scrollbar-thumb{background:var(--ip-thumb,rgba(255,255,255,.2));border-radius:2px}
      section{flex:none;display:flex;flex-direction:column;gap:7px;margin-top:auto}
      section:last-child{margin-bottom:auto}
      h4{margin:0;display:flex;align-items:center;gap:6px;padding-left:4px;font-size:10px;font-weight:600;line-height:13px;letter-spacing:1px;text-transform:uppercase;color:var(--ip-muted,rgba(255,255,255,.65));white-space:nowrap;overflow:hidden}
      h4 i{width:7px;height:7px;flex:none;border-radius:50%}
      h4.main{margin-bottom:5px;gap:8px;text-transform:none;letter-spacing:0;color:var(--ip-text,#fff)}
      h4.main ha-icon{--mdc-icon-size:26px;width:26px;height:26px;color:var(--ip-icon,#c7ccda)}
      h4.main span{display:flex;flex-direction:column;min-width:0}
      h4.main b{font-size:15px;line-height:18px}
      h4.main small{font-weight:400;font-size:11px}
      h4.main em{font-style:normal}
      .grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));grid-auto-rows:76px;gap:6px}
      .tile{position:relative;min-width:0;min-height:0;box-sizing:border-box;display:flex;flex-direction:column;align-items:stretch;justify-content:space-between;padding:8px 8px 13px;border-radius:13px;background:var(--ip-inner,rgba(255,255,255,.045));border:1px solid var(--ip-line,rgba(255,255,255,.09));text-align:left;overflow:hidden}
      .head{display:flex;align-items:center;gap:4px;font-size:13px;font-weight:500;line-height:16px;color:var(--ip-text,#fff);white-space:nowrap}
      .head ha-icon{color:var(--ip-icon,#c7ccda)}
      .text{min-width:0;display:flex;flex-direction:column}
      button.tile{background:rgba(var(--ip-cyan,129,212,250),.1);border-color:rgba(var(--ip-cyan,129,212,250),.28)}
      button.tile:active{background:rgba(var(--ip-cyan,129,212,250),.22)}
      b{font-size:18px;font-weight:600;line-height:21px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-variant-numeric:tabular-nums}
      small{font-size:11px;line-height:13px;color:var(--ip-muted,rgba(255,255,255,.65));white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .unit{font-weight:400;margin-left:1px}
      .bar{position:absolute;left:9px;right:9px;bottom:6px;height:3px;overflow:hidden;border-radius:2px;background:var(--ip-track,rgba(255,255,255,.12))}
      .bar div{height:100%;border-radius:1px}
      .overlay{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;gap:10px;padding:16px;background:var(--ip-panel,#1b1c20);text-align:center}
      .overlay[hidden]{display:none}
      .overlay h3{margin:0;font-size:15px;font-weight:600}
      .overlay p{margin:0;font-size:11px;color:var(--ip-muted,rgba(255,255,255,.65))}
      .overlay .qr{flex:1;min-height:0;width:100%;display:flex;justify-content:center}
      .overlay .qr img{height:100%;max-width:100%;aspect-ratio:1;box-sizing:border-box;padding:6px;object-fit:contain;image-rendering:pixelated;border-radius:12px;background:#fff}
      .overlay .qr~ul{flex:none;max-height:58px}
      .overlay ul{flex:1;min-height:0;align-self:stretch;overflow-y:auto;margin:0 -12px 0 0;padding:0 8px 0 0;list-style:none;font-size:13px;text-align:left}
      .overlay ul::-webkit-scrollbar{width:4px}.overlay ul::-webkit-scrollbar-thumb{background:var(--ip-thumb,rgba(255,255,255,.2));border-radius:2px}
      .overlay li{display:flex;justify-content:space-between;gap:8px;padding:6px 4px;border-bottom:1px solid var(--ip-line,rgba(255,255,255,.08))}
      .overlay li span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .overlay li span:last-child{flex:none;color:var(--ip-muted,rgba(255,255,255,.65))}
      .actions{display:flex;gap:8px;margin-top:auto}
      .actions button{height:44px;min-width:96px;padding:0 18px;border-radius:22px;background:var(--ip-chip,rgba(255,255,255,.1));font-size:13px}
      .actions button.primary{background:var(--ip-sel-bg,#f2f2f7);color:var(--ip-sel-fg,#14141c)}
    </style>
    <div class="card">
      <header><h2>System</h2><div class="tabs" role="tablist">${TABS.map(([id, label, icon]) => `<button type="button" role="tab" data-tab="${id}"><ha-icon icon="${icon}"></ha-icon>${label}</button>`).join('')}</div></header>
      <div class="body"></div>
      <div class="overlay" hidden></div>
    </div>`;

    root.querySelector('.tabs').addEventListener('click', (e) => {
      const tab = e.target.closest('button')?.dataset.tab;
      if (!tab) return;
      this._tab = tab;
      root.querySelector('.body').scrollTop = 0;
      this._render();
      this._load();
    });
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._fetched) this._load();
    this._render();
  }

  connectedCallback() {
    this._timer = setInterval(() => { this._load(); this._render(); }, 30000);
  }

  disconnectedCallback() {
    clearInterval(this._timer);
    clearTimeout(this._speedTimer);
    this._testing = null;
    this._close();
  }

  // `prefer` picks one when the integration has several of a kind (disks, temperature probes).
  _find(platform, domain, key, prefer) {
    const { entities = {}, states } = this._hass;
    const ids = Object.keys(entities).filter((id) => entities[id].platform === platform && id.startsWith(`${domain}.`)
      && (entities[id].translation_key === key || states[id]?.attributes.device_class === key)).sort();
    return ids.find((id) => prefer?.test(id)) ?? ids[0];
  }

  _speed() { return ['download', 'upload', 'ping'].map((key) => this._find('speedtestdotnet', 'sensor', key)); }

  // The client list only exists in the router integration's diagnostics (admin users only).
  async _load() {
    if (!this._hass || this._busy || Date.now() - this._fetched < 55000) return;
    this._busy = true;
    this._fetched = Date.now();
    try {
      this._entry ??= this._config.router_entry
        || (await this._hass.callWS({ type: 'config_entries/get', domain: VF }))[0]?.entry_id;
      const entry = this._entry;
      if (!entry) throw new Error('no router integration');
      const res = await this._hass.callApi('GET', `diagnostics/config_entry/${entry}`);
      this._clients = res.data.device_info.client_devices.filter((c) => c.connected);
    } catch (err) {
      console.warn('Router clients:', err);
      this._clients = null;
    }
    this._busy = false;
    this._render();
  }

  _server() {
    const { states } = this._hass;
    const num = (id) => parseFloat(states[id]?.state);
    const level = (v, warn, bad) => (Number.isNaN(v) ? WARN : v >= bad ? BAD : v >= warn ? WARN : OK);
    const usage = (icon, label, v, warn, sub) => ({ icon, label, value: Number.isNaN(v) ? '–' : `${Math.round(v)}%`, level: level(v, warn, 95), bar: v, sub });
    const glances = (key, prefer) => num(this._find('glances', 'sensor', key, prefer));
    const disk = /_data_disk_/;
    const temp = glances('temperature', /package|cpu/);
    const backup = Date.parse(states[this._find('backup', 'sensor', 'last_successful_automatic_backup')]?.state);
    const updates = Object.keys(states).filter((id) => id.startsWith('update.') && states[id].state === 'on').length;
    const free = glances('disk_free', disk);
    const used = glances('disk_used', disk);
    const ram = glances('memory_use');
    const ramPct = glances('memory_usage');
    const drive = states[this._config.drive_entity];
    const d = drive?.attributes || {};
    // The drive job reports every 15 minutes: silence for an hour means it stopped.
    const stale = !(Date.now() - Date.parse(d.updated) < 3600000);
    const health = stale || !drive ? '–' : { OK: 'Healthy', WARNING: 'Check it', FAILING: 'Failing' }[drive.state] || 'No data';
    const driveLevel = health === 'Healthy' ? OK : health === 'Failing' ? BAD : WARN;
    const hot = typeof d.temperature === 'number' ? d.temperature : NaN;
    return [
      usage('mdi:chip', 'CPU', glances('cpu_usage'), 80, 'CPU usage'),
      usage('mdi:memory', 'Memory', ramPct, 85, Number.isNaN(ram) ? '' : `${(ram / 1024).toFixed(1)} / ${(ram / 10.24 / ramPct).toFixed(1)} GB`),
      { icon: 'mdi:thermometer', label: 'Temp', value: Number.isNaN(temp) ? '–' : `${Math.round(temp)} °C`, level: level(temp, 70, 85), sub: 'System temp' },
      usage('mdi:harddisk', 'SSD disk', glances('disk_usage', disk), 85, Number.isNaN(free + used) ? '' : `${Math.round(used * 1.0737)}/${Math.round((used + free) * 1.0737)} GB`),
      { icon: 'mdi:backup-restore', label: 'Backup', value: Number.isNaN(backup) ? '–' : `${ago(backup)} ago`, level: level((Date.now() - backup) / 3600000, 36, 72), sub: 'Last backup' },
      { icon: 'mdi:package-up', label: 'Updates', value: String(updates), level: OK, color: updates ? COLORS[WARN] : '', sub: 'Pending' },
      ...(this._config.drive_entity ? [
      usage('mdi:harddisk', 'Space', stale ? NaN : d.used_pct, 85, stale ? '' : `${((d.total_gb - d.free_gb) / 1000).toFixed(1)}/${(d.total_gb / 1000).toFixed(1)} TB`),
      { icon: 'mdi:heart-pulse', label: 'Health', value: health, level: driveLevel, sub: d.hours ? `${Math.round(d.hours / 1000)}k hours on` : '' },
      { icon: 'mdi:thermometer', label: 'Temp', value: Number.isNaN(hot) ? '–' : `${hot} °C`, level: level(hot, 50, 60), sub: 'Drive temp' },
      ] : []),
      ...this._cabinet(),
    ];
  }

  // The cabinet's readings are picked the way the Rooms card picks them: the area's labelled sensors.
  _cabinet() {
    const { states, entities = {}, devices = {} } = this._hass;
    if (!this._config.cabinet?.area) return [];
    const { area } = this._config.cabinet;
    const usable = (id) => states[id] && !['unavailable', 'unknown'].includes(states[id].state);
    const kind = (id, c) => states[id].attributes.device_class === c;
    const find = (label) => Object.keys(entities).filter((id) => {
      const e = entities[id];
      return states[id] && !e.hidden && e.labels?.includes(label) && (e.area_id || devices[e.device_id]?.area_id) === area;
    }).sort();
    const temp = find('thermometer').find((id) => kind(id, 'temperature') && usable(id));
    const device = temp && entities[temp].device_id;
    const humidity = (device && Object.keys(entities).find((id) => entities[id].device_id === device && !entities[id].hidden
      && usable(id) && kind(id, 'humidity')))
      || find('humidity').find((id) => kind(id, 'humidity') && usable(id));
    const pressure = find('pressure').find(usable);
    const tile = (icon, label, id, unit, sub) => {
      const v = parseFloat(states[id]?.state);
      const missing = Number.isNaN(v);
      const n = Math.round(v);
      // written like the other tiles; only the longer unit is set small
      return { icon, label, value: missing ? '–' : unit === null ? String(n) : `${n}${unit}`, unit: missing || unit !== null ? '' : states[id].attributes.unit_of_measurement, level: missing ? WARN : OK, sub };
    };
    return [
      tile('mdi:thermometer', 'Temp', temp, ' °C', 'Cabinet temp'),
      tile('mdi:water-percent', 'Humidity', humidity, '%', 'Relative'),
      tile('mdi:gauge', 'Pressure', pressure, null, 'Air pressure'),
    ];
  }

  _network() {
    const { states } = this._hass;
    const raw = (id) => states[id]?.state;
    const num = (id) => parseFloat(raw(id));
    const now = (id) => (Number.isNaN(num(id)) ? '' : `Now ${(num(id) * 8.192 / 1000).toFixed(1)}`);
    const wan = raw(this._find(UPNP, 'binary_sensor', 'wan_status'));
    const uptime = Date.parse(raw(this._find(VF, 'sensor', 'uptime')));
    const cpu = num(this._find(VF, 'sensor', 'sys_cpu_usage'));
    const mem = num(this._find(VF, 'sensor', 'sys_memory_usage'));
    const wifi = raw(this._find(VF, 'switch', 'main'));
    const guest = raw(this._find(VF, 'switch', 'guest'));
    const count = (type) => this._clients?.filter((c) => c.connection_type === type).length;
    const guests = count('Wifi (Guest)');
    const percent = (icon, label, v, warn) => ({ icon, label, value: Number.isNaN(v) ? '–' : `${Math.round(v)}%`, level: Number.isNaN(v) ? WARN : v >= 95 ? BAD : v >= warn ? WARN : OK, bar: v });
    const [down, up] = this._speed().map(num);
    const tested = Date.parse(states[this._speed()[0]]?.last_updated);
    return [
      { icon: 'mdi:web', label: 'Internet', value: wan === 'on' ? 'Online' : wan === 'off' ? 'Down' : '–', level: wan === 'on' ? OK : wan === 'off' ? BAD : WARN, sub: Number.isNaN(uptime) ? '' : `up ${ago(uptime)}` },
      { icon: 'mdi:download', label: 'Download', value: Number.isNaN(down) ? '–' : String(Math.round(down)), level: OK, unit: 'Mbps', sub: now(this._find(UPNP, 'sensor', 'download_speed')) },
      { icon: 'mdi:upload', label: 'Upload', value: Number.isNaN(up) ? '–' : String(Math.round(up)), level: OK, unit: 'Mbps', sub: now(this._find(UPNP, 'sensor', 'upload_speed')) },
      { ...percent('mdi:chip', 'CPU', cpu, 80), sub: 'Router CPU' },
      { ...percent('mdi:memory', 'Memory', mem, 90), sub: 'Router memory' },
      { icon: 'mdi:wifi', label: 'Wi-Fi', value: wifi === 'on' ? 'On' : wifi === 'off' ? 'Off' : '–', level: wifi === 'on' ? OK : BAD, sub: 'Main network' },
      { icon: 'mdi:devices', label: 'Devices', value: this._clients ? String(this._clients.length) : '–', level: OK, sub: 'Connected', tap: this._clients ? () => this._open('devices') : null },
      { icon: 'mdi:account-group', label: 'Guest', value: guest === 'on' ? 'On' : guest === 'off' ? 'Off' : '–', level: OK, sub: guest === 'on' ? (guests === undefined ? 'Tap for QR' : `${guests} online · QR`) : guest === 'off' ? 'Tap to turn on' : '', tap: guest === 'on' || guest === 'off' ? () => this._open('guest') : null },
      {
        icon: 'mdi:speedometer', label: 'Speed Test', level: OK,
        value: this._testing ? 'Testing…' : 'Start',
        sub: this._testing ? 'up to a minute' : Number.isNaN(tested) ? 'not run yet' : `last ${ago(tested)} ago`,
        tap: () => this._speedTest(),
      },
    ];
  }

  async _speedTest() {
    if (this._testing) return;
    this._testing = { before: this._hass.states[this._speed()[0]]?.last_updated };
    this._speedTimer = setTimeout(() => { this._testing = null; this._render(); }, 90000);
    this._render();
    try {
      await this._hass.callService('homeassistant', 'update_entity', { entity_id: this._speed()[0] });
    } catch (err) {
      console.warn('Speed test:', err);
    }
    clearTimeout(this._speedTimer);
    this._testing = null;
    this._render();
  }

  _open(kind) {
    this._overlay = { kind };
    this._overlayKey = null;
    this._fetched = 0;
    this._load();
    this._render();
  }

  _close() {
    this._overlay = null;
    this._overlayKey = null;
    const box = this.shadowRoot?.querySelector('.overlay');
    if (box) { box.hidden = true; box.replaceChildren(); }
  }

  _renderOverlay() {
    if (!this._overlay) return;
    const guestView = this._overlay.kind === 'guest';
    const guestSwitch = this._find(VF, 'switch', 'guest');
    const on = this._hass.states[guestSwitch]?.state === 'on';
    const picture = this._hass.states[this._find(VF, 'image', 'guest')]?.attributes.entity_picture;
    const clients = (this._clients || []).filter((c) => !guestView || c.connection_type === 'Wifi (Guest)')
      .map((c) => [c.hostname || c.type || 'Unknown', guestView ? '' : c.connection_type.replace('Wifi (', '').replace(')', '')])
      .sort((a, b) => a[0].localeCompare(b[0]));
    const key = JSON.stringify([this._overlay.kind, on, picture, clients]);
    if (key === this._overlayKey) return;
    this._overlayKey = key;

    const box = this.shadowRoot.querySelector('.overlay');
    const list = el('ul');
    list.append(...clients.map(([name, via]) => {
      const li = el('li');
      li.append(el('span', '', name), el('span', '', via));
      return li;
    }));
    const button = (label, primary, action) => {
      const b = el('button', primary ? 'primary' : '', label);
      b.type = 'button';
      b.addEventListener('click', action);
      return b;
    };
    const actions = el('div', 'actions');
    const parts = [];
    if (!guestView) {
      parts.push(el('h3', '', `${clients.length} devices connected`), list);
      actions.append(button('Close', true, () => this._close()));
    } else if (!on) {
      parts.push(el('h3', '', 'Turn on guest Wi-Fi?'), el('p', '', 'Anyone who scans the code will be able to join it.'));
      actions.append(button('Cancel', false, () => this._close()), button('Turn on', true, () => this._hass.callService('switch', 'turn_on', { entity_id: guestSwitch })));
    } else {
      parts.push(el('h3', '', `Guest Wi-Fi · ${clients.length} connected`));
      if (picture) {
        const img = el('img');
        img.src = picture;
        img.alt = 'Guest Wi-Fi QR code';
        const holder = el('div', 'qr');
        holder.append(img);
        parts.push(holder);
      }
      if (clients.length) parts.push(list);
      actions.append(
        button('Turn off', false, () => { this._hass.callService('switch', 'turn_off', { entity_id: guestSwitch }); this._close(); }),
        button('Close', true, () => this._close()));
    }
    box.replaceChildren(...parts, actions);
    box.hidden = false;
  }

  _render() {
    if (!this._hass) return;
    this._renderOverlay();
    const tabs = { server: this._server(), network: this._network() };
    const tiles = tabs[this._tab];
    const key = JSON.stringify([this._tab, tiles, !!this._testing, this._hass.config?.version]);
    if (key === this._key) return;
    this._key = key;
    const root = this.shadowRoot;
    root.querySelectorAll('.tabs button').forEach((button) => button.setAttribute('aria-selected', String(button.dataset.tab === this._tab)));
    const titles = this._tab === 'server'
      ? ['', 'SSD disk', ...(this._config.drive_entity ? ['External drive'] : []), ...(this._config.cabinet?.area ? [this._config.cabinet.name] : [])]
      : ['', 'Router', 'Devices and speed'];
    const body = root.querySelector('.body');
    const scroll = body.scrollTop;
    body.replaceChildren(...titles.map((title, row) => {
      const group = tiles.slice(row * 3, row * 3 + 3);
      const section = el('section');
      const head = el('h4');
      const dot = el('i');
      dot.style.background = COLORS[Math.max(...group.map((t) => t.level))];
      if (row) head.append(dot, title);
      else head.append(dot, ...this._headline());
      if (!row) head.className = 'main';
      const grid = el('div', 'grid');
      grid.append(...group.map((t) => this._tile(t)));
      section.append(head, grid);
      return section;
    }));
    body.scrollTop = scroll;
  }

  _headline() {
    const server = this._tab === 'server';
    const wan = this._hass.states[this._find(UPNP, 'binary_sensor', 'wan_status')]?.state;
    const version = this._hass.config?.version;
    const icon = el('ha-icon');
    icon.setAttribute('icon', server ? 'mdi:home-assistant' : 'mdi:web');
    const state = el('em', '', server || wan === 'on' ? 'Online' : wan === 'off' ? 'Down' : 'Unknown');
    state.style.color = COLORS[server || wan === 'on' ? OK : wan === 'off' ? BAD : WARN];
    const line = el('small');
    const link = this._hass.states[this._find(VF, 'sensor', 'active_connection')]?.state;
    const via = link === 'fiber' ? ' • Fibre' : '';
    line.append(state, server ? (version ? ` • Version ${version}` : '') : via);
    const text = el('span');
    text.append(el('b', '', server ? 'Home Assistant' : 'Internet'), line);
    return [icon, text];
  }

  _tile(t) {
    const tile = el(t.tap ? 'button' : 'div', 'tile');
    if (t.tap) { tile.type = 'button'; tile.addEventListener('click', t.tap); }
    const icon = el('ha-icon');
    icon.setAttribute('icon', t.icon);
    const value = el('b', '', t.value);
    value.style.color = t.level ? COLORS[t.level] : t.color || '';
    if (t.unit) value.append(el('small', 'unit', ` ${t.unit}`));
    const head = el('span', 'head');
    head.append(icon, t.label);
    const text = el('span', 'text');
    // A blank detail line keeps the readings of a row level with each other.
    text.append(value, el('small', '', t.sub || '\u00a0'));
    tile.append(head, text);
    if (t.bar !== undefined && !Number.isNaN(t.bar)) {
      const bar = el('div', 'bar');
      const fill = el('div');
      fill.style.cssText = `width:${Math.min(100, Math.max(2, t.bar))}%;background:${COLORS[t.level]}`;
      bar.append(fill);
      tile.append(bar);
    }
    return tile;
  }

  getCardSize() { return 7; }
}

customElements.define('ipad-health-card', IpadHealthCard);
