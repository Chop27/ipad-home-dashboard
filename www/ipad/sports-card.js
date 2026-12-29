// Matches card: one tab per league you have in Team Tracker, with the full round read from ESPN.
// Add a league there (team `*`) and it shows up here; its tab is named after the sensor.
const ESPN = 'https://site.api.espn.com/apis/site/v2/sports';
const DAY = 86400000;

const when = (date, zone, opts) => new Intl.DateTimeFormat('en-GB', { timeZone: zone, ...opts }).format(new Date(date));
const side = (event, homeAway) => event.competitions[0].competitors.find((c) => c.homeAway === homeAway);

// ESPN gives no round number: matches belong to one jornada until a team repeats or there is a 3 day gap.
function nextJornada(events, now) {
  const rounds = [];
  let round = null;
  for (const e of [...events].sort((a, b) => new Date(a.date) - new Date(b.date))) {
    const teams = e.competitions[0].competitors.map((c) => c.team.id);
    if (!round || teams.some((t) => round.teams.has(t)) || new Date(e.date) - round.last > 3 * DAY) {
      round = { teams: new Set(), events: [], last: 0 };
      rounds.push(round);
    }
    teams.forEach((t) => round.teams.add(t));
    round.events.push(e);
    round.last = new Date(e.date);
  }
  // Keep a finished jornada until the morning after its last match.
  return (rounds.find((r) => now - r.last < 0.5 * DAY) || { events: [] }).events;
}

