const again = () => h('div', { className: 'row' }, btn('Play again', () => App.restart()));
const who = (a, b) => a > b ? 'You win!' : a < b ? 'The computer wins.' : 'Draw.';

/* ---------- Summit Push (push your luck with dice) ---------- */
(() => {
  const H = { 2:3, 3:4, 4:6, 5:7, 6:9, 7:10, 8:9, 9:7, 10:6, 11:4, 12:3 };
  const at = (S, p, n) => S.done[p][n] + (p === S.turn ? S.temp[n] || 0 : 0);
  const closed = (S, n) => at(S, 0, n) >= H[n] || at(S, 1, n) >= H[n];
  const summits = (S, p) => Object.keys(H).filter(n => S.done[p][n] >= H[n]).length;
  const can = (S, temp, n) => {
    const h0 = S.done[S.turn][n] + (temp[n] || 0);
    return h0 < H[n] && S.done[1 - S.turn][n] < H[n] && (temp[n] !== undefined || Object.keys(temp).length < 3);
  };
  function options(S) {
    const d = S.dice, out = new Map();
    for (const [i, j, k, l] of [[0,1,2,3],[0,2,1,3],[0,3,1,2]]) {
      const a = d[i] + d[j], b = d[k] + d[l];
      for (const order of [[a, b], [b, a]]) {
        const t = { ...S.temp }, used = [];
        for (const n of order) if (can(S, t, n)) { t[n] = (t[n] || 0) + 1; used.push(n); }
        if (used.length) out.set([...used].sort((x, y) => x - y).join(' + '), used);
      }
    }
    return [...out].filter(([key, u]) => u.length > 1 || ![...out.values()].some(v => v.length > 1 && v.includes(u[0]) && key)).map(([k, u]) => ({ k, u }));
  }
  const pass = S => { S.temp = {}; S.turn = 1 - S.turn; S.dice = null; };
  function roll(S) {
    S.dice = [0,0,0,0].map(() => 1 + rnd(6));
    if (options(S).length) return;
    const p = S.turn, name = p ? 'Computer' : 'You';
    if (S.rope[p]) { S.rope[p] = 0; S.msg = `${name} slipped, but the safety rope held. Roll again.`; S.dice = null; return; }
    S.msg = `${name} slipped on ${S.dice.join(' ')}. This turn's climb is lost.`; pass(S);
  }
  const pick = (S, o) => { for (const n of o.u) S.temp[n] = (S.temp[n] || 0) + 1; S.dice = null; S.msg = `${S.turn ? 'Computer' : 'You'} climbed ${o.k}.`; };
  function stop(S) {
    const p = S.turn; for (const [n, v] of Object.entries(S.temp)) S.done[p][n] += v;
    if (summits(S, p) >= 3) { S.over = true; S.msg = p ? 'The computer wins.' : 'You win!'; S.temp = {}; return; }
    S.msg = `${p ? 'Computer' : 'You'} made camp.`; pass(S);
  }
  const gain = S => Object.entries(S.temp).reduce((a, [n, v]) => a + v / H[n], 0);
  function bot(S) {
    if (S.dice) return pick(S, options(S).map(o => ({ o, v: o.u.reduce((a, n) => a + 1 / H[n] + (S.temp[n] !== undefined ? .15 : 0), 0) })).sort((a, b) => b.v - a.v)[0].o);
    const wins = Object.keys(H).filter(n => at(S, 1, n) >= H[n]).length >= 3, used = Object.keys(S.temp).length;
    if (wins || (used === 3 && gain(S) >= .75) || gain(S) >= 1.4) return stop(S);
    roll(S);
  }
  Games.summit = {
    cat: 'Dice and solo', name: 'Summit Push', icon: '⛰', colour: '#5d6d52', blurb: 'Climb, or make camp while you can.', options, roll, pick, stop, bot,
    rules: 'Roll four dice and split them into two pairs. Each pair total moves a climber up that peak. You have three climbers a turn. Roll on, or make camp to keep your progress. If no pair can move, you slip and lose the turn’s climb; your one safety rope saves you once a game. First to top three peaks wins.',
    init() { const z = () => Object.fromEntries(Object.keys(H).map(n => [n, 0])); return { done: [z(), z()], temp: {}, dice: null, turn: 0, rope: [1, 1], over: false, msg: 'Your climb.' }; },
    render(root, S) {
      const mine = S.turn === 0 && !S.over;
      root.append(msgEl(S.msg), h('div', { className: 'mute' }, `Peaks: you ${summits(S, 0)} · computer ${summits(S, 1)}${S.rope[0] ? ' · rope ready' : ''}`));
      root.append(h('div', { className: 'peaks' }, Object.keys(H).map(n => h('div', {},
        h('div', { className: 'stack' }, Array.from({ length: H[n] }, (_, i) => h('i', { className: [S.done[0][n] > i ? 'me' : mine && at(S, 0, n) > i ? 'tmp' : '', S.done[1][n] > i ? 'it' : S.turn === 1 && at(S, 1, n) > i ? 'tmp2' : ''].join(' ') }))), h('b', {}, n)))));
      if (S.over) return root.append(again());
      if (S.dice) root.append(h('div', { className: 'table' }, S.dice.map(d => dieEl(d))));
      if (mine) root.append(h('div', { className: 'row' }, S.dice ? options(S).map(o => btn(`Climb ${o.k}`, () => { pick(S, o); App.draw(); })) : [btn('Roll', () => { roll(S); App.draw(); }), btn('Make camp', () => { stop(S); App.draw(); }, 'ghost', !Object.keys(S.temp).length)]));
    },
    tick(S) { if (S.turn === 1 && !S.over) App.later(() => bot(S), 800); }
  };
})();

