/* ---------- Little Estates (draft two-square plots) ---------- */
(() => {
  const N = 5, HOME_AT = 12, TER = ['field', 'forest', 'lake', 'pasture', 'mine'], ICON = ['🌾', '🌳', '💧', '🐄', '⛏'], TINT = ['#e6c95a', '#5f8a4b', '#6fa8c9', '#a9cf7c', '#9a8f88'];
  const nbr = i => [i >= N ? i - N : -1, i < N*(N-1) ? i + N : -1, i % N ? i - 1 : -1, i % N < N-1 ? i + 1 : -1].filter(x => x >= 0);
  const second = (i, rot) => rot === 0 ? (i % N < N-1 ? i + 1 : -1) : rot === 1 ? (i < N*(N-1) ? i + N : -1) : rot === 2 ? (i % N ? i - 1 : -1) : (i >= N ? i - N : -1);
  function legal(g, tile, i, rot) {
    const j = second(i, rot);
    if (j < 0 || i === HOME_AT || j === HOME_AT || g[i] || g[j]) return false;
    return [[i, tile.a], [j, tile.b]].some(([c, half]) => nbr(c).some(n => n === HOME_AT || (g[n] && g[n].t === half.t)));
  }
  const placements = (g, tile) => { const out = []; for (let i = 0; i < N*N; i++) for (let rot = 0; rot < 4; rot++) if (legal(g, tile, i, rot)) out.push({ i, rot }); return out; };
  const put = (g, tile, p) => { const n = [...g]; n[p.i] = tile.a; n[second(p.i, p.rot)] = tile.b; return n; };
  function score(g) {
    const seen = new Set(); let total = 0;
    for (let s = 0; s < N*N; s++) {
      if (!g[s] || seen.has(s)) continue;
      const q = [s]; seen.add(s); let size = 0, stars = 0;
      while (q.length) { const x = q.pop(); size++; stars += g[x].s; for (const n of nbr(x)) if (g[n] && !seen.has(n) && g[n].t === g[s].t) { seen.add(n); q.push(n); } }
      total += size * stars;
    }
    return total;
  }
  function makeTiles() {
    return shuffle(Array.from({ length: 24 }, (_, k) => {
      const t = k < 10 ? rnd(2) : rnd(5), u = k < 5 ? t : rnd(5), stars = () => Math.random() < .25 ? 1 + (Math.random() < .25) : 0;
      return { a: { t, s: stars() }, b: { t: u, s: stars() }, v: 0 };
    }).map(x => (x.v = (x.a.s + x.b.s) * 10 + x.a.t + x.b.t, x)));
  }
  const ORDER = [[0,1,1,0], [1,0,0,1]];
  function round(S) { S.offer = S.bag.splice(0, 4).sort((a, b) => a.v - b.v); S.pick = 0; S.order = ORDER[S.round++ % 2]; S.turn = S.order[0]; S.sel = null; }
  function after(S) {
    S.pick++; S.sel = null;
    if (S.offer.every(x => !x)) {
      if (!S.bag.length) { S.over = true; const a = score(S.g[0]), b = score(S.g[1]); S.msg = `${a > b ? 'You win!' : a < b ? 'The computer wins.' : 'Draw.'} ${a} to ${b}.`; return; }
      return round(S);
    }
    S.turn = S.order[S.pick];
  }
  function choose(S, p, k, place) { if (place) S.g[p] = put(S.g[p], S.offer[k], place); S.offer[k] = null; S.msg = place ? '' : `${p ? 'Computer' : 'You'} had no room and discarded.`; after(S); }
  function bot(S) {
    let best = null;
    S.offer.forEach((tile, k) => {
      if (!tile) return;
      const list = placements(S.g[1], tile);
      if (!list.length) { if (!best) best = { v: -1, k, place: null }; return; }
      for (const place of list) {
        const n = put(S.g[1], tile, place);
        const links = [place.i, second(place.i, place.rot)].reduce((a, c) => a + nbr(c).filter(x => n[x] && n[x].t === n[c].t).length, 0);
        const v = score(n) * 3 + links + (tile.a.s + tile.b.s) * 2 + Math.random();
        if (!best || v > best.v) best = { v, k, place };
      }
    });
    choose(S, 1, best.k, best.place);
  }
  Games.estates = {
    cat: 'Board', name: 'Little Estates', icon: '⌗', colour: '#5f7d3a', blurb: 'Draft plots into a five by five estate.', placements, score, choose, bot,
    rules: 'Take turns picking two-square plots and placing them in your 5×5 estate. Each plot must touch your house, or match the land on a neighbouring square. Each connected area scores its size times its stars. Six rounds of four plots. A plot that fits nowhere is discarded.',
    init() { const S = { bag: makeTiles(), g: [Array(25).fill(null), Array(25).fill(null)], round: 0, rot: 0, over: false, msg: 'Pick a plot, then tap where its first square goes.' }; round(S); return S; },
    render(root, S) {
      const mine = S.turn === 0 && !S.over, tile = S.sel !== null ? S.offer[S.sel] : null;
      const cell = (x, on, can) => { const e = h('button', { type: 'button', className: `land ${can ? 'can' : ''}`, on }, x ? [ICON[x.t], h('small', {}, '★'.repeat(x.s))] : ''); if (x) e.style.background = TINT[x.t]; return e; };
      const estate = p => h('div', { className: 'estate' + (p ? ' small' : '') }, S.g[p].map((x, i) => i === HOME_AT ? h('div', { className: 'land home' }, '🏠') : cell(x, () => { if (p === 0 && mine && tile && legal(S.g[0], tile, i, S.rot)) { choose(S, 0, S.sel, { i, rot: S.rot }); App.draw(); } }, p === 0 && mine && tile && legal(S.g[0], tile, i, S.rot))));
      root.append(msgEl(S.over ? S.msg : mine ? S.msg || 'Your pick.' : 'Computer is choosing…'), h('div', { className: 'offer' }, S.offer.map((t, k) => {
        if (!t) return h('div', { className: 'plot2 gone' });
        const e = h('button', { type: 'button', className: `plot2 ${S.sel === k ? 'sel' : ''}`, ariaLabel: `plot ${k + 1}`, on: () => { if (mine) { S.sel = k; App.draw(); } } }, [t.a, t.b].map(half => { const s = h('span', {}, ICON[half.t], h('small', {}, '★'.repeat(half.s))); s.style.background = TINT[half.t]; return s; }));
        return e;
      })));
      root.append(h('div', { className: 'mute' }, `You ${score(S.g[0])}`), estate(0));
      if (mine) root.append(h('div', { className: 'row' }, btn(`Second square: ${['right', 'below', 'left', 'above'][S.rot]} ⟳`, () => { S.rot = (S.rot + 1) % 4; App.draw(); }, 'ghost'),
        tile && !placements(S.g[0], tile).length ? btn('Discard plot', () => { choose(S, 0, S.sel, null); App.draw(); }) : null));
      root.append(h('div', { className: 'mute' }, `Computer ${score(S.g[1])}`), estate(1));
      if (S.over) root.append(again());
    },
    tick(S) { if (S.turn === 1 && !S.over) App.later(() => bot(S), 900); }
  };
})();

