// Rooms: top line = name, readings and read-only sensors. Bottom line = things you can switch.
// Rooms are Home Assistant's areas (name, icon and order). Everything in them comes from labels,
// so new rooms and devices appear on their own.
const ORDER = ['ac_unit', 'lights', 'mosquitos'];
// r,g,b so the fill can be a tint of the ring colour
const COLOR = { ac_unit: '129,212,250', lights: 'var(--ip-amber,245,184,46)', mosquitos: 'var(--ip-amber,245,184,46)' };

class IpadRoomsCard extends HTMLElement {
  setConfig(config) {
    this._config = config || {};
    this._key = null;
    const root = this.shadowRoot || this.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>
      /* inline by default, which pushes the icon off centre in its box */
      ha-state-icon{display:flex}
      :host{display:block;height:var(--ipad-h,auto)}
      .card{box-sizing:border-box;height:var(--ipad-h,auto);max-height:var(--ipad-max,none);display:flex;flex-direction:column;padding:6px 10px 10px;border-radius:24px;background:var(--glass-fill,rgba(255,255,255,.08));-webkit-backdrop-filter:var(--glass-blur,blur(28px) saturate(190%));backdrop-filter:var(--glass-blur,blur(28px) saturate(190%));border:1px solid var(--ip-line,rgba(255,255,255,.08));border-top-color:var(--ip-line,rgba(255,255,255,.26));border-left-color:var(--ip-line,rgba(255,255,255,.26));box-shadow:var(--ip-shadow,inset 0 1px 1px rgba(255,255,255,.18),0 8px 28px rgba(0,0,0,.22));text-shadow:var(--ip-tshadow,0 1px 3px rgba(0,0,0,.22));color:var(--ip-text,#fff);font-family:-apple-system,BlinkMacSystemFont,'SF Pro Text','Helvetica Neue',var(--ha-font-family-body,Roboto),sans-serif}
      h2{margin:0;padding:8px 10px;font-size:15px;font-weight:600}
      .list{flex:1;min-height:0;overflow-y:auto;display:flex;flex-direction:column;gap:8px;margin:0 -6px 6px 0;padding-right:10px}
      .list::-webkit-scrollbar{width:4px}.list::-webkit-scrollbar-thumb{background:var(--ip-thumb,rgba(255,255,255,.2));border-radius:2px}
      .room{flex:0 0 auto;display:grid;grid-template-columns:auto minmax(92px,1fr) minmax(0,auto);grid-template-areas:"icon title top" "icon title btns";align-content:center;align-items:center;column-gap:10px;padding:10px;border-radius:18px;background:var(--ip-inner,rgba(255,255,255,.04));border:1px solid var(--ip-line,rgba(255,255,255,.08))}
      .top{grid-area:top;display:flex;justify-content:flex-end;align-items:center;gap:6px;min-height:20px}
      .icon{grid-area:icon;width:40px;height:40px;border-radius:50%;display:grid;place-items:center;background:var(--ip-chip,rgba(255,255,255,.08));color:var(--ip-muted,rgba(255,255,255,.55));--mdc-icon-size:22px}
      .icon.on{background:rgba(var(--ip-amber,245,197,66),var(--ip-on-alpha,.2));color:var(--ip-on-fg,rgb(var(--ip-amber,245,197,66)))}
      .title{grid-area:title;min-width:0}
      .status{font-size:11px;font-weight:400;color:var(--ip-muted,rgba(255,255,255,.65));white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .name{font-size:13px;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .pill{font-size:var(--ip-pill-size,11px);font-weight:400;color:var(--ip-muted,rgba(255,255,255,.65));line-height:14px;padding:var(--ip-pill-pad,4px 8px 2px);border-radius:var(--ip-pill-radius,10px);background:var(--ip-pill,var(--ip-chip,rgba(255,255,255,.08)));white-space:nowrap;font-variant-numeric:tabular-nums}
      .btns{grid-area:btns;display:flex;flex-wrap:wrap;gap:10px;justify-content:flex-end;margin-top:8px}
      button{position:relative;border:0;padding:0;background:none;color:inherit;font-family:inherit;touch-action:manipulation;cursor:pointer;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
      /* 30px to look small, 44px to touch */
      button::after{content:"";position:absolute;inset:-7px -5px}
      .btn,.sensor{height:30px;min-width:30px;border-radius:15px;display:flex;align-items:center;justify-content:center;gap:3px;--mdc-icon-size:18px}
      .btn,.sensor{background:var(--ip-chip,rgba(255,255,255,.08));color:var(--ip-muted,rgba(255,255,255,.65))}
      .sensor{font-size:11px}
      /* plant moisture needs room for its number */
      .sensor.value{padding:0 10px}
      .btn.on,.sensor.on{background:rgba(var(--c),var(--ip-on-alpha,.18));color:var(--ip-on-fg,rgb(var(--c)))}
      .sensor{--c:255,138,60}
      /* dry plant */
      .sensor.low{background:rgba(229,57,53,.2);color:var(--ip-bad,#ff6b68)}
      .off{opacity:.35}
      /* card option phone_hide_pressure: areas whose pressure reading is left out on phones */
      @media (max-width:500px){.phone-hide{display:none}}
    </style>
    <div class="card"><h2>Home</h2><div class="list"></div></div>`;
    const list = root.querySelector('.list');
    let timer, held, x, y;
    const stop = () => clearTimeout(timer);
    list.addEventListener('pointerdown', (e) => {
      const b = e.target.closest('button');
      held = false; stop();
      if (!b) return;
      x = e.clientX; y = e.clientY;
      timer = setTimeout(() => { held = true; this._more(b.dataset.entity); }, 500);
    });
    list.addEventListener('pointermove', (e) => { if (Math.hypot(e.clientX - x, e.clientY - y) > 10) stop(); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((n) => list.addEventListener(n, stop));
    list.addEventListener('scroll', stop);
    list.addEventListener('contextmenu', (e) => e.preventDefault());
    list.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b || held) return;
      if (b.dataset.toggle) this._hass.callService('homeassistant', 'toggle', { entity_id: b.dataset.entity });
      else this._more(b.dataset.entity);
    });
  }

  _more(entityId) {
    this.dispatchEvent(new CustomEvent('hass-more-info', { bubbles: true, composed: true, detail: { entityId } }));
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  // Entities of one area carrying a label.
  _find(area, label) {
    const { entities = {}, devices = {}, states } = this._hass;
    return Object.keys(entities).filter((id) => {
      const e = entities[id];
      return states[id] && !e.hidden && e.labels?.includes(label) && (e.area_id || devices[e.device_id]?.area_id) === area;
    }).sort();
  }

  // Room readings: the area's `thermometer` sensor, and the humidity from the same device (or a `humidity` one).
  _climate(area) {
    const { entities = {}, states } = this._hass;
    const usable = (id) => !['unavailable', 'unknown'].includes(states[id].state);
    const kind = (id, c) => states[id].attributes.device_class === c;
    const temp = this._find(area, 'thermometer').find((id) => kind(id, 'temperature') && usable(id));
    const device = temp && entities[temp].device_id;
    const humidity = (device && Object.keys(entities).find((id) => entities[id].device_id === device && !entities[id].hidden
      && states[id] && kind(id, 'humidity') && usable(id)))
      || this._find(area, 'humidity').find((id) => kind(id, 'humidity') && usable(id));
    return { temp, humidity };
  }

  // Plugs labelled `room_status` get a status icon and are never switched from here (`mosquitos` ones are switches).
  _plugs(area) {
    const { entities = {}, states } = this._hass;
    const meters = this._find(area, 'current_consumption');
    return this._find(area, 'room_status').filter((id) => !entities[id].labels.includes('mosquitos')).map((id) => {
      const device = entities[id].device_id;
      const meter = device ? meters.find((m) => entities[m].device_id === device) : undefined;
      // the meter's own icon wins over the plug's
      return { entity: meter || id, plug: id, above: 4, look: meter && states[meter].attributes.icon ? meter : id };
    });
  }

  // An area is shown when it has at least one thing this card can display.
  _shown(area) {
    const { states } = this._hass;
    const sensed = [['thermometer', 'temperature'], ['humidity', 'humidity']]
      .some(([label, c]) => this._find(area, label).some((id) => states[id].attributes.device_class === c));
    return sensed || ['pressure', 'door', 'current_consumption', 'moisture', 'room_status', ...ORDER]
      .some((label) => this._find(area, label).length);
  }

  _lit(x) {
    const state = this._hass.states[x.entity]?.state;
    return x.entity === x.plug ? state === 'on' : parseFloat(state) > x.above;
  }

  _render() {
    if (!this._hass) return;
    const { states } = this._hass;
    const rooms = Object.values(this._hass.areas || {}).filter((a) => this._shown(a.area_id)).map(({ area_id: area, name, icon }) => ({
      area,
      name,
      icon,
      ...this._climate(area),
      power: this._find(area, 'total_room_consumption')[0],
      pressure: this._find(area, 'pressure').find((id) => states[id].state !== 'unavailable'),
      controls: ORDER.flatMap((l) => this._find(area, l).map((id) => [id, l])),
      doors: this._find(area, 'door'),
      meters: this._find(area, 'current_consumption'),
      status: this._plugs(area),
      plants: this._find(area, 'moisture'),
    }));
    const ids = rooms.flatMap((r) => [r.temp, r.humidity, r.pressure, ...r.meters, ...r.controls.map((c) => c[0]), ...r.doors, ...r.plants, ...r.status.map((x) => x.entity)]);
    const key = rooms.map((r) => r.area + r.name + r.icon + r.power).join() + ids.map((id) => id && id + states[id]?.state).join();
    if (key === this._key) return;
    this._key = key;

    const num = (id) => parseFloat(states[id]?.state);
    const el = (tag, cls, text) => {
      const n = document.createElement(tag);
      n.className = cls;
      if (text !== undefined) n.textContent = text;
      return n;
    };
    const icon = (id) => {
      const i = document.createElement('ha-state-icon');
      i.hass = this._hass;
      i.stateObj = states[id];
      return i;
    };
    const button = (id, cls, toggle) => {
      const s = states[id].state;
      const b = el('button', cls + (s === 'unavailable' ? ' off' : ''));
      b.type = 'button';
      b.dataset.entity = id;
      if (toggle) b.dataset.toggle = '1';
      b.setAttribute('aria-label', states[id].attributes.friendly_name || id);
      b.appendChild(icon(id));
      return b;
    };

    const list = this.shadowRoot.querySelector('.list');
    const scroll = list.scrollTop;
    list.replaceChildren(...rooms.map((r) => {
      const room = el('div', 'room');
      const top = el('div', 'top');
      const active = r.controls.filter(([id]) => !['off', 'unavailable', 'unknown'].includes(states[id].state)).length;
      const on = active > 0;
      const badge = el('span', 'icon' + (on ? ' on' : ''));
      const roomIcon = document.createElement('ha-icon');
      roomIcon.setAttribute('icon', r.icon || 'mdi:home');
      badge.appendChild(roomIcon);
      // status line: what is open, then what is on
      const status = r.doors.filter((id) => states[id].state === 'on').map((id) => {
        const kind = states[id].attributes.device_class;
        return /freezer|fridge/.test(id) ? 'Fridge open' : kind === 'window' ? 'Window open' : 'Door open';
      });
      if (active) status.push(`${active} ${active === 1 ? 'device' : 'devices'} on`);
      const running = r.status.filter((x) => this._lit(x)).length;
      if (running) status.push(`${running} running`);
      if (!status.length) status.push(r.controls.length ? 'All off' : r.status.length ? 'All idle' : 'Sensors only');
      const title = el('div', 'title');
      title.append(el('div', 'name', r.name), el('div', 'status', status.join(' · ')));
      room.append(badge, title);
      // a reading; a tap opens its history
      const pill = (id, text) => {
        const p = el(id ? 'button' : 'span', 'pill', text);
        if (id) { p.type = 'button'; p.dataset.entity = id; }
        top.appendChild(p);
        return p;
      };
      if (num(r.temp) === num(r.temp)) pill(r.temp, `${num(r.temp).toFixed(1)} °C`);
      if (num(r.humidity) === num(r.humidity)) pill(r.humidity, `${Math.round(num(r.humidity))}%`);
      if (num(r.pressure) === num(r.pressure)) {
        const p = pill(r.pressure, `${Math.round(num(r.pressure))} ${states[r.pressure].attributes.unit_of_measurement}`);
        if (this._config.phone_hide_pressure?.includes(r.area)) p.classList.add('phone-hide');
      }
      // watts open the room's total sensor, or the meter when there is only one
      if (r.meters.length) pill(states[r.power] ? r.power : r.meters.length === 1 ? r.meters[0] : null, `${Math.round(r.meters.reduce((sum, id) => sum + (num(id) || 0), 0))} W`);
      room.appendChild(top);

      if (r.controls.length || r.doors.length || r.plants.length || r.status.length) {
        const row = el('div', 'btns');
        const doors = () => r.doors.forEach((id) => row.appendChild(button(id, 'sensor' + (states[id].state === 'on' ? ' on' : ''), false)));
        const firstLight = r.controls.findIndex(([, l]) => l !== 'ac_unit');
        for (const [index, [id, label]] of r.controls.entries()) {
          if (index === firstLight) doors();
          const s = states[id].state;
          const on = !['off', 'unavailable', 'unknown'].includes(s);
          const b = button(id, 'btn' + (on ? ' on' : ''), label !== 'ac_unit');
          b.style.setProperty('--c', COLOR[label]);
          if (label !== 'ac_unit') b.setAttribute('aria-pressed', String(on));
          row.appendChild(b);
        }
        if (firstLight < 0) doors();
        for (const id of r.plants) {
          const b = button(id, 'sensor value' + (num(id) < 40 ? ' low' : ''), false);
          b.append(`${Math.round(num(id))}%`);
          row.appendChild(b);
        }
        // status only: lit above a power reading, a tap opens details and never switches
        for (const x of r.status) {
          if (!states[x.entity]) continue;
          const b = el('button', 'sensor' + (this._lit(x) ? ' on' : '') + (states[x.entity].state === 'unavailable' ? ' off' : ''));
          b.type = 'button';
          b.dataset.entity = x.entity;
          b.style.setProperty('--c', COLOR.lights);
          b.setAttribute('aria-label', states[x.plug].attributes.friendly_name || x.plug);
          b.appendChild(icon(x.look));
          row.appendChild(b);
        }
        room.appendChild(row);
      }
      // no buttons: centre the readings on the whole row
      if (!room.querySelector('.btns')) top.style.gridRow = '1 / -1';
      return room;
    }));
    list.scrollTop = scroll;
  }

  getCardSize() { return 12; }
}

customElements.define('ipad-rooms-card', IpadRoomsCard);