/* ---------- Reef Dives (rising-card expeditions) ---------- */
(() => {
  const suitOf = c => Math.floor(c / 13), r = c => c % 13; // 0..8 = 2..10, 9..11 = backers (J Q K)
  const backer = c => r(c) >= 9, num = c => r(c) + 2;
  const playable = (col, c) => !col.length || (backer(c) ? col.every(backer) : backer(col[col.length-1]) || r(c) > r(col[col.length-1]));
  const colScore = col => col.length ? (col.filter(c => !backer(c)).reduce((a, c) => a + num(c), 0) - 20) * (1 + col.filter(backer).length) + (col.length >= 7 ? 20 : 0) : 0;
  const total = (S, p) => S.dive[p].reduce((a, col) => a + colScore(col), 0);
  function play(S, p, c) { S.hand[p] = S.hand[p].filter(x => x !== c); S.dive[p][suitOf(c)].push(c); S.phase = 'draw'; S.tossed = null; }
  function toss(S, p, c) { S.hand[p] = S.hand[p].filter(x => x !== c); S.piles[suitOf(c)].push(c); S.phase = 'draw'; S.tossed = suitOf(c); }
  function draw(S, p, pile) {
    S.hand[p].push(pile === null ? S.deck.pop() : S.piles[pile].pop()); S.sel = null; S.phase = 'play';
    if (!S.deck.length) { S.over = true; S.msg = `${who(total(S, 0), total(S, 1))} ${total(S, 0)} to ${total(S, 1)}.`; return; }
    S.turn = 1 - p; S.msg = p ? 'Your turn.' : '';
  }
  function botPlay(S) {
    const hand = S.hand[1], mine = S.dive[1];
    const potential = s => hand.filter(c => suitOf(c) === s && !backer(c)).reduce((a, c) => a + num(c), 0);
    const opts = hand.filter(c => { const s = suitOf(c); if (!playable(mine[s], c)) return false; if (mine[s].length) return true; return potential(s) >= (backer(c) ? 24 : 18) && S.deck.length > 10; });
    const gap = c => { const col = mine[suitOf(c)], last = col.length ? col[col.length-1] : null; return backer(c) ? -1 : r(c) - (last === null || backer(last) ? 0 : r(last)); };
    opts.sort((a, b) => gap(a) - gap(b));
    if (opts.length && (gap(opts[0]) <= 3 || S.deck.length < 14)) return play(S, 1, opts[0]);
    const worth = c => (mine[suitOf(c)].length && playable(mine[suitOf(c)], c) ? 50 : 0) + (S.dive[0][suitOf(c)].length && playable(S.dive[0][suitOf(c)], c) ? 15 : 0) + potential(suitOf(c)) / 3 + (backer(c) ? 5 : r(c) / 2);
    toss(S, 1, [...hand].sort((a, b) => worth(a) - worth(b))[0]);
  }
  function botDraw(S) {
    const pile = S.piles.findIndex((p, s) => s !== S.tossed && p.length && S.dive[1][s].length && playable(S.dive[1][s], p[p.length-1]));
    draw(S, 1, pile >= 0 ? pile : null);
  }
  Games.reef = {
    cat: 'Cards', name: 'Reef Dives', icon: '≋', colour: '#1f6f8b', blurb: 'Which dives are worth the cost?', play, toss, draw, botPlay, botDraw, playable,
    rules: 'Each suit is a reef. Play cards to your own dives in rising order (2 to 10). J, Q and K are backers: play them before any number to multiply that dive. Every dive you start costs 20; seven or more cards in one adds 20. Each turn, play or discard one card, then draw from the deck or a discard pile. The game ends when the deck runs out.',
    init() { const d = shuffle([...Array(52).keys()].filter(c => c % 13 !== 12)); return { hand: [d.splice(0, 8), d.splice(0, 8)], deck: d, piles: [[],[],[],[]], dive: [[[],[],[],[]], [[],[],[],[]]], turn: 0, phase: 'play', sel: null, tossed: null, over: false, msg: 'Pick a card, then play or discard it.' }; },
    render(root, S) {
      const mine = S.turn === 0 && !S.over;
      const cols = p => h('div', { className: 'reefs' }, S.dive[p].map((col, s) => h('div', {}, h('small', {}, `${SUITS[s]} ${colScore(col) || (col.length ? 0 : '–')}`), col.map(c => h('span', { className: s === 1 || s === 3 ? 'red' : '' }, label(c))))));
      root.append(felt(note(`Computer ${total(S, 1)}`), cols(1),
        h('div', { className: 'table' }, S.piles.map((p, s) => p.length ? cardEl(p[p.length-1], { on: () => { if (mine && S.phase === 'draw' && s !== S.tossed) { draw(S, 0, s); App.draw(); } } }) : cardEl(null, { text: SUITS[s] })),
          cardEl(0, { down: true, name: 'draw from deck', on: () => { if (mine && S.phase === 'draw') { draw(S, 0, null); App.draw(); } } })),
        note(`Deck ${S.deck.length}`), h('div', { className: 'msg' }, S.over ? S.msg : mine && S.phase === 'draw' ? 'Now draw: the deck or a discard.' : S.msg),
        cols(0), note(`You ${total(S, 0)}`),
        h('div', { className: 'hand' }, [...S.hand[0]].sort((a, b) => a - b).map(c => cardEl(c, { cls: S.sel === c ? 'sel' : '', on: () => { if (mine && S.phase === 'play') { S.sel = c; App.draw(); } } }))),
        h('div', { className: 'row' }, S.over ? btn('Play again', () => App.restart()) : [
          btn('Play', () => { play(S, 0, S.sel); S.sel = null; App.draw(); }, '', !mine || S.phase !== 'play' || S.sel === null || !playable(S.dive[0][suitOf(S.sel)], S.sel)),
          btn('Discard', () => { toss(S, 0, S.sel); S.sel = null; App.draw(); }, 'ghost', !mine || S.phase !== 'play' || S.sel === null)])));
    },
    tick(S) { if (S.turn === 1 && !S.over) App.later(() => S.phase === 'play' ? botPlay(S) : botDraw(S), 700); }
  };
})();