/* ---------- Dominoes (draw game) ---------- */
(() => {
  const set = () => { const d = []; for (let a = 0; a <= 6; a++) for (let b = a; b <= 6; b++) d.push([a, b]); return shuffle(d); };
  const ends = S => S.line.length ? [S.line[0][0], S.line[S.line.length-1][1]] : null;
  const fits = (S, t) => { const e = ends(S); return !e ? [1] : [0, 1].filter(side => t.includes(e[side])); };
  const can = (S, p) => S.hand[p].some(t => fits(S, t).length);
  const pips = hand => hand.reduce((a, t) => a + t[0] + t[1], 0);
  function finish(S, p, pts) {
    if (p !== null) S.score[p] += pts; S.over = true; S.done = Math.max(...S.score) >= 100;
    S.msg = p === null ? 'Blocked, level pips. No points.' : `${p ? 'Computer' : 'You'} scored ${pts}.` + (S.done ? (p ? ' The computer wins.' : ' You win!') : '');
  }
  function play(S, p, i, side) {
    const [t] = S.hand[p].splice(i, 1), e = ends(S);
    if (!e) S.line.push(t);
    else if (side === 0) S.line.unshift(t[1] === e[0] ? t : [t[1], t[0]]);
    else S.line.push(t[0] === e[1] ? t : [t[1], t[0]]);
    S.sel = null; S.passes = 0; S.msg = `${p ? 'Computer' : 'You'} played ${t[0]}|${t[1]}.`;
    if (!S.hand[p].length) return finish(S, p, pips(S.hand[1-p]));
    S.turn = 1 - p;
  }
  function draw(S, p) {
    if (S.stock.length) { S.hand[p].push(S.stock.pop()); S.msg = `${p ? 'Computer' : 'You'} drew a tile.`; return; }
    S.passes++; S.turn = 1 - p; S.msg = `${p ? 'Computer' : 'You'} passed.`;
    if (S.passes >= 2) { const a = pips(S.hand[0]), b = pips(S.hand[1]); finish(S, a === b ? null : a < b ? 0 : 1, Math.abs(a - b)); }
  }
  function bot(S) {
    if (!can(S, 1)) return draw(S, 1);
    const opts = S.hand[1].flatMap((t, i) => fits(S, t).map(side => ({ t, i, side }))), count = n => S.hand[1].filter(t => t.includes(n)).length;
    opts.sort((a, b) => (b.t[0] + b.t[1] + (b.t[0] === b.t[1] ? 5 : 0) + count(b.t[0]) + count(b.t[1])) - (a.t[0] + a.t[1] + (a.t[0] === a.t[1] ? 5 : 0) + count(a.t[0]) + count(a.t[1])));
    play(S, 1, opts[0].i, opts[0].side);
  }
  const PIPS = [[], [4], [0,8], [0,4,8], [0,2,6,8], [0,2,4,6,8], [0,2,3,5,6,8]];
  const half = n => h('span', { className: 'pips' }, Array.from({ length: 9 }, (_, i) => h('i', { className: PIPS[n].includes(i) ? 'on' : '' })));
  Games.dominoes = {
    cat: 'Board', name: 'Dominoes', icon: '⚂', colour: '#2f2f35', blurb: 'Match the ends. First to 100.', play, draw, bot, can, fits,
    rules: 'Match a tile to either end of the line. If you cannot, draw until you can, or pass when the pile is empty. The first to empty their hand scores the pips left with the other player. If both are stuck, the lower hand scores the difference. First to 100.',
    init(o, prev) { const d = set(); return { hand: [d.splice(0, 7), d.splice(0, 7)], stock: d, line: [], turn: 0, sel: null, passes: 0, over: false, done: false, score: prev?.score && !prev.done ? prev.score : [0, 0], msg: 'Your turn.' }; },
    render(root, S) {
      const mine = S.turn === 0 && !S.over;
      const go = side => { play(S, 0, S.sel, side); App.draw(); };
      root.append(msgEl(S.msg), h('div', { className: 'mute' }, `You ${S.score[0]} · computer ${S.score[1]} · computer holds ${S.hand[1].length} · pile ${S.stock.length}`),
        h('div', { className: 'line' }, S.line.map(t => h('div', { className: 'bone flat' }, half(t[0]), half(t[1])))),
        h('div', { className: 'line hands' }, S.hand[0].map((t, i) => h('button', { type: 'button', ariaLabel: `tile ${t[0]} ${t[1]}`, className: `bone ${S.sel === i ? 'sel' : ''} ${mine && !fits(S, t).length ? 'dim' : ''}`, on: () => {
          if (!mine) return; const f = fits(S, t); if (!f.length) return;
          S.sel = i; if (f.length === 1) return go(f[0]); App.draw();
        } }, half(t[0]), half(t[1])))));
      if (S.over) return root.append(h('div', { className: 'row' }, btn(S.done ? 'Play again' : 'Next hand', () => App.restart())));
      if (mine) root.append(h('div', { className: 'row' }, S.sel !== null ? [btn('Left end', () => go(0)), btn('Right end', () => go(1))] : null, !can(S, 0) ? btn(S.stock.length ? 'Draw' : 'Pass', () => { draw(S, 0); App.draw(); }) : null));
    },
    tick(S) { if (S.turn === 1 && !S.over) App.later(() => bot(S), 800); }
  };
})();

