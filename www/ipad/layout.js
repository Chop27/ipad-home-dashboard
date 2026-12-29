// Sky behind the cards: the sun picks the time of day, your weather entity the sky type, the Moon integration the phase.
// Card options `weather_entity` and `moon_entity` override the automatic choice.
// Preview with ?sky=day|night|sunrise|sunset, ?weather=clear|partly|overcast|rain|snow|storm, ?moon=waxing-crescent|first-quarter|waxing-gibbous|full|waning-gibbous|last-quarter|waning-crescent|none. ?blur=off turns the card blur off.
const BG = '/local/ipad/bg';
const BG_V = 3; // bump when an image is replaced
const TIMES = ['day', 'night', 'sunrise', 'sunset'];
const WEATHER = {
  sunny: 'clear', 'clear-night': 'clear', partlycloudy: 'partly', cloudy: 'overcast', windy: 'overcast', fog: 'overcast',
  rainy: 'rain', lightning: 'storm', snowy: 'snow', 'snowy-rainy': 'snow',
};
const SKY_TYPES = ['clear', 'partly', 'overcast', 'rain', 'snow', 'storm'];
// Home Assistant's phase -> picture (moon-<name>.png). A new moon shows nothing.
const MOONS = {
  waxing_crescent: 'waxing-crescent', first_quarter: 'first-quarter', waxing_gibbous: 'waxing-gibbous', full_moon: 'full',
  waning_gibbous: 'waning-gibbous', last_quarter: 'last-quarter', waning_crescent: 'waning-crescent',
};

// Card styles. 'weather' sets nothing, so each card keeps its own look (the fallback in every var()).
// 'light' and 'dark' are flat: no gradients or glows. Each device remembers its own choice.
const STYLE_KEY = 'ipad-style';
const FLAT = {
  '--glass-blur': 'none', '--ip-blur': 'none', '--ip-shadow': 'none', '--ip-tshadow': 'none', '--ip-glow': 'none',
  '--ip-tile-shadow': 'none', '--ip-tile-tv': '#2b2d31', '--ip-tile-grey': '#8a8a8e', '--ip-tile-blue': '#0a9bd1',
  '--ip-tile-ac': '#3aa7d9', '--ip-tile-vacuum': '#141414', '--ip-tile-red': '#d9264f',
  // Rooms: something that is on is a solid circle with a dark icon
  '--ip-amber': '242,184,36', '--ip-on-alpha': '1', '--ip-on-fg': '#2a1f00',
  // the speaker card stays red
  '--ip-spk': '#cd2048', '--ip-spk-text': '#fff', '--ip-spk-muted': 'rgba(255,255,255,.75)', '--ip-spk-chip': 'rgba(0,0,0,.16)',
  '--ip-spk-line': 'transparent', '--ip-spk-track': 'rgba(255,255,255,.35)',
};
const flat = (bg, card, line, inner, chip, text, muted, extra) => ({
  bg,
  vars: {
    ...FLAT, '--glass-fill': card, '--ip-card': card, '--ip-panel': card, '--ip-line': line, '--ip-inner': inner, '--ip-chip': chip,
    '--ip-text': text, '--ip-muted': muted, '--ip-icon': muted, '--ip-seg': inner, '--ip-track': chip, '--ip-thumb': chip,
    '--ip-sel-bg': text, '--ip-sel-fg': card, ...extra,
  },
});
const THEMES = {
  light: flat('#eceef1', '#ffffff', '#e2e4e9', '#f4f5f7', '#e8eaee', '#15171c', '#676c77', {
    // darker status colours, readable on white
    '--ip-cyan': '2,119,189', '--ip-ok': '#1a8a45', '--ip-warn': '#a86f00',
    '--ip-bad': '#c62828', '--ip-pink': '#c2185b', '--ip-alert-yellow': '#d99a00', '--ip-tile-plain': '#8e8e93',
    // Rooms readings: small round white pills
    '--ip-pill': '#ffffff', '--ip-pill-size': '10.5px', '--ip-pill-pad': '2px 7px', '--ip-pill-radius': '9px',
    // the white weather icons are swapped for grey ones
    '--ip-wx-white': 'none', '--ip-wx-light': 'inline',
  }),
  dark: flat('#0e0f11', '#17181b', '#27292e', '#1f2125', '#2c2e33', '#f1f1f3', '#93959d', { '--ip-tile-plain': '#45474e' }),
};
const THEME_VARS = [...new Set([...Object.values(THEMES).flatMap((t) => Object.keys(t.vars)), '--glass-fill'])];