/* ---------- Spice Stall (two traders) ---------- */
(() => {
  const G = ['cart', 'clove', 'nutmeg', 'pepper', 'cinnamon', 'ginger', 'turmeric'], ICON = { cart: '🛒', clove: '🌰', nutmeg: '🥜', pepper: '🌶', cinnamon: '🪵', ginger: '🫚', turmeric: '🟡' };
  const RICH = ['clove', 'nutmeg', 'pepper'];
  const TOK = { clove: [7,7,6,5,5], nutmeg: [6,6,5,5,4], pepper: [5,5,5,4,4], cinnamon: [5,3,3,2,2,1,1], ginger: [4,3,2,2,1,1,1], turmeric: [4,3,2,1,1,1,1,1] };
  const COUNT = { cart: 10, clove: 6, nutmeg: 6, pepper: 6, cinnamon: 8, ginger: 8, turmeric: 9 };
  const empty = S => Object.values(S.tok).filter(t => !t.length).length;
  function end(S) {
    if (S.cart[0] !== S.cart[1]) S.score[S.cart[0] > S.cart[1] ? 0 : 1] += 5;
    S.over = true; S.msg = `${who(S.score[0], S.score[1])} ${S.score[0]} to ${S.score[1]}.`;
  }
  function next(S, msg) {
    while (S.market.length < 5 && S.deck.length) S.market.push(S.deck.pop());
    S.msel = []; S.hsel = []; S.give = 0; S.msg = msg;
    if (S.market.length < 5 || empty(S) >= 3) return end(S);
    S.turn = 1 - S.turn;
  }
  const name = p => p ? 'Computer' : 'You';
  function take(S, p, i) { const [g] = S.market.splice(i, 1); S.hand[p].push(g); next(S, `${name(p)} took ${g}.`); }
  function carts(S, p) { const n = S.market.filter(g => g === 'cart').length; S.market = S.market.filter(g => g !== 'cart'); S.cart[p] += n; next(S, `${name(p)} took ${n} cart${n > 1 ? 's' : ''}.`); }
  function sell(S, p, g) {
    const n = S.hand[p].filter(x => x === g).length; S.hand[p] = S.hand[p].filter(x => x !== g);
    let pts = S.tok[g].splice(0, n).reduce((a, b) => a + b, 0) + (n >= 5 ? 9 : n === 4 ? 5 : n === 3 ? 2 : 0);
    S.score[p] += pts; next(S, `${name(p)} sold ${n} ${g} for ${pts}.`);
  }
  function swapOk(S) {
    const want = S.msel.map(i => S.market[i]), give = S.hsel.map(i => S.hand[0][i]);
    return want.length >= 2 && want.every(g => g !== 'cart' && !give.includes(g)) && give.length + S.give === want.length && S.give <= S.cart[0] && S.hand[0].length + S.give <= 7;
  }
  function swap(S) {
    const want = S.msel.map(i => S.market[i]), give = S.hsel.map(i => S.hand[0][i]);
    S.market = S.market.filter((_, i) => !S.msel.includes(i)).concat(give, Array(S.give).fill('cart'));
    S.hand[0] = S.hand[0].filter((_, i) => !S.hsel.includes(i)).concat(want); S.cart[0] -= S.give;
    next(S, `You swapped for ${want.join(', ')}.`);
  }
  function bot(S) {
    const hand = S.hand[1], n = g => hand.filter(x => x === g).length, sellable = G.slice(1).filter(g => n(g) && S.tok[g].length && n(g) >= (RICH.includes(g) ? 2 : 1));
    const value = g => S.tok[g].slice(0, n(g)).reduce((a, b) => a + b, 0) + (n(g) >= 5 ? 9 : n(g) === 4 ? 5 : n(g) === 3 ? 2 : 0);
    const big = sellable.filter(g => n(g) >= 3 || (RICH.includes(g) && n(g) >= 2) || hand.length >= 7).sort((a, b) => value(b) - value(a))[0];
    if (big) return sell(S, 1, big);
    const cartsUp = S.market.filter(g => g === 'cart').length;
    if (hand.length < 7) {
      const goods = S.market.map((g, i) => ({ g, i })).filter(x => x.g !== 'cart').sort((a, b) => (RICH.includes(b.g) * 4 + n(b.g) * 2 + (S.tok[b.g][0] || 0) / 3) - (RICH.includes(a.g) * 4 + n(a.g) * 2 + (S.tok[a.g][0] || 0) / 3));
      if (goods.length && (RICH.includes(goods[0].g) || n(goods[0].g) || cartsUp < 2)) return take(S, 1, goods[0].i);
    }
    if (cartsUp) return carts(S, 1);
    if (sellable.length) return sell(S, 1, sellable.sort((a, b) => value(b) - value(a))[0]);
    if (hand.length < 7) return take(S, 1, 0);
    next(S, 'Computer waited.');
  }
  Games.stall = {
    cat: 'Cards', name: 'Spice Stall', icon: '⚖', colour: '#a85b1f', blurb: 'Trade, hoard and sell at the right time.', take, carts, sell, bot,
    rules: 'On your turn do one thing: take one spice; take all the carts; swap two or more market spices for the same number of your spices and carts; or sell all you choose of one spice. Early sales earn more, and selling 3, 4 or 5 at once adds a bonus. Clove, nutmeg and pepper sell only in twos or more. Hold at most 7. The game ends when three price stacks or the supply run out. Most carts earns 5.',
    init() {
      const d = shuffle(Object.entries(COUNT).flatMap(([g, n]) => Array(n - (g === 'cart' ? 2 : 0)).fill(g)));
      const S = { deck: d, market: ['cart', 'cart'], hand: [[], []], cart: [0, 0], score: [0, 0], tok: JSON.parse(JSON.stringify(TOK)), turn: 0, msel: [], hsel: [], give: 0, over: false, msg: 'Your turn.' };
      for (const p of [0, 1]) for (let i = 0; i < 5; i++) { const g = d.pop(); g === 'cart' ? S.cart[p]++ : S.hand[p].push(g); }
      while (S.market.length < 5) S.market.push(d.pop());
      return S;
    },
    render(root, S) {
      const mine = S.turn === 0 && !S.over;
      const tile = (g, sel, on) => h('button', { type: 'button', className: 'ware' + (sel ? ' sel' : ''), on }, h('span', {}, ICON[g]), h('small', {}, g));
      const flip = (list, i) => { const k = list.indexOf(i); k >= 0 ? list.splice(k, 1) : list.push(i); App.draw(); };
      const sold = S.hsel.map(i => S.hand[0][i]), oneKind = sold.length && sold.every(g => g === sold[0]);
      const count = oneKind ? S.hand[0].filter(g => g === sold[0]).length : 0;
      root.append(msgEl(S.msg), h('div', { className: 'mute' }, `Computer: ${S.score[1]} pts · ${S.hand[1].length} spices · ${S.cart[1]} carts`),
        h('h3', {}, 'Market'), h('div', { className: 'wares' }, S.market.map((g, i) => tile(g, S.msel.includes(i), () => mine && flip(S.msel, i)))),
        h('h3', {}, `Your stall · ${S.score[0]} pts · ${S.cart[0]} carts`), h('div', { className: 'wares' }, S.hand[0].map((g, i) => tile(g, S.hsel.includes(i), () => mine && flip(S.hsel, i)))),
        h('div', { className: 'mute' }, Object.entries(S.tok).map(([g, t]) => `${ICON[g]} ${t[0] ?? '–'}`).join('  ')), h('div', { className: 'mute' }, `Next sale price · supply ${S.deck.length}`));
      if (S.over) return root.append(again());
      root.append(h('div', { className: 'row' },
        btn('Take', () => { take(S, 0, S.msel[0]); App.draw(); }, '', !mine || S.msel.length !== 1 || S.hsel.length || S.market[S.msel[0]] === 'cart' || S.hand[0].length >= 7),
        btn('Take carts', () => { carts(S, 0); App.draw(); }, '', !mine || !S.market.includes('cart')),
        btn(`Sell${count ? ' ' + count + ' ' + sold[0] : ''}`, () => { sell(S, 0, sold[0]); App.draw(); }, '', !mine || !oneKind || S.msel.length || (RICH.includes(sold[0]) && count < 2)),
        btn('Swap', () => { swap(S); App.draw(); }, '', !mine || !swapOk(S)),
        btn(`Offer carts: ${S.give}`, () => { S.give = (S.give + 1) % (Math.min(S.cart[0], 5) + 1); App.draw(); }, 'ghost', !mine || !S.cart[0])));
    },
    tick(S) { if (S.turn === 1 && !S.over) App.later(() => bot(S), 900); }
  };
})();

