// App shell: menu, saving, timers. Each game is {name,icon,colour,blurb,rules,init,render,tick?}.
const Games = {};
const h = (tag, props = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'on') e.onclick = v;
    else if (k in e && k !== 'list') e[k] = v;
    else e.setAttribute(k, v);
  }
  e.append(...kids.flat(Infinity).filter(x => x !== null && x !== undefined && x !== false));
  return e;
};
const btn = (label, on, extra = '', disabled = false) =>
  h('button', { className: 'btn ' + extra, on, disabled, type: 'button' }, label);
const rnd = n => Math.floor(Math.random() * n);
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

const store = {
  get(k) { try { return JSON.parse(localStorage.getItem('shelf:' + k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem('shelf:' + k, JSON.stringify(v)); } catch {} }
};

const HOME = { Hearts: 'Cards', 'Big Two': 'Cards', 'Gin Rummy': 'Cards', Chess: 'Board', Reversi: 'Board' };
// The familiar game each renamed one plays like, shown on its menu tile.
const LIKE = { kampong: 'Catan', summit: "Can't Stop", reef: 'Lost Cities', stall: 'Jaipur', fence: 'Quoridor', skyline: 'Santorini', kiln: 'Azul', estates: 'Kingdomino',
  canal: 'Railroad Ink', town: 'Cartographers', cipher: 'Turing Machine', siege: 'Regicide', moles: 'Minesweeper', stack: '2048', yacht: 'Yahtzee', vault: 'Wordle', sea: 'Battleship', four: 'Connect Four',
  jade: 'Splendor Duel', quilt: 'Patchwork', hawker: 'Sushi Go!', notes: 'Love Letter', traits: 'Quarto', bugs: 'Hive', bridges: 'Hashi', loop: 'Slitherlink' };
const CATS = ['Cards', 'Board', 'Dice and solo'];
const catOf = g => g.cat || HOME[g.name] || 'Dice and solo';
const App = {
  id: null, S: null, timer: null, speed: 1, tab: 'All', query: '', page: null,
  later(fn, ms) { clearTimeout(this.timer); this.timer = setTimeout(() => { fn(); this.draw(); }, ms * this.speed); },
  open(id, saved) {
    clearTimeout(this.timer);
    this.id = id; this.page = null;
    const kept = id ? saved || store.get(id) : null; // drop saves from an older version of a game
    this.S = id ? (kept && kept.ver === Games[id].ver ? kept : Games[id].init()) : null;
    if (id) Track.adopt(id, this.S);
    this.draw();
    window.scrollTo(0, 0);
  },
  restart(opts) { clearTimeout(this.timer); Track.abandon(this.id, this.S); this.S = Games[this.id].init(opts, this.S); this.draw(); },
  undo() { clearTimeout(this.timer); Track.undo(this.id, this.S); this.draw(); },
  draw() {
    const root = document.getElementById('root'), tools = document.getElementById('tools');
    const g = Games[this.id];
    document.getElementById('back').hidden = !g && !this.page;
    document.getElementById('title').textContent = g ? g.name : this.page ? 'My stats' : 'The Spare Shelf';
    root.textContent = ''; tools.textContent = '';
    if (!g) {
      if (this.page) return this.statsPage(root);
      tools.append(btn('My stats', () => { this.page = 'stats'; this.draw(); window.scrollTo(0, 0); }, 'ghost'));
      return this.menu(root);
    }
    Track.check(this.id, this.S);
    Track.remember(this.id, this.S);
    store.set(this.id, this.S);
    tools.append(
      btn('Rules', () => { this.help = !this.help; this.draw(); }, 'ghost'),
      btn('New game', () => this.restart(), 'ghost'));
    if (this.help) root.append(h('p', { className: 'mute' }, g.rules));
    g.render(root, this.S);
    if (Track.TURN[this.id]) root.append(h('div', { className: 'row' }, btn('↶ Undo', () => this.undo(), 'ghost undo', !Track.canUndo(this.id, this.S))));
    const rows = Object.entries(Track.stats()[this.id] || {});
    if (rows.length) root.append(h('div', { className: 'record mute' }, rows.flatMap(([level, row]) =>
      Track.lines(row, level).map(t => h('div', {}, t)))));
    if (g.tick) g.tick(this.S);
  },
  tile(id, favs) {
    const g = Games[id], on = favs.includes(id);
    const b = h('button', { className: 'box', type: 'button', on: () => { this.help = false; this.open(id); } },
      h('i', {}, g.icon), h('b', {}, g.name), LIKE[id] ? h('em', {}, `Like ${LIKE[id]}`) : null, h('span', {}, g.blurb));
    b.dataset.game = id;
    b.style.setProperty('--c', g.colour);
    const star = h('button', { className: 'star' + (on ? ' on' : ''), type: 'button', ariaLabel: `${on ? 'Remove' : 'Add'} ${g.name} ${on ? 'from' : 'to'} favourites`,
      on: () => { Track.toggleFav(id); this.shelves(); } }, on ? '★' : '☆');
    star.setAttribute('aria-pressed', on);
    return h('div', { className: 'tile-wrap' }, b, star);
  },
  // fills the list under the search box; the box itself is never rebuilt, so typing keeps focus
  shelves() {
    const box = document.getElementById('shelves'), favs = Track.favs(), q = this.query.trim().toLowerCase();
    const ids = Object.keys(Games).filter(id => {
      const g = Games[id];
      if (this.tab === 'Favourites' ? !favs.includes(id) : this.tab !== 'All' && catOf(g) !== this.tab) return false;
      return !q || `${g.name} ${LIKE[id] || ''} ${g.blurb}`.toLowerCase().includes(q);
    });
    const shelf = list => h('div', { className: 'shelf' }, list.map(id => this.tile(id, favs)));
    const section = (title, list) => list.length ? [h('h2', {}, title), shelf(list)] : [];
    const top = ids.filter(id => favs.includes(id)), rest = ids.filter(id => !favs.includes(id));
    box.textContent = '';
    box.append(...(!ids.length ? [h('p', { className: 'mute' }, this.tab === 'Favourites' && !favs.length ? 'No favourites yet. Tap ☆ on a game to add it.' : 'No game matches that.')] :
      this.tab === 'Favourites' ? [shelf(ids)] :
      [section('★ Favourites', top), CATS.map(cat => section(cat, rest.filter(id => catOf(Games[id]) === cat)))].flat(2)));
  },
  menu(root) {
    const search = h('input', { type: 'search', id: 'search', placeholder: `Search ${Object.keys(Games).length} games`, ariaLabel: 'Search games', value: this.query });
    search.oninput = () => { this.query = search.value; this.shelves(); };
    const tabs = h('div', { className: 'tabs' }, [['All', 'All'], ['Favourites', '★ Favourites'], ['Cards', 'Cards'], ['Board', 'Board'], ['Dice and solo', 'Dice & solo']].map(([key, label]) =>
      btn(label, () => { this.tab = key; this.draw(); }, this.tab === key ? '' : 'ghost')));
    root.append(search, tabs, h('div', { id: 'shelves' }));
    this.shelves();
  },
  statsPage(root) {
    const all = Track.stats(), ids = Object.keys(all).filter(id => Games[id]).sort((a, b) => Games[a].name.localeCompare(Games[b].name));
    if (!ids.length) return root.append(h('p', { className: 'mute' }, 'Nothing recorded yet. Finish a game and it shows up here.'));
    const sum = {};
    for (const id of ids) for (const row of Object.values(all[id])) for (const [k, v] of Object.entries(row)) if (k !== 'best') sum[k] = (sum[k] || 0) + v;
    root.append(h('div', { className: 'stat total' }, h('b', {}, 'All games'), Track.lines(sum).map(t => h('div', {}, t))),
      ...ids.map(id => h('button', { type: 'button', className: 'stat', on: () => this.open(id) }, h('b', {}, `${Games[id].icon} ${Games[id].name}`),
        Object.entries(all[id]).flatMap(([level, row]) => Track.lines(row, level).map(t => h('span', {}, t))))),
      h('p', { className: 'mute' }, 'Saved on this device only. Matches to a target score count once, when the match ends. Blackjack counts each hand. A game where you used undo is listed separately.'),
      h('div', { className: 'row' }, btn('Reset stats', () => { if (confirm('Clear all your win and loss records?')) { store.set('stats', {}); this.draw(); } }, 'ghost')));
  },
  boot() {
    document.getElementById('back').onclick = () => this.open(null);
    window.claude?.hot?.snapshot(() => ({ id: this.id, S: this.S }));
    const start = d => this.open(d && Games[d.id] ? d.id : null, d && d.S);
    window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data);
  }
};
