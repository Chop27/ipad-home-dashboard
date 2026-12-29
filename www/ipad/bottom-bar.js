// Bottom bar: lights, plugs and batteries. Each pill opens a plain list (no blur).
const AMBER = '234,179,8', RED = '229,57,53', GREY = '';
const LOW = 25;
const GROUPS = [
  { id: 'lights', name: 'Lights', icon: 'mdi:lightbulb-on', labels: ['lights'] },
  { id: 'plugs', name: 'Smart Plugs', icon: 'mdi:power-socket-de', labels: ['on_off_plugs', 'mosquitos'] },
  { id: 'batteries', name: 'Batteries', icon: 'mdi:battery-alert', labels: ['battery'] },
];
// Plugs with any other label are shown but never switched (PC, server, fridge...).
const SWITCHABLE_PLUG = 'mosquitos';

class IpadBottomBar extends HTMLElement {
  setConfig() {
    this._key = null;
    this._open = null;
    const root = this.shadowRoot || this.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>
      /* inline by default, which pushes the icon off centre in its box */
      ha-state-icon{display:flex}
      :host{display:block;color:var(--ip-text,#fff);font-family:-apple-system,BlinkMacSystemFont,'SF Pro Text','Helvetica Neue',var(--ha-font-family-body,Roboto),sans-serif}
      button{border:0;color:inherit;font-family:inherit;text-align:left;touch-action:manipulation;cursor:pointer;-webkit-user-select:none;user-select:none}
      .bar{display:flex;gap:8px;align-items:center;height:100%}
      .pill{display:flex;align-items:center;gap:10px;height:50px;padding:0 12px 0 6px;border-radius:25px;background:var(--glass-fill,rgba(255,255,255,.08));-webkit-backdrop-filter:var(--glass-blur,blur(28px) saturate(190%));backdrop-filter:var(--glass-blur,blur(28px) saturate(190%));border:1px solid var(--ip-line,rgba(255,255,255,.08));border-top-color:var(--ip-line,rgba(255,255,255,.26));border-left-color:var(--ip-line,rgba(255,255,255,.26));box-shadow:var(--ip-shadow,inset 0 1px 1px rgba(255,255,255,.18),0 8px 28px rgba(0,0,0,.22));text-shadow:var(--ip-tshadow,0 1px 3px rgba(0,0,0,.22))}
      .i{flex:none;width:36px;height:36px;border-radius:50%;display:grid;place-items:center;background:var(--ip-chip,rgba(255,255,255,.08));color:var(--ip-muted,rgba(255,255,255,.65));--mdc-icon-size:20px}
      .i.on{background:rgba(var(--c),.18);color:rgb(var(--c))}
      /* same look as the top bar pills: solid circle, white icon, coloured status */
      .pill .i{width:36px;height:36px;background:var(--ip-chip,rgba(255,255,255,.14));color:var(--ip-muted,#fff);--mdc-icon-size:20px}
      .pill .i.on{background:rgb(var(--c));color:#fff}
      /* same width as the original dashboard's pills */
      .pill{flex:none;box-sizing:border-box;width:180px;padding-right:12px}
      .pill>span:last-child{min-width:0}
      .pill b,.pill small{overflow:hidden;text-overflow:ellipsis}
      b{display:block;font-size:13px;font-weight:500;line-height:16px;white-space:nowrap}
      small{display:block;font-size:11px;line-height:14px;color:var(--ip-muted,rgba(255,255,255,.65));white-space:nowrap}
      .shade{position:fixed;inset:0;z-index:5;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.65)}
      .shade[hidden]{display:none}
      .panel{box-sizing:border-box;width:min(640px,calc(100vw - 32px));max-height:80vh;display:flex;flex-direction:column;gap:12px;padding:14px;border-radius:24px;background:var(--ip-panel,#15151f);border:1px solid var(--ip-line,rgba(255,255,255,.14))}
      header{display:flex;align-items:center;justify-content:space-between;font-size:15px;font-weight:600;padding-left:6px}
      .x{width:44px;height:44px;border-radius:50%;background:var(--ip-chip,rgba(255,255,255,.08));display:grid;place-items:center}
      .rows{min-height:0;overflow-y:auto;display:grid;grid-template-columns:1fr 1fr;gap:8px}
      .row{display:flex;align-items:center;gap:10px;min-height:54px;min-width:0;padding:0 12px 0 9px;border-radius:16px;background:var(--ip-inner,rgba(255,255,255,.05))}
      .row span:last-child{min-width:0}
      .row b{font-weight:500;font-size:13px;overflow:hidden;text-overflow:ellipsis}
      div.row{cursor:default}
      .off{opacity:.4}
      @media (max-width:600px){.rows{grid-template-columns:1fr}.bar{flex-wrap:wrap}}
      /* Phones: all three on one line. */
      @media (max-width:500px){
        .bar{flex-wrap:nowrap;gap:6px}
        .pill{flex:1 1 auto;width:auto;min-width:0;gap:6px;padding:0 6px 0 4px}
        .pill .i{width:30px;height:30px;--mdc-icon-size:18px}
        .pill b{font-size:12px}
        .pill small{font-size:10px}
      }
    </style>
    <div class="bar"></div>
    <div class="shade" hidden><div class="panel"><header><span></span><button type="button" class="x" aria-label="Close"><ha-icon icon="mdi:close"></ha-icon></button></header><div class="rows"></div></div></div>`;
    root.querySelector('.bar').addEventListener('click', (e) => {
      const pill = e.target.closest('button');
      if (pill) this._show(pill.dataset.group);
    });
    const shade = root.querySelector('.shade');
    shade.addEventListener('click', (e) => {
      if (e.target === shade || e.target.closest('.x')) return this._show(null);
      const row = e.target.closest('button.row');
      if (!row) return;
      const entityId = row.dataset.entity;
      if (this._open === 'batteries') {
        this._show(null);
        this.dispatchEvent(new CustomEvent('hass-more-info', { bubbles: true, composed: true, detail: { entityId } }));
      } else this._hass.callService('homeassistant', 'toggle', { entity_id: entityId });
    });
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  _show(group) {
    this._open = group;
    this._key = null;
    this._render();
  }

  _items(group) {
    const { entities = {}, states } = this._hass;
    return Object.keys(entities)
      .filter((id) => states[id] && !entities[id].hidden && group.labels.some((l) => entities[id].labels?.includes(l)))
      .sort((a, b) => (group.id === 'batteries'
        ? (parseFloat(states[a].state) || 0) - (parseFloat(states[b].state) || 0)
        : a.localeCompare(b)));
  }

  _render() {
    if (!this._hass) return;
    const { states, entities = {} } = this._hass;
    const groups = GROUPS.map((g) => ({ ...g, items: this._items(g) }));
    const key = this._open + groups.flatMap((g) => g.items.map((id) => id + states[id].state)).join();
    if (key === this._key) return;
    this._key = key;

    const isOn = (g, id) => (g.id === 'batteries' ? parseFloat(states[id].state) < LOW : states[id].state === 'on');
    const tint = (g) => (g.id === 'batteries' ? RED : AMBER);
    const item = (tag, cls, icon, color, title, sub) => {
      const n = document.createElement(tag);
      n.className = cls;
      if (tag === 'button') n.type = 'button';
      const i = document.createElement('span');
      i.className = 'i' + (color ? ' on' : '');
      n.style.setProperty('--c', color);
      i.appendChild(icon);
      const text = document.createElement('span');
      const b = document.createElement('b');
      b.textContent = title;
      const small = document.createElement('small');
      small.textContent = sub;
      text.append(b, small);
      n.append(i, text);
      return n;
    };
    const mdi = (name) => {
      const i = document.createElement('ha-icon');
      i.setAttribute('icon', name);
      return i;
    };

    this.shadowRoot.querySelector('.bar').replaceChildren(...groups.map((g) => {
      const n = g.items.filter((id) => isOn(g, id)).length;
      const sub = g.id === 'batteries' ? `${n} low of ${g.items.length}` : `${n} of ${g.items.length} on`;
      const pill = item('button', 'pill', mdi(g.icon), n ? tint(g) : GREY, g.name, sub);
      pill.dataset.group = g.id;
      return pill;
    }));

    const shade = this.shadowRoot.querySelector('.shade');
    const open = groups.find((g) => g.id === this._open);
    shade.hidden = !open;
    if (!open) return;
    shade.querySelector('header span').textContent = open.name;
    const rows = shade.querySelector('.rows');
    const scroll = rows.scrollTop;
    rows.replaceChildren(...open.items.map((id) => {
      const s = states[id];
      const tap = open.id !== 'plugs' || entities[id].labels.includes(SWITCHABLE_PLUG);
      const icon = document.createElement('ha-state-icon');
      icon.hass = this._hass;
      icon.stateObj = s;
      let sub = s.state === 'on' ? 'On' : s.state === 'off' ? 'Off' : 'Unavailable';
      if (open.id === 'batteries') sub = Number.isNaN(parseFloat(s.state)) ? 'Unavailable' : `${Math.round(s.state)}%`;
      if (!tap) sub += ' · status only';
      let name = s.attributes.friendly_name || id;
      if (open.id === 'batteries') name = name.replace(/ battery$/i, '');
      const row = item(tap ? 'button' : 'div', 'row' + (s.state === 'unavailable' ? ' off' : ''), icon, isOn(open, id) ? tint(open) : GREY, name, sub);
      row.dataset.entity = id;
      return row;
    }));
    rows.scrollTop = scroll;
  }

  getCardSize() { return 1; }
}

customElements.define('ipad-bottom-bar', IpadBottomBar);