/* ---------- Fence Run (race and wall in) ---------- */
(() => {
  const N = 7, W = N - 1, goal = [0, N - 1]; // goal row per side
  const D = [[-1,0],[1,0],[0,-1],[0,1]];
  function blocked(walls, r, c, dr, dc) {
    if (r + dr < 0 || r + dr >= N || c + dc < 0 || c + dc >= N) return true;
    if (dr) { const y = dr > 0 ? r : r - 1; return walls[`h${y},${c}`] || walls[`h${y},${c-1}`]; }
    const x = dc > 0 ? c : c - 1; return walls[`v${r},${x}`] || walls[`v${r-1},${x}`];
  }
  function dist(walls, pos, row) {
    const seen = new Set([pos]); let q = [pos];
    for (let d = 0; q.length; d++) {
      const nq = [];
      for (const s of q) {
        const r = s / N | 0, c = s % N; if (r === row) return d;
        for (const [a, b] of D) { if (blocked(walls, r, c, a, b)) continue; const t = s + a * N + b; if (!seen.has(t)) { seen.add(t); nq.push(t); } }
      }
      q = nq;
    }
    return Infinity;
  }
  function steps(s) {
    const me = s.pos[s.side], him = s.pos[1 - s.side], r = me / N | 0, c = me % N, out = [];
    for (const [a, b] of D) {
      if (blocked(s.walls, r, c, a, b)) continue;
      const t = me + a * N + b;
      if (t !== him) { out.push(t); continue; }
      const hr = r + a, hc = c + b;
      if (!blocked(s.walls, hr, hc, a, b)) out.push(t + a * N + b);
      else for (const [x, y] of D) if (x * a + y * b === 0 && !blocked(s.walls, hr, hc, x, y)) out.push(t + x * N + y);
    }
    return out;
  }
  function fits(s, o, y, x) {
    const w = s.walls;
    if (w[`h${y},${x}`] || w[`v${y},${x}`]) return false;
    if (o === 'h' ? w[`h${y},${x-1}`] || w[`h${y},${x+1}`] : w[`v${y-1},${x}`] || w[`v${y+1},${x}`]) return false;
    const t = { ...w, [`${o}${y},${x}`]: true };
    return dist(t, s.pos[0], goal[0]) < Infinity && dist(t, s.pos[1], goal[1]) < Infinity;
  }
  function moves(s) {
    const out = steps(s).map(t => ({ t }));
    if (!s.left[s.side]) return out;
    const o = 1 - s.side, r = s.pos[o] / N | 0, c = s.pos[o] % N, before = dist(s.walls, s.pos[o], goal[o]);
    for (let y = Math.max(0, r - 3); y < Math.min(W, r + 3); y++) for (let x = Math.max(0, c - 2); x < Math.min(W, c + 2); x++)
      for (const k of ['h', 'v']) if (fits(s, k, y, x) && dist({ ...s.walls, [`${k}${y},${x}`]: true }, s.pos[o], goal[o]) > before) out.push({ o: k, y, x });
    return out;
  }
  function play(s, m) {
    const n = { ...s, pos: [...s.pos], left: [...s.left], walls: s.walls, side: 1 - s.side };
    if (m.t !== undefined) n.pos[s.side] = m.t; else { n.walls = { ...s.walls, [`${m.o}${m.y},${m.x}`]: s.side + 1 }; n.left[s.side]--; }
    return n;
  }
  const game = {
    moves, play,
    over: s => (s.pos[1 - s.side] / N | 0) === goal[1 - s.side] ? -10000 : null,
    score: s => (dist(s.walls, s.pos[1 - s.side], goal[1 - s.side]) - dist(s.walls, s.pos[s.side], goal[s.side])) * 10 + (s.left[s.side] - s.left[1 - s.side]) * 4
  };
  Games.fence = {
    cat: 'Board', name: 'Fence Run', icon: '╫', colour: '#6b4f3a', blurb: 'Race across. Fence your rival in.', game,
    rules: 'You are red and must reach the top row; blue must reach the bottom. Each turn, move one square or place a fence that spans two squares. You have eight fences. A fence may never cut off the last route. Jump over your rival when you meet.',
    init(o, prev) { return { pos: [(N-1) * N + 3, 3], left: [8, 8], walls: {}, side: 0, level: prev?.level || 2, mode: 'move' }; },
    render(root, S) {
      const over = game.over(S), winner = over === null ? null : 1 - S.side, mine = S.side === 0 && over === null;
      root.append(levelRow(S), msgEl(winner === null ? (mine ? 'Your turn.' : 'Computer is thinking…') : winner ? 'The computer wins.' : 'You win!'), h('div', { className: 'mute' }, `Fences: you ${S.left[0]} · computer ${S.left[1]}`));
      const to = mine && S.mode === 'move' ? steps(S) : [];
      const grid = h('div', { className: 'fence' });
      const put = (e, r, c, rs = 1, cs = 1) => { e.style.gridArea = `${r} / ${c} / span ${rs} / span ${cs}`; grid.append(e); };
      for (let s = 0; s < N * N; s++) put(h('button', { type: 'button', ariaLabel: `square ${s}`, className: `sq ${to.includes(s) ? 'can' : ''}`, on: () => { if (to.includes(s)) { Object.assign(S, play(S, { t: s })); App.draw(); } } }, S.pos[0] === s ? h('i', { className: 'p0' }) : S.pos[1] === s ? h('i', { className: 'p1' }) : ''), (s / N | 0) * 2 + 1, (s % N) * 2 + 1);
      for (const [k, v] of Object.entries(S.walls)) { const o = k[0], [y, x] = k.slice(1).split(',').map(Number); put(h('div', { className: `bar b${v}` }), o === 'h' ? y * 2 + 2 : y * 2 + 1, o === 'h' ? x * 2 + 1 : x * 2 + 2, o === 'h' ? 1 : 3, o === 'h' ? 3 : 1); }
      if (mine && S.mode !== 'move') for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) if (fits(S, S.mode, y, x)) put(h('button', { type: 'button', className: 'dot', ariaLabel: `fence ${y},${x}`, on: () => { const m = S.mode; Object.assign(S, play(S, { o: m, y, x })); S.mode = 'move'; App.draw(); } }), y * 2 + 2, x * 2 + 2);
      root.append(grid);
      if (over !== null) return root.append(again());
      root.append(h('div', { className: 'row' }, [['move', 'Move'], ['h', 'Fence ─'], ['v', 'Fence │']].map(([m, t]) => btn(t, () => { S.mode = m; App.draw(); }, S.mode === m ? '' : 'ghost', m !== 'move' && !S.left[0]))));
    },
    tick(S) { if (S.side === 1 && game.over(S) === null) App.later(() => Object.assign(S, play(S, bestMove(game, S, S.level === 3 ? 2 : 1, [25, 4, 1][S.level - 1]))), 500); }
  };
})();

