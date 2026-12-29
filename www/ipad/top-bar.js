// Top bar: date, people and alert chips, clock. No blur; redraws only on change.
// People are every visible person in Home Assistant; the chip icon is the person's own icon.
// Alerts come from the card option `alerts`: a list of { entity, name, label, icon, color, dismiss }.
// A chip shows while its entity is on. `dismiss: true` (input_boolean helpers) turns it off on tap.
const GREEN = '#2bbf5e', BLUE = '#1e88e5', ORANGE = '#eab308', RED = '#e53935';
const COLORS = { green: GREEN, blue: BLUE, orange: ORANGE, red: RED };
// Style selector, left of the date and clock. ipad-layout applies the choice.
const STYLES = [['light', 'Light', 'mdi:white-balance-sunny'], ['dark', 'Dark', 'mdi:weather-night'], ['weather', 'Weather', 'mdi:weather-partly-cloudy']];

class IpadTopBar extends HTMLElement {
  setConfig(config) {
    this._alerts = config?.alerts || [];
    this._key = null;
    const root = this.shadowRoot || this.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>
      :host{display:block}
      .bar{display:flex;align-items:center;gap:16px;min-height:66px;color:var(--ip-text,var(--primary-text-color,#fff));font-family:-apple-system,BlinkMacSystemFont,'SF Pro Text','Helvetica Neue',var(--ha-font-family-body,Roboto),sans-serif}
      button.menu,button.look{flex:none;width:50px;padding:0;justify-content:center;--mdc-icon-size:24px}
      .style{position:relative;flex:none}
      .shade{position:fixed;inset:0;z-index:5}
      .pick{position:absolute;top:56px;right:0;z-index:6;width:170px;display:flex;flex-direction:column;gap:4px;padding:6px;border-radius:22px;background:var(--ip-panel,#15151f);border:1px solid var(--ip-line,rgba(255,255,255,.14));text-shadow:none}
      .pick button{height:44px;padding:0 12px;gap:10px;border:0;border-radius:16px;background:none;-webkit-backdrop-filter:none;backdrop-filter:none;box-shadow:none;text-shadow:none;font-size:14px;--mdc-icon-size:20px}
      .pick button[aria-checked=true]{background:var(--ip-chip,rgba(255,255,255,.14))}
      .pick[hidden],.shade[hidden]{display:none}
      .when{text-align:right;white-space:nowrap}
      .date{font-size:16px;line-height:20px;color:var(--ip-muted,rgba(255,255,255,.65))}
      .chips{flex:1;min-width:0;display:flex;flex-wrap:wrap;gap:8px}
      button{display:flex;align-items:center;gap:10px;height:50px;padding:0 12px 0 6px;border-radius:25px;background:var(--glass-fill,rgba(255,255,255,.08));-webkit-backdrop-filter:var(--glass-blur,blur(28px) saturate(190%));backdrop-filter:var(--glass-blur,blur(28px) saturate(190%));border:1px solid var(--ip-line,rgba(255,255,255,.08));border-top-color:var(--ip-line,rgba(255,255,255,.26));border-left-color:var(--ip-line,rgba(255,255,255,.26));box-shadow:var(--ip-shadow,inset 0 1px 1px rgba(255,255,255,.18),0 8px 28px rgba(0,0,0,.22));text-shadow:var(--ip-tshadow,0 1px 3px rgba(0,0,0,.22));color:inherit;font-family:inherit;text-align:left;touch-action:manipulation;cursor:pointer}
      /* the original dashboard's 180px pills, a little narrower when that keeps six on one line beside the style button */
      .chips button{flex:1 1 165px;max-width:180px;padding-right:12px}
      .chips button>span:last-child{min-width:0}
      .chips b,.chips small{overflow:hidden;text-overflow:ellipsis}
      .i{width:36px;height:36px;border-radius:50%;display:grid;place-items:center;color:#fff;--mdc-icon-size:20px}
      b{display:block;font-size:13px;font-weight:500;line-height:16px;white-space:nowrap}
      small{display:block;font-size:11px;line-height:14px;color:var(--ip-muted,rgba(255,255,255,.65));white-space:nowrap}
      .clock{font-size:38px;line-height:42px;font-weight:400;font-variant-numeric:tabular-nums}
      /* Phones: menu and clock, then who is home, then notifications. */
      @media (max-width:500px){
        .bar{flex-wrap:wrap;justify-content:space-between;row-gap:8px}
        .style{margin-left:auto}
        .chips{order:1;flex:0 0 100%;display:grid;grid-template-columns:1fr 1fr}
        .chips:empty{display:none}
        .chips button{max-width:none;min-width:0}
        .chips button.person+button:not(.person){grid-column-start:1}
      }
    </style>
    <div class="bar"><button type="button" class="menu" aria-label="Show or hide the sidebar"><ha-icon icon="mdi:menu"></ha-icon></button><div class="chips"></div><div class="style"><button type="button" class="look" aria-haspopup="true" aria-expanded="false"><ha-icon></ha-icon></button><div class="shade" hidden></div><div class="pick" role="menu" hidden>${STYLES.map(([id, label, icon]) => `<button type="button" role="menuitemradio" data-style="${id}"><ha-icon icon="${icon}"></ha-icon>${label}</button>`).join('')}</div></div><div class="when"><div class="date"></div><div class="clock"></div></div></div>`;
    // Docks or hides Home Assistant's sidebar (remembered per device). On narrow screens it is a drawer, so open that.
    root.querySelector('.menu').addEventListener('click', () => {
      const hidden = this._hass.dockedSidebar === 'always_hidden';
      const drawer = !hidden && window.matchMedia('(max-width: 870px)').matches;
      this.dispatchEvent(new CustomEvent(drawer ? 'hass-toggle-menu' : 'hass-dock-sidebar', { bubbles: true, composed: true, detail: drawer ? {} : { dock: hidden ? 'auto' : 'always_hidden' } }));
    });
    const look = root.querySelector('.look');
    const pick = root.querySelector('.pick');
    const shade = root.querySelector('.shade');
    const open = (show) => {
      pick.hidden = shade.hidden = !show;
      look.setAttribute('aria-expanded', String(show));
    };
    const show = (style) => {
      const [id, label, icon] = STYLES.find(([name]) => name === style) || STYLES[2];
      look.querySelector('ha-icon').setAttribute('icon', icon);
      look.setAttribute('aria-label', `Style: ${label}`);
      pick.querySelectorAll('button').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.style === id)));
    };
    show(localStorage.getItem('ipad-style'));
    look.addEventListener('click', () => open(pick.hidden));
    shade.addEventListener('click', () => open(false));
    pick.addEventListener('click', (e) => {
      const style = e.target.closest('button')?.dataset.style;
      if (!style) return;
      localStorage.setItem('ipad-style', style);
      show(style);
      open(false);
      this.dispatchEvent(new CustomEvent('ipad-style', { bubbles: true, composed: true, detail: style }));
    });
    root.querySelector('.chips').addEventListener('click', (e) => {
      const chip = e.target.closest('button');
      if (!chip) return;
      const entityId = chip.dataset.entity;
      if (chip.dataset.dismiss) this._hass.callService('input_boolean', 'turn_off', { entity_id: entityId });
      else this.dispatchEvent(new CustomEvent('hass-more-info', { bubbles: true, composed: true, detail: { entityId } }));
    });
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  connectedCallback() { this._tick(); }

  disconnectedCallback() { clearTimeout(this._timer); }

  // Fires just after each minute changes.
  _tick() {
    clearTimeout(this._timer);
    const now = new Date();
    const root = this.shadowRoot;
    if (root) {
      root.querySelector('.clock').textContent = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
      root.querySelector('.date').textContent = now.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    }
    this._timer = setTimeout(() => this._tick(), 60050 - (now.getSeconds() * 1000 + now.getMilliseconds()));
  }

  _render() {
    const states = this._hass.states;
    const { entities = {} } = this._hass;
    const people = Object.keys(states).filter((id) => id.startsWith('person.') && !entities[id]?.hidden).sort();
    const chips = people.map((id) => {
      const { state, attributes } = states[id];
      const home = state === 'home';
      return [id, attributes.friendly_name || id.slice(7), home ? 'Home' : 'Away', attributes.icon || 'mdi:account', home ? GREEN : BLUE, false];
    }).concat(this._alerts.filter((a) => states[a.entity]?.state === 'on')
      .map((a) => [a.entity, a.name || states[a.entity].attributes.friendly_name, a.label || '', a.icon || 'mdi:alert', COLORS[a.color] || a.color || RED, a.dismiss]));
    const key = chips.map((c) => c.slice(0, 4).join()).join();
    if (key === this._key) return;
    this._key = key;
    this.shadowRoot.querySelector('.chips').replaceChildren(...chips.map(([id, name, label, icon, color, dismiss]) => {
      const b = document.createElement('button');
      b.type = 'button';
      if (id.startsWith('person.')) b.className = 'person';
      b.style.setProperty('--c', color);
      b.dataset.entity = id;
      if (dismiss) b.dataset.dismiss = '1';
      b.innerHTML = `<span class="i" style="background:${color}"><ha-icon icon="${icon}"></ha-icon></span><span><b></b><small>${label}</small></span>`;
      b.querySelector('b').textContent = name;
      return b;
    }));
  }

  getCardSize() { return 1; }
}

customElements.define('ipad-top-bar', IpadTopBar);