// Full-screen grid: top bar, then 40/30/30 columns over two rows. The page itself does not scroll.
class IpadLayout extends HTMLElement {
  setConfig(config) {
    if (!Array.isArray(config.cards)) throw new Error('cards is required');
    this._config = config;
    this._cards = [];
    if (!this.shadowRoot) this.addEventListener('ipad-style', (e) => this._applyStyle(e.detail));
    const root = this.shadowRoot || this.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>
      :host{display:block}
      .sky{position:fixed;inset:0;z-index:0;background:#0b1430 center top/cover no-repeat}
      .moon{position:absolute;top:1px;left:calc(40% - 75px);width:130px;height:130px}
      .moon[hidden]{display:none}
      .grid{position:relative;z-index:1;box-sizing:border-box;display:grid;gap:12px;padding:8px 14px;grid-template-columns:minmax(0,4fr) minmax(0,3fr) minmax(0,3fr);grid-template-rows:auto minmax(0,1fr) minmax(0,1fr) 56px}
      .cell{min-width:0;min-height:0;--ipad-h:100%}
      .stack{display:flex;flex-direction:column;gap:12px}
      @media (max-width:900px){.grid{display:flex;flex-direction:column;height:auto!important}.cell{--ipad-h:auto;flex:none!important}}
      /* Phones, up to an iPhone Pro Max: one column in each card's phone order, no card taller than 410px. */
      @media (max-width:500px){.stack{display:contents}.cell{order:var(--phone-order,0);--ipad-max:410px;--weather-h:auto;--weather-daily-pad:10px 0 0;--weather-row-pad:3px}.cell:empty{display:none}}
    </style><div class="sky"><img class="moon" alt="" hidden></div><div class="grid"></div>`;
    this._applyStyle(localStorage.getItem(STYLE_KEY));
    this._build();
  }

  // The top bar's selector sends 'ipad-style'; anything unknown means the weather look.
  _applyStyle(style) {
    const theme = THEMES[style];
    this._theme = theme;
    THEME_VARS.forEach((name) => this.style.removeProperty(name));
    Object.entries(theme?.vars || {}).forEach(([name, value]) => this.style.setProperty(name, value));
    const sky = this.shadowRoot.querySelector('.sky');
    sky.style.backgroundImage = theme ? 'none' : '';
    sky.style.backgroundColor = theme ? theme.bg : '';
    sky.querySelector('.moon').hidden = true;
    delete sky.dataset.sky; // repaint
    if (this._hass) this._paintSky(this._hass);
  }

  async _build() {
    const grid = this.shadowRoot.querySelector('.grid');
    const cell = (parent) => {
      const c = document.createElement('div');
      c.className = 'cell';
      parent.appendChild(c);
      return c;
    };
    // A column can split its own height ({ area, stack: [{ card, size }] }) without moving the grid rows.
    const slots = this._config.cards.flatMap((conf) => {
      const outer = cell(grid);
      outer.style.gridArea = conf.area;
      const order = (el, entry) => { if (entry.phone != null) el.style.setProperty('--phone-order', entry.phone); };
      order(outer, conf);
      if (!conf.stack) return [{ holder: outer, card: conf.card, stretch: outer.style.gridRowStart !== '1' }];
      outer.classList.add('stack');
      return conf.stack.map(({ card, size, phone }) => {
        const holder = cell(outer);
        order(holder, { phone });
        holder.style.flex = `${size} 1 0`;
        // An entry without a card keeps that share of the column free.
        return { holder, card, stretch: true };
      }).filter((slot) => slot.card);
    });
    const helpers = await window.loadCardHelpers();
    await Promise.all(slots.map(async ({ holder, card, stretch }, i) => {
      if (card.type.startsWith('custom:')) await customElements.whenDefined(card.type.slice(7));
      const el = helpers.createCardElement(card);
      el.style.display = 'block';
      if (stretch) el.style.height = 'var(--ipad-h,auto)';
      if (this._hass) el.hass = this._hass;
      this._cards[i] = el;
      holder.replaceChildren(el);
    }));
  }

  set hass(hass) {
    this._hass = hass;
    this._paintSky(hass);
    this._cards.forEach((c) => { c.hass = hass; });
  }

  _paintSky(hass) {
    const el = this.shadowRoot?.querySelector('.sky');
    if (!el || this._theme) return;
    const query = new URLSearchParams(window.location.search);
    const asked = (key, allowed, fallback) => (allowed.includes(query.get(key)) ? query.get(key) : fallback);
    const { elevation = -90, rising } = hass.states['sun.sun']?.attributes || {};
    // Within 6 degrees of the horizon is about half an hour either side of sunrise or sunset.
    const time = asked('sky', TIMES, elevation > 6 ? 'day' : elevation < -6 ? 'night' : rising ? 'sunrise' : 'sunset');
    const weather = this._config?.weather_entity || Object.keys(hass.states).filter((id) => id.startsWith('weather.')).sort()[0];
    const condition = hass.states[weather]?.state;
    const { entities = {} } = hass;
    const moonId = this._config?.moon_entity || Object.keys(entities).find((id) => entities[id].platform === 'moon');
    const type = asked('weather', SKY_TYPES, WEATHER[condition] || 'overcast');
    const phase = asked('moon', [...Object.values(MOONS), 'none'], MOONS[hass.states[moonId]?.state] || 'none');
    const moon = time === 'night' && (type === 'clear' || type === 'partly') && phase !== 'none' ? phase : '';
    const fog = type === 'overcast' && condition === 'fog' && !query.has('weather');
    const key = [time, type, moon, fog].join();
    if (el.dataset.sky === key) return;
    el.dataset.sky = key;

    const twilight = time === 'sunrise' || time === 'sunset';
    const layers = [];
    // Darkens the strip behind the name pills and the clock on the bright skies.
    if (time !== 'night' && type !== 'rain' && type !== 'storm') layers.push('linear-gradient(180deg,rgba(5,12,30,.45),rgba(5,12,30,0) 120px)');
    if (fog) layers.push('linear-gradient(rgba(200,208,220,.22),rgba(200,208,220,.22))');
    let file = `${type}-${time}`;
    if (type === 'storm') file = 'storm';
    else if (twilight && (type === 'clear' || type === 'partly')) file = `${type}-sunrise`; // one picture for both
    else if (twilight) {
      file = `${type}-${elevation > 0 ? 'day' : 'night'}`;
      layers.push('linear-gradient(180deg,rgba(255,140,90,.22),rgba(255,140,90,.06))');
    }
    layers.push(`url(${BG}/${file}.jpg?v=${BG_V})`);
    el.style.backgroundImage = layers.join(',');
    // See-through navy cards with a very light blur. No colour boost: saturate() is what turned the skies neon.
    this.style.setProperty('--glass-fill', 'rgba(8,20,42,.42)');
    this.style.setProperty('--glass-blur', new URLSearchParams(window.location.search).get('blur') === 'off' ? 'none' : 'blur(6px)');
    const img = el.querySelector('.moon');
    img.hidden = !moon;
    if (moon) img.src = `${BG}/moon-${moon}.png?v=${BG_V}`;
  }

  connectedCallback() {
    this._fit = () => {
      const grid = this.shadowRoot?.querySelector('.grid');
      // Start the sky where the dashboard starts, so it never covers the HA sidebar.
      const sky = this.shadowRoot?.querySelector('.sky');
      if (sky) sky.style.left = `${this.getBoundingClientRect().left}px`;
      if (grid) grid.style.height = `${Math.max(560, window.innerHeight - this.getBoundingClientRect().top)}px`;
    };
    window.addEventListener('resize', this._fit);
    // Hiding the HA sidebar moves the dashboard without a window resize.
    this._observer = new ResizeObserver(this._fit);
    this._observer.observe(this);
    // The header can be hidden shortly after the first paint, so measure again.
    this._timers = [0, 300, 1500].map((ms) => setTimeout(this._fit, ms));
  }

  disconnectedCallback() {
    window.removeEventListener('resize', this._fit);
    this._observer.disconnect();
    this._timers.forEach(clearTimeout);
  }

  getCardSize() { return 20; }
}

customElements.define('ipad-layout', IpadLayout);