/* ---------- Skyline Climb (move, then build) ---------- */
(() => {
  const near = Array.from({ length: 25 }, (_, i) => [...Array(25).keys()].filter(j => j !== i && Math.abs((j/5|0) - (i/5|0)) <= 1 && Math.abs(j%5 - i%5) <= 1));
  const taken = (s, i) => s.w[0].includes(i) || s.w[1].includes(i);
  const dests = (s, from) => near[from].filter(t => !taken(s, t) && s.h[t] < 4 && s.h[t] <= s.h[from] + 1);
  const sites = (s, from, to) => near[to].filter(b => s.h[b] < 4 && (b === from || !taken(s, b)));
  function moves(s) {
    const out = [];
    for (const from of s.w[s.side]) for (const to of dests(s, from)) {
      if (s.h[to] === 3) out.push({ from, to, b: null });
      else for (const b of sites(s, from, to)) out.push({ from, to, b });
    }
    return out;
  }
  function play(s, m) {
    const w = [[...s.w[0]], [...s.w[1]]], hh = [...s.h];
    w[s.side][w[s.side].indexOf(m.from)] = m.to;
    if (m.b !== null) hh[m.b]++;
    return { ...s, w, h: hh, side: 1 - s.side, won: hh[m.to] === 3, last: m.b };
  }
  const worth = (s, p) => s.w[p].reduce((a, i) => a + s.h[i] * 30 + near[i].reduce((v, j) => v + (s.h[j] <= s.h[i] + 1 && s.h[j] < 4 && !taken(s, j) ? 1 + (s.h[j] === s.h[i] + 1 ? s.h[j] * 4 : 0) : 0), 0), 0);
  const game = {
    moves, play,
    over: s => s.won || !s.w[s.side].some(f => dests(s, f).length) ? -10000 : null,
    score: s => worth(s, s.side) * 1.3 - worth(s, 1 - s.side)
  };
  Games.skyline = {
    cat: 'Board', name: 'Skyline Climb', icon: '▟', colour: '#476a8a', blurb: 'Build the city and get to the top first.', game,
    rules: 'You have two red builders. Each turn move one builder to a neighbouring square, climbing at most one level, then build one level next to it. Reach level 3 to win. A fourth level is a roof nobody can stand on. A side that cannot move loses. The four corners start one storey high.',
    init(o, prev) { const hh = Array(25).fill(0); [0, 4, 20, 24].forEach(i => hh[i] = 1); return { h: hh, w: [[16, 18], [6, 8]], side: 0, won: false, level: prev?.level || 2, from: null, to: null, last: null }; },
    render(root, S) {
      const over = game.over(S), mine = S.side === 0 && over === null;
      const targets = !mine ? [] : S.from === null ? S.w[0] : S.to === null ? dests(S, S.from) : sites(S, S.from, S.to);
      root.append(levelRow(S), msgEl(over !== null ? (S.side ? 'You win!' : 'The computer wins.') : !mine ? 'Computer is thinking…' : S.from === null ? 'Pick a builder.' : S.to === null ? 'Where to?' : 'Now build.'));
      root.append(h('div', { className: 'city' }, S.h.map((lv, i) => {
        const p = S.w[0].includes(i) && !(S.to !== null && i === S.from) ? 0 : S.w[1].includes(i) ? 1 : S.to === i ? 0 : null;
        return h('button', { type: 'button', ariaLabel: `lot ${i} level ${lv}`, className: `lot l${lv} ${targets.includes(i) ? 'can' : ''} ${S.last === i ? 'last' : ''}`, on: () => {
          if (!mine) return;
          if (S.to === null && S.w[0].includes(i)) { S.from = i; return App.draw(); }
          if (!targets.includes(i)) return;
          if (S.to === null) { if (S.h[i] === 3) Object.assign(S, play(S, { from: S.from, to: i, b: null }), { from: null }); else S.to = i; }
          else Object.assign(S, play(S, { from: S.from, to: S.to, b: i }), { from: null, to: null });
          App.draw();
        } }, h('small', {}, lv === 4 ? '▲' : String(lv)), p === null ? '' : h('i', { className: `p${p}` }));
      })));
      if (over !== null) return root.append(again());
      if (mine && S.from !== null) root.append(h('div', { className: 'row' }, btn('Cancel', () => { S.from = S.to = null; App.draw(); }, 'ghost')));
    },
    tick(S) { if (S.side === 1 && game.over(S) === null) App.later(() => Object.assign(S, play(S, bestMove(game, S, S.level, [60, 8, 1][S.level - 1]))), 500); }
  };
})();