/* ---------- Canal Sketch (roll and draw, solo) ---------- */
(() => {
  const N = 6, ROUNDS = 7, FACES = [5, 5, 3, 3, 7, 3]; // bits: 1 north, 2 east, 4 south, 8 west
  const DIR = [[1, -N, 4], [2, 1, 8], [4, N, 1], [8, -1, 2]];
  const EXITS = [[1, 1], [4, 1], [N*1+N-1, 2], [N*4+N-1, 2], [N*(N-1)+4, 4], [N*(N-1)+1, 4], [N*4, 8], [N*1, 8]];
  const turn = m => ((m << 1) | (m >> 3)) & 15;
  const inside = (i, bit) => bit === 1 ? i >= N : bit === 4 ? i < N*(N-1) : bit === 8 ? i % N > 0 : i % N < N-1;
  const exit = (i, bit) => EXITS.some(([c, b]) => c === i && b === bit);
  function legal(g, i, m) {
    if (g[i]) return false;
    let linked = false;
    for (const [bit, d, back] of DIR) {
      const open = m & bit;
      if (!inside(i, bit)) { if (open && exit(i, bit)) linked = true; continue; }
      const other = g[i + d];
      if (!other) continue;
      if (!!open !== !!(other & back)) return false;
      if (open) linked = true;
    }
    return linked;
  }
  const anyFit = (g, m) => { for (let r = 0; r < 4; r++, m = turn(m)) if (g.some((_, i) => legal(g, i, m))) return true; return false; };
  function score(g) {
    const seen = new Set(); let routes = 0, dead = 0, centre = 0;
    for (let s = 0; s < N*N; s++) {
      if (!g[s]) continue;
      const r = s / N | 0, c = s % N; if (r >= 2 && r <= 3 && c >= 2 && c <= 3) centre++;
      for (const [bit, d] of DIR) if (g[s] & bit && (inside(s, bit) ? !g[s + d] : !exit(s, bit))) dead++;
      if (seen.has(s)) continue;
      const q = [s]; seen.add(s); let ex = 0;
      while (q.length) { const x = q.pop(); for (const [bit, d, back] of DIR) { if (!(g[x] & bit)) continue; if (!inside(x, bit)) { if (exit(x, bit)) ex++; } else if (g[x+d] & back && !seen.has(x+d)) { seen.add(x+d); q.push(x+d); } } }
      if (ex > 1) routes += (ex - 1) * 4;
    }
    return { routes, centre, dead, total: routes + centre - dead };
  }
  const roll = S => { S.dice = [0,0,0].map(() => ({ m: FACES[rnd(6)], used: false })); S.sel = null; };
  const shape = (m, cls = '') => h('span', { className: 'canal ' + cls }, DIR.map(([bit], k) => m & bit ? h('i', { className: 'a' + k }) : null), m ? h('b') : null);
  Games.canal = {
    cat: 'Dice and solo', name: 'Canal Sketch', icon: '╋', colour: '#2a7f8e', blurb: 'Roll pieces and join the harbours.', score, legal,
    rules: 'Each round, roll three canal pieces and place them on the map. A piece must join a harbour gate or an existing canal, and canals may never run into a blank side of a neighbour. Turn pieces as you like. You may skip a piece only if it fits nowhere. After seven rounds: each network scores 4 for every gate after its first, each centre square 1, and each dead end costs 1.',
    init(o, prev) { const S = { g: Array(N*N).fill(0), round: 1, over: false, best: prev?.best || 0 }; roll(S); return S; },
    render(root, S) {
      const sc = score(S.g), die = S.sel !== null ? S.dice[S.sel] : null, stuck = S.dice.every(d => d.used || !anyFit(S.g, d.m));
      root.append(msgEl(S.over ? `Final score ${sc.total}. Best ${S.best}.` : `Round ${S.round} of ${ROUNDS} · score ${sc.total}`), h('div', { className: 'mute' }, `Routes ${sc.routes} · centre ${sc.centre} · dead ends −${sc.dead}`));
      const grid = h('div', { className: 'canals' });
      for (let r = -1; r <= N; r++) for (let c = -1; c <= N; c++) {
        const i = r * N + c, outer = r < 0 || r >= N || c < 0 || c >= N;
        if (outer) { const gate = EXITS.some(([x, b]) => { const y = x / N | 0, z = x % N; return b === 1 ? r === -1 && c === z : b === 4 ? r === N && c === z : b === 8 ? c === -1 && r === y : c === N && r === y; }); grid.append(h('span', { className: gate ? 'gate' : 'edge' }, gate ? '⚓' : '')); continue; }
        const can = die && legal(S.g, i, die.m);
        grid.append(h('button', { type: 'button', ariaLabel: `map ${i}`, className: `pipe ${can ? 'can' : ''}`, on: () => { if (can) { S.g[i] = die.m; die.used = true; S.sel = null; App.draw(); } } }, shape(S.g[i])));
      }
      root.append(grid);
      if (S.over) return root.append(again());
      root.append(h('div', { className: 'row' }, S.dice.map((d, k) => h('button', { type: 'button', ariaLabel: `piece ${k + 1}`, className: `pipe pick ${S.sel === k ? 'sel' : ''} ${d.used ? 'used' : ''}`, on: () => { if (!d.used) { S.sel = k; App.draw(); } } }, shape(d.m)))),
        h('div', { className: 'row' }, btn('Turn ⟳', () => { die.m = turn(die.m); App.draw(); }, 'ghost', !die),
          btn(S.round === ROUNDS ? 'Finish' : 'Next round', () => { if (S.round === ROUNDS) { S.over = true; S.best = Math.max(S.best, score(S.g).total); } else { S.round++; roll(S); } App.draw(); }, '', !stuck)));
    }
  };
})();

