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
const App = {
  id: null, S: null, timer: null, speed: 1,
  later(fn, ms) { clearTimeout(this.timer); this.timer = setTimeout(() => { fn(); this.draw(); }, ms * this.speed); },
  open(id, saved) {
    clearTimeout(this.timer);
    this.id = id;
    const kept = id ? saved || store.get(id) : null; // drop saves from an older version of a game
    this.S = id ? (kept && kept.ver === Games[id].ver ? kept : Games[id].init()) : null;
    this.draw();
    window.scrollTo(0, 0);
  },
  restart(opts) { clearTimeout(this.timer); this.S = Games[this.id].init(opts, this.S); this.draw(); },
  draw() {
    const root = document.getElementById('root'), tools = document.getElementById('tools');
    const g = Games[this.id];
    document.getElementById('back').hidden = !g;
    document.getElementById('title').textContent = g ? g.name : 'The Spare Shelf';
    root.textContent = ''; tools.textContent = '';
    if (!g) return this.menu(root);
    store.set(this.id, this.S);
    tools.append(
      btn('Rules', () => { this.help = !this.help; this.draw(); }, 'ghost'),
      btn('New game', () => this.restart(), 'ghost'));
    if (this.help) root.append(h('p', { className: 'mute' }, g.rules));
    g.render(root, this.S);
    if (g.tick) g.tick(this.S);
  },
  menu(root) {
    root.append(
      h('p', { className: 'mute' }, 'Pick a box. Play solo or against the computer. Your games are saved on this device where the browser allows it.'),
      ...['Cards', 'Board', 'Dice and solo'].flatMap(cat => [
        h('h2', {}, cat),
        h('div', { className: 'shelf' }, Object.entries(Games).filter(([, g]) => (g.cat || HOME[g.name] || 'Dice and solo') === cat).map(([id, g]) => {
          const b = h('button', { className: 'box', type: 'button', on: () => { this.help = false; this.open(id); } },
            h('i', {}, g.icon), h('b', {}, g.name), LIKE[id] ? h('em', {}, `Like ${LIKE[id]}`) : null, h('span', {}, g.blurb));
          b.dataset.game = id;
          b.style.setProperty('--c', g.colour);
          return b;
        }))]));
  },
  boot() {
    document.getElementById('back').onclick = () => this.open(null);
    window.claude?.hot?.snapshot(() => ({ id: this.id, S: this.S }));
    const start = d => this.open(d && Games[d.id] ? d.id : null, d && d.S);
    window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data);
  }
};