/* ---------- Kiln Tiles (draft tiles, fill a wall) ---------- */
(() => {
  const C = 4, TINT = ['#c2452d', '#2f6f9e', '#e0a526', '#3f8a5b'], MARK = ['◆', '●', '▲', '■'];
  const colour = (r, c) => (c + r) % C; // wall pattern
  const FLOOR = [1,1,2,2,3,3,4,4];
  const fresh = () => ({ rows: Array.from({ length: C }, () => ({ k: null, n: 0 })), wall: Array(C*C).fill(0), floor: 0, score: 0 });
  function fill(S) {
    S.kilns = Array.from({ length: 5 }, () => S.bag.splice(0, 3));
    S.centre = []; S.token = true; S.turn = S.first; S.round++;
  }
  const colOf = (r, k) => (k - r + C * 2) % C;
  const allowed = (b, r, k) => (b.rows[r].k === null || b.rows[r].k === k) && b.rows[r].n < r + 1 && !b.wall[r*C + colOf(r, k)];
  function points(wall, r, c) {
    const run = (dr, dc) => { let n = 0, y = r + dr, x = c + dc; while (y >= 0 && y < C && x >= 0 && x < C && wall[y*C+x]) { n++; y += dr; x += dc; } return n; };
    const hz = run(0,-1) + run(0,1), vt = run(-1,0) + run(1,0);
    return (hz ? hz + 1 : 0) + (vt ? vt + 1 : 0) || 1;
  }
  function take(S, p, src, k, row) {
    const b = S.board[p], from = src < 0 ? S.centre : S.kilns[src], n = from.filter(x => x === k).length;
    if (src < 0) { S.centre = from.filter(x => x !== k); if (S.token) { S.token = false; S.first = p; b.floor++; } }
    else { S.centre.push(...from.filter(x => x !== k)); S.kilns[src] = []; }
    let spill = n;
    if (row >= 0) { const line = b.rows[row], put = Math.min(n, row + 1 - line.n); line.k = k; line.n += put; spill -= put; }
    b.floor += spill;
    S.msg = `${p ? 'Computer' : 'You'} took ${n} ${MARK[k]}.`;
    S.sel = null;
    if (S.centre.length || S.kilns.some(x => x.length)) { S.turn = 1 - p; return; }
    score(S);
  }
  function score(S) {
    for (const b of S.board) {
      b.rows.forEach((line, r) => { if (line.n === r + 1) { const c = colOf(r, line.k); b.wall[r*C+c] = 1; b.score += points(b.wall, r, c); b.rows[r] = { k: null, n: 0 }; } });
      b.score = Math.max(0, b.score - FLOOR.slice(0, b.floor).reduce((a, x) => a + x, 0)); b.floor = 0;
    }
    const done = S.board.some(b => [...Array(C).keys()].some(r => b.wall.slice(r*C, r*C+C).every(Boolean)));
    if (done || S.bag.length < 15) {
      for (const b of S.board) for (let i = 0; i < C; i++) {
        const I = [...Array(C).keys()];
        if (I.every(c => b.wall[i*C+c])) b.score += 2;
        if (I.every(r => b.wall[r*C+i])) b.score += 7;
        if (I.every(r => b.wall[r*C+colOf(r, i)])) b.score += 8;
      }
      S.over = true; const [a, c] = S.board.map(b => b.score); S.msg = `${who(a, c)} ${a} to ${c}.`; return;
    }
    S.msg = `Round scored. ${S.first ? 'Computer' : 'You'} start the next one.`; fill(S);
  }
  function options(S, p) {
    const out = [];
    [...S.kilns.map((t, i) => [i, t]), [-1, S.centre]].forEach(([src, t]) => { for (const k of new Set(t)) for (let row = -1; row < C; row++) if (row < 0 || allowed(S.board[p], row, k)) out.push({ src, k, row, n: t.filter(x => x === k).length }); });
    return out;
  }
  function bot(S) {
    const b = S.board[1];
    const rate = m => {
      const floorNow = m.row < 0 ? m.n : Math.max(0, m.n - (m.row + 1 - b.rows[m.row].n));
      let v = -floorNow * 2.2;
      if (m.row >= 0) { const have = b.rows[m.row].n + Math.min(m.n, m.row + 1 - b.rows[m.row].n), c = colOf(m.row, m.k); v += have === m.row + 1 ? 4 + points(b.wall, m.row, c) * 1.5 : have / (m.row + 1) * 2 - m.row * .3; }
      return v + Math.random() * 1.2;
    };
    const m = options(S, 1).map(m => [rate(m), m]).sort((a, z) => z[0] - a[0])[0][1];
    take(S, 1, m.src, m.k, m.row);
  }
  Games.kiln = {
    cat: 'Board', name: 'Kiln Tiles', icon: '▦', colour: '#9c4a3c', blurb: 'Draft tiles and fill your wall.', take, options, bot,
    rules: 'Take all tiles of one colour from a kiln (the rest slide to the centre) or from the centre. Put them in one row on your board; extras fall to the floor and cost points. When all tiles are gone, each full row sends one tile to the wall and scores for its run across and down. The game ends when someone completes a wall row. Bonuses: row 2, column 7, all four of a colour 8.',
    init() { const S = { bag: shuffle([...Array(120).keys()].map(i => i % C)), board: [fresh(), fresh()], first: 0, round: 0, sel: null, over: false, msg: 'Pick tiles from a kiln.' }; fill(S); return S; },
    render(root, S) {
      const mine = S.turn === 0 && !S.over;
      const tile = (k, cls = '', on) => { const e = h(on ? 'button' : 'span', { type: 'button', className: `tl ${cls}`, on: on || null, ariaLabel: `tile ${k}` }, MARK[k]); e.style.background = TINT[k]; return e; };
      const source = (t, i) => h('div', { className: 'kiln' + (i < 0 ? ' centre' : '') }, [...t].sort().map(k => tile(k, S.sel && S.sel.src === i && S.sel.k === k ? 'sel' : '', () => { if (mine) { S.sel = { src: i, k }; App.draw(); } })));
      const boardEl = p => { const b = S.board[p]; return h('div', { className: 'kboard' }, h('b', {}, `${p ? 'Computer' : 'You'} · ${b.score}`), b.rows.map((line, r) => {
        const ok = p === 0 && mine && S.sel && allowed(b, r, S.sel.k);
        return h('div', { className: 'kline' },
          h('button', { type: 'button', className: `pat ${ok ? 'can' : ''}`, ariaLabel: `row ${r + 1}`, on: () => { if (ok) { take(S, 0, S.sel.src, S.sel.k, r); App.draw(); } } }, Array.from({ length: r + 1 }, (_, i) => i < line.n ? tile(line.k) : h('span', { className: 'tl none' }))),
          h('div', { className: 'wallrow' }, [...Array(C).keys()].map(c => tile(colour(r, c), b.wall[r*C+c] ? '' : 'ghosted'))));
      }), h('div', { className: 'mute' }, `Floor: ${b.floor}`)); };
      root.append(msgEl(S.msg), h('div', { className: 'kilns' }, S.kilns.map(source)), source(S.centre, -1), boardEl(0),
        mine && S.sel ? h('div', { className: 'row' }, btn('Drop to floor', () => { take(S, 0, S.sel.src, S.sel.k, -1); App.draw(); }, 'ghost')) : '', boardEl(1));
      if (S.over) root.append(again());
    },
    tick(S) { if (S.turn === 1 && !S.over) App.later(() => bot(S), 900); }
  };
})();