/* ---------- Town Plan (fit shapes, score goals, solo) ---------- */
(() => {
  const N = 8, KIND = ['', 'house', 'park', 'water', 'farm'], ICON = ['', '🏠', '🌳', '💧', '🌾'];
  const SHAPES = [[[0,0],[0,1]], [[0,0],[0,1],[0,2]], [[0,0],[1,0],[1,1]], [[0,0],[0,1],[1,0],[1,1]], [[0,0],[0,1],[0,2],[1,1]], [[0,0],[1,0],[2,0],[2,1]], [[0,0],[0,1],[1,1],[1,2]], [[0,0],[0,1],[0,2],[0,3]]];
  const norm = cells => { const y = Math.min(...cells.map(c => c[0])), x = Math.min(...cells.map(c => c[1])); return cells.map(c => [c[0] - y, c[1] - x]); };
  const nbr = i => [i >= N ? i - N : -1, i < N*(N-1) ? i + N : -1, i % N ? i - 1 : -1, i % N < N-1 ? i + 1 : -1].filter(x => x >= 0);
  const at = (g, shape, i) => { const r = i / N | 0, c = i % N, out = []; for (const [a, b] of shape) { const y = r + a, x = c + b; if (y >= N || x >= N || x < 0 || g[y*N+x]) return null; out.push(y*N+x); } return out; };
  const fitsAny = (g, shape) => { let s = shape; for (let f = 0; f < 2; f++) { for (let r = 0; r < 4; r++) { if (g.some((_, i) => at(g, s, i))) return true; s = norm(s.map(([a, b]) => [b, -a])); } s = norm(s.map(([a, b]) => [a, -b])); } return false; };
  function score(g) {
    const beside = (k, other) => g.filter((v, i) => v === k && nbr(i).some(n => g[n] === other)).length;
    let biggest = 0; const seen = new Set();
    g.forEach((v, s) => { if (v !== 1 || seen.has(s)) return; const q = [s]; seen.add(s); let n = 0; while (q.length) { const x = q.pop(); n++; for (const y of nbr(x)) if (g[y] === 1 && !seen.has(y)) { seen.add(y); q.push(y); } } biggest = Math.max(biggest, n); });
    let lines = 0; for (let i = 0; i < N; i++) { if ([...Array(N).keys()].every(c => g[i*N+c])) lines++; if ([...Array(N).keys()].every(r => g[r*N+i])) lines++; }
    return { neighbourhood: biggest, parks: beside(2, 1), irrigation: beside(3, 4), streets: lines * 4, total: biggest + beside(2, 1) + beside(3, 4) + lines * 4 };
  }
  function deal(S) {
    let shape = S.shapes[S.turn]; const two = shuffle([1,2,3,4]).slice(0, 2);
    if (!fitsAny(S.g, shape)) shape = [[0,0]];
    S.card = { shape, kinds: two }; S.kind = two[0];
  }
  Games.town = {
    cat: 'Dice and solo', name: 'Town Plan', icon: '⊞', colour: '#7a6a3a', blurb: 'Fit the shapes, meet four goals.', score,
    rules: 'Twelve turns. Each gives a shape and a choice of two land types. Turn or flip it, then tap where its top-left should go. Rocks block four squares. Score: your largest group of houses, 1 per park touching a house, 1 per water touching a farm, and 4 per full row or column. A shape that cannot fit becomes a single square.',
    init(o, prev) { const g = Array(N*N).fill(0); shuffle([...Array(64).keys()]).slice(0, 4).forEach(i => g[i] = 9); const S = { g, turn: 0, shapes: shuffle([...SHAPES, ...shuffle([...SHAPES]).slice(0, 4)]), over: false, best: prev?.best || 0 }; deal(S); return S; },
    render(root, S) {
      const sc = score(S.g);
      root.append(msgEl(S.over ? `Town finished: ${sc.total}. Best ${S.best}.` : `Turn ${S.turn + 1} of 12 · score ${sc.total}`), h('div', { className: 'mute' }, `Houses ${sc.neighbourhood} · parks ${sc.parks} · water ${sc.irrigation} · streets ${sc.streets}`));
      root.append(h('div', { className: 'town' }, S.g.map((v, i) => h('button', { type: 'button', ariaLabel: `block ${i}`, className: `blk k${v}`, on: () => {
        if (S.over) return; const cells = at(S.g, S.card.shape, i); if (!cells) return;
        cells.forEach(c => S.g[c] = S.kind); S.turn++;
        if (S.turn === 12) { S.over = true; S.best = Math.max(S.best, score(S.g).total); } else deal(S);
        App.draw();
      } }, v === 9 ? '🪨' : ICON[v]))));
      if (S.over) return root.append(again());
      const w = Math.max(...S.card.shape.map(c => c[1])) + 1, hgt = Math.max(...S.card.shape.map(c => c[0])) + 1;
      const preview = h('div', { className: 'preview' }, Array.from({ length: w * hgt }, (_, i) => h('span', { className: S.card.shape.some(([a, b]) => a * w + b === i) ? `blk k${S.kind}` : '' })));
      preview.style.gridTemplateColumns = `repeat(${w},24px)`;
      if (!S.g.some((_, i) => at(S.g, S.card.shape, i))) root.append(h('div', { className: 'mute' }, 'It does not fit this way round. Turn or flip it.'));
      root.append(preview, h('div', { className: 'row' }, S.card.kinds.map(k => btn(`${ICON[k]} ${KIND[k]}`, () => { S.kind = k; App.draw(); }, S.kind === k ? '' : 'ghost')),
        btn('Turn ⟳', () => { S.card.shape = norm(S.card.shape.map(([a, b]) => [b, -a])); App.draw(); }, 'ghost'), btn('Flip ⇋', () => { S.card.shape = norm(S.card.shape.map(([a, b]) => [a, -b])); App.draw(); }, 'ghost')));
    }
  };
})();