class IpadSportsCard extends HTMLElement {
  setConfig() {
    this._tab = null;
    this._key = null;
    this._leagues = [];
    this._data = {};
    const root = this.shadowRoot || this.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>
      :host{display:block;height:var(--ipad-h,auto)}
      .card{box-sizing:border-box;height:var(--ipad-h,380px);max-height:var(--ipad-max,none);display:flex;flex-direction:column;padding:5px 10px 10px;border-radius:24px;background:var(--glass-fill,rgba(255,255,255,.08));-webkit-backdrop-filter:var(--glass-blur,blur(28px) saturate(190%));backdrop-filter:var(--glass-blur,blur(28px) saturate(190%));border:1px solid var(--ip-line,rgba(255,255,255,.08));border-top-color:var(--ip-line,rgba(255,255,255,.26));border-left-color:var(--ip-line,rgba(255,255,255,.26));box-shadow:var(--ip-shadow,inset 0 1px 1px rgba(255,255,255,.18),0 8px 28px rgba(0,0,0,.22));text-shadow:var(--ip-tshadow,0 1px 3px rgba(0,0,0,.22));color:var(--ip-text,#fff);font-family:-apple-system,BlinkMacSystemFont,'SF Pro Text','Helvetica Neue',var(--ha-font-family-body,Roboto),sans-serif}
      header{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 0 4px 10px}
      h2{margin:0;font-size:15px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .tabs.many{flex:0 1 auto;min-width:0;overflow-x:auto;scrollbar-width:none}
      .tabs[hidden]{display:none}
      .tabs{flex:none;display:flex;padding:2px;border-radius:18px;background:var(--ip-seg,rgba(0,0,0,.22));border:1px solid var(--ip-line,rgba(255,255,255,.08))}
      button{position:relative;height:30px;padding:0 13px;border:0;border-radius:15px;background:none;color:var(--ip-muted,rgba(255,255,255,.65));font-family:inherit;font-size:12px;font-weight:500;touch-action:manipulation;cursor:pointer;-webkit-user-select:none;user-select:none}
      button::after{content:"";position:absolute;inset:-7px 0}
      button[aria-selected=true]{background:var(--ip-sel-bg,#f2f2f7);color:var(--ip-sel-fg,#14141c)}
      .week{font-size:10px;font-weight:600;letter-spacing:1px;text-transform:uppercase;text-align:center;color:var(--ip-muted,rgba(255,255,255,.65));padding:6px 0 2px}
      .list{flex:1;min-height:0;overflow-y:auto;margin:0 -6px 0 0;padding-right:10px}
      .list::-webkit-scrollbar{width:4px}.list::-webkit-scrollbar-thumb{background:var(--ip-thumb,rgba(255,255,255,.2));border-radius:2px}
      .match{display:grid;grid-template-columns:minmax(0,1fr) 70px minmax(0,1fr);align-items:center;min-height:46px;border-bottom:1px solid var(--ip-line,rgba(255,255,255,.1))}
      .match:last-child{border-bottom:0}
      .team{display:flex;align-items:center;gap:10px;min-width:0;font-size:13px;font-weight:500}
      .team.home{justify-content:flex-end}
      .team span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .team img{width:28px;height:28px;flex:none;object-fit:contain}
      .mid{display:flex;flex-direction:column;align-items:center;gap:4px}
      .mid b{font-size:13px;line-height:15px;font-weight:600;white-space:nowrap}
      .mid small{font-size:11px;line-height:12px;color:var(--ip-muted,rgba(255,255,255,.65));white-space:nowrap}
      .live b{padding:2px 6px;border-radius:7px;background:rgba(255,50,50,.2);border:1px solid rgba(255,80,80,.5)}
      .live small{color:#ff6464}
      .post b{color:var(--ip-muted,rgba(255,255,255,.65))}
      .empty{padding:20px;text-align:center;font-size:13px;color:var(--ip-muted,rgba(255,255,255,.65))}
    </style>
    <div class="card">
      <header><h2>Game Day</h2><div class="tabs" role="tablist"></div></header>
      <div class="week"></div>
      <div class="list"></div>
    </div>`;
    root.querySelector('.tabs').addEventListener('click', (e) => this._select(e.target.dataset.tab));
  }

  set hass(hass) {
    this._hass = hass;
    const leagues = this._findLeagues();
    const changed = JSON.stringify(leagues) !== JSON.stringify(this._leagues);
    if (changed) {
      this._leagues = leagues;
      this._key = null;
    }
    this._render();
    if (changed) this._load();
  }

  // American football first, then the others by ESPN path (domestic leagues before international cups).
  _findLeagues() {
    const { entities = {}, states } = this._hass;
    const found = {};
    for (const id of Object.keys(entities).sort()) {
      const a = entities[id].platform === 'teamtracker' && states[id]?.attributes;
      if (!a || !a.sport_path || !a.league_path) continue;
      const path = `${a.sport_path}/${a.league_path}`;
      found[path] ??= { path, label: (a.friendly_name || a.league || path).replace(/\s*-\s*\*$/, '') };
    }
    return Object.values(found).sort((a, b) => a.path.localeCompare(b.path));
  }

  connectedCallback() {
    this._timer = setInterval(() => this._load(), 60000);
    this._load();
  }

  disconnectedCallback() { clearInterval(this._timer); }

  // Every league is checked every 15 minutes (to know which tabs to show); the open one every minute during a match.
  _load() {
    this._leagues.forEach((league) => this._fetch(league.path));
  }

  async _fetch(path) {
    const data = (this._data[path] ??= { events: null, fetched: 0 });
    if (data.busy) return;
    const now = Date.now();
    const live = path === this._tab && data.events?.some((e) => e.status.type.state !== 'post' && Math.abs(now - new Date(e.date)) < 3 * 3600000);
    if (now - data.fetched < (live ? 55000 : 900000)) return;
    data.busy = true;
    try {
      const get = async (query) => {
        const res = await fetch(`${ESPN}/${path}/scoreboard${query}`);
        if (!res.ok) throw new Error(`ESPN ${res.status}`);
        return (await res.json()).events || [];
      };
      // Soccer is read by month to find the next round; other sports already return the current week or day.
      if (path.startsWith('soccer/')) {
        const today = new Date();
        const months = [-1, 0, 1].map((n) => {
          const d = new Date(today.getFullYear(), today.getMonth() + n, 1);
          return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}`;
        });
        const pages = await Promise.all(months.map((m) => get(`?dates=${m}&limit=100`)));
        data.events = nextJornada([...new Map(pages.flat().map((e) => [e.id, e])).values()], now);
      } else {
        data.events = await get('');
      }
      data.fetched = now;
      data.failed = false;
    } catch (err) {
      console.warn('Game Day fixtures:', path, err);
      data.failed = true;
    }
    data.busy = false;
    this._key = null;
    this._render();
  }

  // A tab shows once its league has matches nearby (or could not be loaded).
  _tabs() {
    return this._leagues.filter(({ path }) => this._data[path]?.events?.length || this._data[path]?.failed);
  }

  _select(path) {
    if (!path || path === this._tab) return;
    this._tab = path;
    this._key = null;
    this.shadowRoot.querySelector('.list').scrollTop = 0;
    this._load();
    this._render();
  }

  _render() {
    if (!this._hass) return;
    const tabs = this._tabs();
    // Keep the chosen tab; otherwise open the first one, waiting for earlier leagues to load.
    if (!tabs.some((t) => t.path === this._tab)) {
      const first = this._leagues.find(({ path }) => !this._data[path] || this._data[path].events?.length || this._data[path].failed || !this._data[path].fetched);
      this._tab = tabs[0] && tabs[0] === first ? first.path : null;
    }
    const { events, failed } = this._data[this._tab] || {};
    const zone = this._hass.config.time_zone;
    const key = [this._tab, failed, zone, this._leagues.length, tabs.map((t) => t.path + t.label), (events || []).map((e) => e.id + e.date + e.status.type.shortDetail + e.competitions[0].competitors.map((c) => c.score))].join();
    if (key === this._key) return;
    this._key = key;
    const root = this.shadowRoot;
    const bar = root.querySelector('.tabs');
    bar.replaceChildren(...tabs.map((t) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', String(t.path === this._tab));
      b.dataset.tab = t.path;
      b.textContent = t.label;
      return b;
    }));
    bar.hidden = !tabs.length;
    bar.classList.toggle('many', tabs.length > 3);

    const sorted = [...(events || [])].sort((a, b) => new Date(a.date) - new Date(b.date));
    const range = sorted.length ? [sorted[0], sorted[sorted.length - 1]].map((e) => when(e.date, zone, { day: 'numeric', month: 'short' })) : [];
    const week = this._tab?.startsWith('football/') && sorted[0]?.week ? `Week ${sorted[0].week.number} · ` : '';
    root.querySelector('.week').textContent = range.length ? week + [...new Set(range)].join(' - ') : '';

    const el = (tag, cls, text) => {
      const n = document.createElement(tag);
      n.className = cls;
      if (text !== undefined) n.textContent = text;
      return n;
    };
    const list = root.querySelector('.list');
    const scroll = list.scrollTop;
    if (!sorted.length) {
      const label = this._leagues.find((l) => l.path === this._tab)?.label;
      const loading = this._leagues.some(({ path }) => !this._data[path]?.fetched && !this._data[path]?.failed);
      const message = failed ? `Could not load ${label}` : !this._leagues.length ? 'Add a league in Team Tracker' : loading ? 'Loading…' : 'No matches';
      list.replaceChildren(el('div', 'empty', message));
      return;
    }
    list.replaceChildren(...sorted.map((e) => {
      const team = (homeAway) => {
        const { team: t } = side(e, homeAway);
        const box = el('div', `team ${homeAway}`);
        const logo = el('img', '');
        logo.src = t.logo;
        logo.alt = '';
        logo.loading = 'lazy';
        const name = el('span', '', t.shortDisplayName || t.name || t.displayName);
        box.append(...(homeAway === 'home' ? [name, logo] : [logo, name]));
        return box;
      };
      const { state, shortDetail } = e.status.type;
      const score = `${side(e, 'home').score} – ${side(e, 'away').score}`;
      const mid = el('div', `mid ${state === 'in' ? 'live' : state}`);
      if (state === 'in') mid.append(el('b', '', score), el('small', '', shortDetail));
      else if (state === 'post') mid.append(el('b', '', score), el('small', '', 'FINAL'));
      else mid.append(el('b', '', when(e.date, zone, { hour: '2-digit', minute: '2-digit', hour12: false })), el('small', '', when(e.date, zone, { weekday: 'short' }).toUpperCase()));
      const row = el('div', 'match');
      row.append(team('home'), mid, team('away'));
      return row;
    }));
    list.scrollTop = scroll;
  }

  getCardSize() { return 7; }
}

customElements.define('ipad-sports-card', IpadSportsCard);