/* ---------- Cipher Lab (deduce the code, solo) ---------- */
(() => {
  const CODES = []; for (let a = 1; a <= 5; a++) for (let b = 1; b <= 5; b++) for (let c = 1; c <= 5; c++) CODES.push([a, b, c]);
  const cmp = (a, b) => a < b ? 0 : a === b ? 1 : 2, sum = c => c[0] + c[1] + c[2];
  const CHECKS = [
    ['First digit: below, equal to or above 3', c => cmp(c[0], 3)], ['Second digit: below, equal to or above 3', c => cmp(c[1], 3)], ['Third digit: below, equal to or above 3', c => cmp(c[2], 3)],
    ['First digit: odd or even', c => c[0] % 2], ['Second digit: odd or even', c => c[1] % 2], ['Third digit: odd or even', c => c[2] % 2],
    ['First against second: smaller, same, larger', c => cmp(c[0], c[1])], ['Second against third: smaller, same, larger', c => cmp(c[1], c[2])], ['First against third: smaller, same, larger', c => cmp(c[0], c[2])],
    ['Total: under 8, 8 to 10, or over 10', c => sum(c) < 8 ? 0 : sum(c) <= 10 ? 1 : 2], ['Total: odd or even', c => sum(c) % 2], ['How many even digits', c => c.filter(x => x % 2 === 0).length],
    ['How many repeats: none, a pair, all three', c => 3 - new Set(c).size], ['How many digits are 1', c => c.filter(x => x === 1).length], ['How many digits are 5', c => c.filter(x => x === 5).length],
    ['First plus second: below, equal to or above 6', c => cmp(c[0] + c[1], 6)], ['Order: rising, falling or neither', c => c[0] < c[1] && c[1] < c[2] ? 0 : c[0] > c[1] && c[1] > c[2] ? 1 : 2]];
  function make() {
    for (;;) {
      const code = CODES[rnd(125)]; let left = CODES; const used = [];
      for (const k of shuffle([...CHECKS.keys()])) {
        const next = left.filter(c => CHECKS[k][1](c) === CHECKS[k][1](code));
        if (next.length < left.length) { used.push(k); left = next; }
        if (left.length === 1) break;
      }
      if (left.length === 1 && used.length >= 4 && used.length <= 6) return { code, used };
    }
  }
  const passes = (S, k, p) => CHECKS[k][1](p) === CHECKS[k][1](S.code);
  Games.cipher = {
    cat: 'Dice and solo', name: 'Cipher Lab', icon: '⌬', colour: '#4a3f78', blurb: 'Deduce the code in as few tests as you can.', make, CHECKS, CODES,
    rules: 'Find the three-digit code (each digit 1 to 5). Set any trial number and run a test on it. A test says yes if your trial gives the same answer as the secret code for that question, and no if it does not. It never tells you the code’s answer outright. Guess when you are sure: you have two guesses. Fewer tests is better.',
    init(o, prev) { return { ...make(), trial: [1, 1, 1], log: [], guesses: 2, over: false, msg: 'Set a trial number, then tap a test.', best: prev?.best || null }; },
    render(root, S) {
      root.append(msgEl(S.msg), h('div', { className: 'row' }, S.trial.map((d, i) => btn(String(d), () => { S.trial[i] = d % 5 + 1; App.draw(); }, 'digit', S.over))), h('div', { className: 'mute' }, 'Tap a digit to change it.'));
      root.append(h('div', { className: 'tests' }, S.used.map((k, n) => h('button', { type: 'button', className: 'test', on: () => { if (S.over) return; S.log.unshift({ n, t: S.trial.join(''), ok: passes(S, k, S.trial) }); App.draw(); } }, h('b', {}, 'ABCDEF'[n]), h('span', {}, CHECKS[k][0])))));
      root.append(h('div', { className: 'row' }, btn(`Guess ${S.trial.join('')} (${S.guesses} left)`, () => {
        if (S.trial.join('') === S.code.join('')) { S.over = true; S.best = S.best === null ? S.log.length : Math.min(S.best, S.log.length); S.msg = `Cracked in ${S.log.length} tests. Best ${S.best}.`; }
        else if (--S.guesses === 0) { S.over = true; S.msg = `Locked out. The code was ${S.code.join('')}.`; } else S.msg = 'Not the code. One guess left.';
        App.draw();
      }, '', S.over), S.over ? btn('New code', () => App.restart()) : null));
      root.append(h('div', { className: 'log' }, S.log.map(l => h('div', {}, `${l.t} · test ${'ABCDEF'[l.n]} · `, h('b', {}, l.ok ? 'yes' : 'no')))));
    }
  };
})();

/* ---------- Court Siege (solo card battle) ---------- */
(() => {
  const suitOf = c => Math.floor(c / 13), val = c => { const r = c % 13; return r === 12 ? 1 : r <= 8 ? r + 2 : r === 9 ? 10 : r === 10 ? 12 : 14; };
  const FOE = { 9: [16, 7], 10: [22, 10], 11: [30, 14] };
  const draw = (S, n) => { while (n-- > 0 && S.hand.length < 8 && S.deck.length) S.hand.push(S.deck.pop()); };
  const foe = S => S.foes[0];
  function setFoe(S) { if (!S.foes.length) { S.over = true; S.msg = 'The court has fallen. You win!'; return; } S.hp = FOE[foe(S) % 13][0]; S.shield = 0; }
  const atk = S => Math.max(0, FOE[foe(S) % 13][1] - S.shield);
  const valid = cs => cs.length === 1 || (cs.length === 2 && cs.some(c => c % 13 === 12));
  function attack(S) {
    const cs = S.sel, power = cs.reduce((a, c) => a + val(c), 0), suits = new Set(cs.map(suitOf)), immune = suitOf(foe(S));
    S.hand = S.hand.filter(c => !cs.includes(c)); S.sel = [];
    const has = s => suits.has(s) && immune !== s;
    if (has(2)) { const back = shuffle(S.pile).splice(0, power); S.pile = S.pile.filter(c => !back.includes(c)); S.deck.unshift(...back); }
    if (has(1)) draw(S, Math.ceil(power / 2));
    if (has(3)) S.shield += power;
    const dmg = power * (has(0) ? 2 : 1); S.hp -= dmg; S.pile.push(...cs);
    if (S.hp <= 0) {
      const f = S.foes.shift(); if (S.hp === 0) { S.deck.push(f); S.msg = 'Exact hit. They join your deck.'; } else { S.pile.push(f); S.msg = 'Guard defeated.'; }
      draw(S, 2); return setFoe(S);
    }
    S.msg = `You hit for ${dmg}.`;
    if (atk(S) === 0) { draw(S, 1); return; }
    S.phase = 'defend'; check(S);
  }
  function check(S) { if (S.hand.reduce((a, c) => a + val(c), 0) < atk(S) && !S.rally) { S.over = true; S.msg = 'Your line broke. The siege is lost.'; } }
  function defend(S) { S.hand = S.hand.filter(c => !S.sel.includes(c)); S.pile.push(...S.sel); S.sel = []; S.phase = 'attack'; draw(S, 1); S.msg = 'You held. Attack again.'; if (!S.hand.length && !S.rally) { S.over = true; S.msg = 'No cards left. The siege is lost.'; } }
  function rally(S) { S.rally--; S.pile.push(...S.hand); S.hand = []; S.sel = []; draw(S, 8); S.msg = 'Fresh troops.'; if (S.phase === 'defend') check(S); }
  Games.siege = {
    cat: 'Cards', name: 'Court Siege', icon: '♜', colour: '#5a2a52', blurb: 'Bring down all twelve royals, solo.', attack, defend, rally, atk, val, valid,
    rules: 'Twelve royals guard the court: jacks, then queens, then kings. Attack with one card, or an ace plus another. ♣ doubles damage, ♠ lowers that guard’s attack, ♦ draws half the value, ♥ returns discards to the deck. A guard ignores the power of its own suit. If it survives, discard cards worth at least its attack. You may swap your whole hand twice. An exact finishing hit recruits the royal.',
    init() {
      const deck_ = shuffle([...Array(52).keys()].filter(c => c % 13 < 9 || c % 13 === 12));
      const S = { deck: deck_, hand: [], pile: [], foes: [9, 10, 11].flatMap(r => shuffle([0,1,2,3]).map(s => s * 13 + r)), sel: [], phase: 'attack', rally: 2, over: false, msg: 'Choose your attack.' };
      draw(S, 8); setFoe(S); return S;
    },
    render(root, S) {
      const need = S.foes.length ? atk(S) : 0, sum = S.sel.reduce((a, c) => a + val(c), 0);
      root.append(felt(
        note(`Royals left ${S.foes.length} · deck ${S.deck.length} · discards ${S.pile.length}`),
        S.foes.length ? h('div', { className: 'table' }, cardEl(foe(S)), h('div', { className: 'msg' }, `Health ${Math.max(0, S.hp)}`, h('br'), `Attack ${need}`)) : null,
        h('div', { className: 'msg' }, S.msg),
        h('div', { className: 'hand' }, [...S.hand].sort((a, b) => val(a) - val(b)).map(c => cardEl(c, { cls: S.sel.includes(c) ? 'sel' : '', on: () => { if (!S.over) { toggle(S, c); App.draw(); } } }))),
        h('div', { className: 'row' }, S.over ? btn('Play again', () => App.restart()) : [
          S.phase === 'attack' ? btn(`Attack${sum ? ' ' + sum : ''}`, () => { attack(S); App.draw(); }, '', !valid(S.sel)) : btn(`Defend ${sum} / ${need}`, () => { defend(S); App.draw(); }, '', sum < need),
          btn(`Swap hand (${S.rally})`, () => { rally(S); App.draw(); }, 'ghost', !S.rally)])));
    }
  };
})();
