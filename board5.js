/* ---------- Shogi ---------- */
(() => {
  const G = [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,0]]; // forward is -row for black
  const STEP = { K: [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]], G, S: [[-1,-1],[-1,0],[-1,1],[1,-1],[1,1]], N: [[-2,-1],[-2,1]], P: [[-1,0]], '+P': G, '+L': G, '+N': G, '+S': G, '+R': [[-1,-1],[-1,1],[1,-1],[1,1]], '+B': [[-1,0],[1,0],[0,-1],[0,1]] };
  const SLIDE = { L: [[-1,0]], R: [[-1,0],[1,0],[0,-1],[0,1]], B: [[-1,-1],[-1,1],[1,-1],[1,1]], '+R': [[-1,0],[1,0],[0,-1],[0,1]], '+B': [[-1,-1],[-1,1],[1,-1],[1,1]] };
  const VALUE = { P: 100, L: 300, N: 320, S: 450, G: 500, B: 800, R: 1000, K: 0, '+P': 550, '+L': 500, '+N': 500, '+S': 500, '+B': 1100, '+R': 1350 };
  const KANJI = { K: '玉', R: '飛', B: '角', G: '金', S: '銀', N: '桂', L: '香', P: '歩', '+R': '龍', '+B': '馬', '+S': '全', '+N': '圭', '+L': '杏', '+P': 'と' };
  const sideOf = p => p === '' ? null : p === p.toUpperCase() ? 'b' : 'w';
  const type = p => p.toUpperCase();
  const as = (t, side) => side === 'b' ? t : t.toLowerCase();
  const other = s => s === 'b' ? 'w' : 'b';
  const start = () => {
    const back = ['L','N','S','G','K','G','S','N','L'], b = Array(81).fill('');
    back.forEach((t, c) => { b[c] = t.toLowerCase(); b[72 + c] = t; });
    b[10] = 'r'; b[16] = 'b'; b[64] = 'B'; b[70] = 'R';
    for (let c = 0; c < 9; c++) { b[18 + c] = 'p'; b[54 + c] = 'P'; }
    return { b, hand: { b: {}, w: {} }, side: 'b' };
  };
  const zone = (side, r) => side === 'b' ? r <= 2 : r >= 6;
  const dead = (t, side, r) => { const d = side === 'b' ? r : 8 - r; return ((t === 'P' || t === 'L') && d === 0) || (t === 'N' && d <= 1); };
  function targets(b, i) {
    const p = b[i], side = sideOf(p), t = type(p), f = side === 'b' ? 1 : -1, r = i / 9 | 0, c = i % 9, out = [];
    for (const [dr, dc] of STEP[t] || []) { const y = r + dr * f, x = c + dc * f; if (y >= 0 && y < 9 && x >= 0 && x < 9 && sideOf(b[y*9+x]) !== side) out.push(y*9+x); }
    for (const [dr, dc] of SLIDE[t] || []) for (let k = 1; ; k++) { const y = r + dr * f * k, x = c + dc * f * k; if (y < 0 || y > 8 || x < 0 || x > 8 || sideOf(b[y*9+x]) === side) break; out.push(y*9+x); if (b[y*9+x]) break; }
    return out;
  }
  function pseudo(s, near) {
    const out = [], { b, side } = s;
    for (let i = 0; i < 81; i++) {
      if (sideOf(b[i]) !== side) continue;
      const t = type(b[i]);
      for (const to of targets(b, i)) {
        const r = to / 9 | 0, can = 'RBSNLP'.includes(t) && t.length === 1 && (zone(side, r) || zone(side, i / 9 | 0));
        if (can) out.push({ from: i, to, up: true });
        if (!(t.length === 1 && dead(t, side, r))) out.push({ from: i, to, up: false });
      }
    }
    const kings = near ? b.map((p, i) => type(p) === 'K' ? i : -1).filter(i => i >= 0) : null;
    for (const [t, n] of Object.entries(s.hand[side])) {
      if (!n) continue;
      for (let to = 0; to < 81; to++) {
        const r = to / 9 | 0, c = to % 9;
        if (b[to] || dead(t, side, r)) continue;
        if (kings && !kings.some(k => Math.abs((k / 9 | 0) - r) <= 1 && Math.abs(k % 9 - c) <= 1)) continue;
        if (t === 'P' && [...Array(9).keys()].some(y => b[y*9+c] === as('P', side))) continue;
        out.push({ drop: t, to });
      }
    }
    return out;
  }
  function play(s, m) {
    const b = [...s.b], hand = { b: { ...s.hand.b }, w: { ...s.hand.w } }, side = s.side;
    if (m.drop) { b[m.to] = as(m.drop, side); hand[side][m.drop]--; }
    else {
      const got = b[m.to];
      if (got) { const t = type(got).replace('+', ''); if (t !== 'K') hand[side][t] = (hand[side][t] || 0) + 1; }
      b[m.to] = m.up ? as('+' + type(b[m.from]), side) : b[m.from]; b[m.from] = '';
    }
    return { b, hand, side: other(side), last: m.to };
  }
  const kingAt = (b, side) => b.indexOf(as('K', side));
  const attacked = (b, sq, by) => b.some((p, i) => sideOf(p) === by && targets(b, i).includes(sq));
  const inCheck = (s, side) => attacked(s.b, kingAt(s.b, side), other(side));
  function legal(s, mateCheck = true) {
    return pseudo(s).filter(m => {
      const n = play(s, m); if (inCheck(n, s.side)) return false;
      if (mateCheck && m.drop === 'P' && inCheck(n, n.side) && !legal(n, false).length) return false;
      return true;
    });
  }
  function material(s, side) {
    let v = 0;
    for (const p of s.b) if (p) v += (sideOf(p) === side ? 1 : -1) * VALUE[type(p)];
    for (const [t, n] of Object.entries(s.hand[side])) v += VALUE[t] * n * 1.1;
    for (const [t, n] of Object.entries(s.hand[other(side)])) v -= VALUE[t] * n * 1.1;
    return v;
  }
  const search = { moves: s => pseudo(s, true).sort((a, b) => (s.b[b.to] ? 1 : 0) - (s.b[a.to] ? 1 : 0)), play, over: s => kingAt(s.b, s.side) < 0 ? -100000 : null, score: s => {
    let v = material(s, s.side);
    for (let i = 0; i < 81; i++) { const p = s.b[i]; if (p && type(p) !== 'K') { const r = i / 9 | 0; v += (sideOf(p) === s.side ? 1 : -1) * (sideOf(p) === 'b' ? 8 - r : r) * 3; } }
    return v;
  } };
  function botMove(s, level) {
    const list = legal(s); let best = null, top = -Infinity;
    for (const m of shuffle(list)) {
      const n = play(s, m);
      const v = -negamax(search, n, level - 1, -Infinity, -top + 60) + Math.random() * [200, 25, 10][level - 1];
      if (v > top) { top = v; best = m; }
    }
    return best;
  }
  Games.shogi = {
    cat: 'Board', name: 'Shogi', icon: '将', colour: '#8a6a2f', blurb: 'Japanese chess. Captured pieces fight for you.', legal, play, start, botMove,
    rules: 'You are at the bottom and move first. Capture a piece and you may later drop it back as your own. Pieces reaching the far three rows may promote (red). Pawns cannot be dropped twice in one column, or dropped to give mate. Checkmate wins. Use the Letters button if the characters are unfamiliar: K king, R rook, B bishop, G gold, S silver, N knight, L lance, P pawn, + promoted.',
    init(o, prev) { return { ...start(), sel: null, ask: null, level: prev?.level || 2, letters: prev?.letters ?? true }; },
    render(root, S) {
      const all = legal(S), over = !all.length, mine = S.side === 'b' && !over;
      const mark = p => S.letters ? type(p) : KANJI[type(p)];
      const from = m => S.sel && (S.sel.drop ? m.drop === S.sel.drop : m.from === S.sel.from);
      const to = mine ? all.filter(from) : [];
      const apply = m => { Object.assign(S, play(S, m), { sel: null, ask: null }); App.draw(); };
      root.append(levelRow(S), msgEl(over ? (S.side === 'b' ? 'Checkmate. The computer wins.' : 'Checkmate. You win!') : S.side === 'w' ? 'Computer is thinking…' : inCheck(S, 'b') ? 'You are in check.' : 'Your move.'));
      const hand = side => h('div', { className: 'komadai' }, side === 'w' ? 'Captured by computer: ' : 'Your captures (tap to drop): ', Object.entries(S.hand[side]).filter(([, n]) => n).map(([t, n]) => h('button', { type: 'button', className: 'btn ghost ' + (side === 'b' && S.sel?.drop === t ? 'on' : ''), on: () => { if (side === 'b' && mine) { S.sel = { drop: t }; S.ask = null; App.draw(); } } }, `${mark(t)}${n > 1 ? '×' + n : ''}`)));
      root.append(hand('w'), h('div', { className: 'shogi' }, S.b.map((p, i) => h('button', { type: 'button', ariaLabel: `square ${i}`, className: `${S.sel && S.sel.from === i ? 'sel' : ''} ${to.some(m => m.to === i) ? 'can' : ''} ${S.last === i ? 'last' : ''}`, on: () => {
        if (!mine) return;
        const hits = to.filter(m => m.to === i);
        if (hits.length === 1) return apply(hits[0]);
        if (hits.length === 2) { S.ask = i; return App.draw(); }
        S.sel = sideOf(p) === 'b' ? { from: i } : null; S.ask = null; App.draw();
      } }, p ? h('span', { className: `koma ${sideOf(p)} ${p.startsWith('+') ? 'pro' : ''}` }, mark(p)) : ''))), hand('b'));
      if (S.ask !== null && mine) root.append(h('div', { className: 'row' }, btn('Promote', () => apply(to.find(m => m.to === S.ask && m.up))), btn('Stay as is', () => apply(to.find(m => m.to === S.ask && !m.up)), 'ghost')));
      root.append(h('div', { className: 'row' }, btn(S.letters ? 'Show characters' : 'Show letters', () => { S.letters = !S.letters; App.draw(); }, 'ghost'), over ? btn('Play again', () => App.restart()) : null));
    },
    tick(S) { if (S.side === 'w' && legal(S).length) App.later(() => Object.assign(S, play(S, botMove(S, S.level))), 400); }
  };
})();

/* ---------- Four Traits ---------- */
(() => {
  const LINES = [];
  for (let i = 0; i < 4; i++) { LINES.push([0,1,2,3].map(c => i*4+c), [0,1,2,3].map(r => r*4+i)); }
  LINES.push([0,5,10,15], [3,6,9,12]);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) LINES.push([r*4+c, r*4+c+1, r*4+c+4, r*4+c+5]);
  const wins = b => LINES.some(l => l.every(i => b[i] !== null) && (l.reduce((a, i) => a & b[i], 15) || l.reduce((a, i) => a & ~b[i], 15)));
  const winsAt = (b, i, p) => { const n = [...b]; n[i] = p; return wins(n); };
  const canWin = (b, p) => b.some((x, i) => x === null && winsAt(b, i, p));
  const free = b => [...b.keys()].filter(i => b[i] === null);
  const unused = (b, extra) => [...Array(16).keys()].filter(p => !b.includes(p) && p !== extra);
  function botTurn(S) {
    const lv = S.level, cells = free(S.board);
    let cell = lv > 1 || Math.random() < .5 ? cells.find(i => winsAt(S.board, i, S.piece)) : undefined;
    if (cell === undefined) {
      const rate = i => { const n = [...S.board]; n[i] = S.piece; const safe = unused(n).filter(p => !canWin(n, p)).length; return (lv === 1 ? 0 : safe) + Math.random() * (lv === 3 ? 1 : 4); };
      cell = cells.map(i => [rate(i), i]).sort((a, b) => b[0] - a[0])[0][1];
    }
    S.board[cell] = S.piece; S.piece = null;
    if (wins(S.board)) { S.over = 'The computer wins.'; return; }
    const rest = unused(S.board); if (!rest.length) { S.over = 'Draw.'; return; }
    const safe = rest.filter(p => !canWin(S.board, p)), pool = lv === 1 && Math.random() < .5 ? rest : safe.length ? safe : rest;
    S.piece = pool[rnd(pool.length)]; S.turn = 0; S.step = 'place';
  }
  const shape = p => h('span', { className: `qp ${p & 1 ? 'tall' : ''} ${p & 2 ? 'dark' : ''} ${p & 4 ? 'square' : ''} ${p & 8 ? 'holed' : ''}` });
  Games.traits = {
    cat: 'Board', name: 'Four Traits', icon: '◍', colour: '#5a4a3a', blurb: 'You choose the piece your rival must place.', wins, botTurn,
    rules: 'Sixteen pieces, each tall or short, dark or light, square or round, holed or solid. Place the piece you are given, then choose one for the computer. Complete a row, column, diagonal or 2×2 block where all four share any trait to win.',
    init(o, prev) { return { board: Array(16).fill(null), piece: null, step: 'give', turn: 0, over: null, level: prev?.level || 2 }; },
    render(root, S) {
      const mine = S.turn === 0 && !S.over;
      root.append(levelRow(S), msgEl(S.over || (!mine ? 'Computer is thinking…' : S.step === 'place' ? 'Place this piece.' : 'Choose a piece for the computer.')));
      if (S.piece !== null) root.append(h('div', { className: 'row' }, shape(S.piece)));
      root.append(h('div', { className: 'quad' }, S.board.map((p, i) => h('button', { type: 'button', ariaLabel: `cell ${i}`, on: () => {
        if (!mine || S.step !== 'place' || p !== null) return;
        S.board[i] = S.piece; S.piece = null; S.step = 'give';
        if (wins(S.board)) S.over = 'You win!'; else if (!unused(S.board).length) S.over = 'Draw.';
        App.draw();
      } }, p === null ? '' : shape(p)))));
      if (S.over) return root.append(h('div', { className: 'row' }, btn('Play again', () => App.restart())));
      root.append(h('div', { className: 'tray' }, unused(S.board, S.piece).map(p => h('button', { type: 'button', ariaLabel: `piece ${p}`, on: () => { if (mine && S.step === 'give') { S.piece = p; S.turn = 1; App.draw(); } } }, shape(p)))));
    },
    tick(S) { if (S.turn === 1 && !S.over) App.later(() => botTurn(S), 900); }
  };
})();

/* ---------- Bug Ring (hex insect game) ---------- */
(() => {
  const DIR = [[1,0],[1,-1],[0,-1],[-1,0],[-1,1],[0,1]];
  const KIND = { Q: ['🐝', 'Queen', 1], B: ['🪲', 'Beetle', 2], G: ['🦗', 'Hopper', 3], S: ['🕷', 'Spider', 2], A: ['🐜', 'Ant', 2] };
  const key = (q, r) => q + ',' + r, xy = k => k.split(',').map(Number);
  const nb = k => { const [q, r] = xy(k); return DIR.map(([a, b]) => key(q + a, r + b)); };
  const top = (b, k) => b[k]?.[b[k].length - 1];
  const without = (b, k) => { const n = { ...b }; if (n[k].length > 1) n[k] = n[k].slice(0, -1); else delete n[k]; return n; };
  const withPiece = (b, k, p) => ({ ...b, [k]: [...(b[k] || []), p] });
  function connected(b) {
    const keys = Object.keys(b); if (!keys.length) return true;
    const seen = new Set([keys[0]]), q = [keys[0]];
    while (q.length) for (const n of nb(q.pop())) if (b[n] && !seen.has(n)) { seen.add(n); q.push(n); }
    return seen.size === keys.length;
  }
  // ground slide: exactly one of the two shared neighbours occupied
  function slides(b, from) {
    const n = nb(from), out = [];
    n.forEach((t, i) => { if (!b[t] && (!!b[n[(i + 5) % 6]]) !== (!!b[n[(i + 1) % 6]])) out.push(t); });
    return out;
  }
  function destinations(b, k) {
    const p = top(b, k), rest = without(b, k);
    if (!connected(rest)) return [];
    if (p.t === 'Q') return slides(rest, k);
    if (p.t === 'B') { const high = b[k].length > 1; return nb(k).filter(t => rest[t] || high || (nb(t).some(x => rest[x]) && (slides(rest, k).includes(t)))); }
    if (p.t === 'G') return DIR.flatMap(([a, c]) => { let [q, r] = xy(k); let n = 0; do { q += a; r += c; n++; } while (rest[key(q, r)]); return n > 1 ? [key(q, r)] : []; });
    if (p.t === 'S') { const out = new Set(); for (const a of slides(rest, k)) for (const c of slides(rest, a)) if (c !== k) out.add(c); return [...out]; }
    const seen = new Set([k]), q = [k];
    while (q.length) for (const t of slides(rest, q.pop())) if (!seen.has(t)) { seen.add(t); q.push(t); }
    seen.delete(k); return [...seen];
  }
  function drops(s, side) {
    const keys = Object.keys(s.b);
    if (!keys.length) return ['0,0'];
    if (keys.length === 1 && top(s.b, keys[0]).s !== side) return nb(keys[0]);
    const out = new Set();
    for (const k of keys) if (top(s.b, k).s === side) for (const t of nb(k)) if (!s.b[t] && nb(t).every(x => !s.b[x] || top(s.b, x).s === side)) out.add(t);
    return [...out];
  }
  const queenDown = (s, side) => Object.values(s.b).some(st => st.some(p => p.t === 'Q' && p.s === side));
  function moves(s) {
    const side = s.side, out = [], down = queenDown(s, side), mustQueen = !down && s.turns[side] >= 3;
    const spots = drops(s, side);
    for (const t of Object.keys(KIND)) if (s.hand[side][t] && (!mustQueen || t === 'Q')) for (const to of spots) out.push({ drop: t, to });
    if (down) for (const k of Object.keys(s.b)) if (top(s.b, k).s === side) for (const to of destinations(s.b, k)) out.push({ from: k, to });
    return out;
  }
  function play(s, m) {
    const side = s.side, hand = [{ ...s.hand[0] }, { ...s.hand[1] }], turns = [...s.turns]; let b = s.b;
    if (m.drop) { hand[side][m.drop]--; b = withPiece(b, m.to, { t: m.drop, s: side }); }
    else if (m.from) { const p = top(b, m.from); b = withPiece(without(b, m.from), m.to, p); }
    turns[side]++;
    return { ...s, b, hand, turns, side: 1 - side, last: m.to || null };
  }
  const queenKey = (b, side) => Object.keys(b).find(k => b[k].some(p => p.t === 'Q' && p.s === side));
  const around = (b, side) => { const k = queenKey(b, side); return k ? nb(k).filter(n => b[n]).length : 0; };
  const result = s => { const a = around(s.b, 0) === 6, c = around(s.b, 1) === 6; return a && c ? 'Draw.' : c ? 'You win!' : a ? 'The computer wins.' : s.turns[0] + s.turns[1] > 160 ? 'Draw.' : null; };
  function score(s, side) {
    const mine = around(s.b, side), theirs = around(s.b, 1 - side);
    if (theirs === 6) return 100000; if (mine === 6) return -100000;
    let v = theirs * theirs * 12 - mine * mine * 14;
    for (const k of Object.keys(s.b)) { const p = top(s.b, k); if (s.b[k].length === 1 && destinations(s.b, k).length) v += (p.s === side ? 1 : -1) * (p.t === 'A' ? 8 : p.t === 'Q' ? 10 : 3); }
    return v;
  }
  function botMove(s, level) {
    const list = moves(s); if (!list.length) return {};
    let scored = shuffle(list).map(m => ({ m, v: score(play(s, m), s.side) + Math.random() * [90, 12, 3][level - 1] })).sort((a, b) => b.v - a.v);
    if (level === 3) scored = scored.slice(0, 12).map(x => { const n = play(s, x.m); if (result(n)) return x; const replies = moves(n); let worst = Infinity; for (const r of replies) { worst = Math.min(worst, score(play(n, r), s.side)); if (worst < -50000) break; } return { m: x.m, v: replies.length ? worst + Math.random() * 3 : x.v }; }).sort((a, b) => b.v - a.v);
    return scored[0].m;
  }
  Games.bugs = {
    cat: 'Board', name: 'Bug Ring', icon: '⬢', colour: '#a9791c', blurb: 'Surround the rival queen bee.', moves, play, botMove, result,
    rules: 'You are red. Place a new bug beside your own colour only (the computer’s first may touch yours), or move one already placed. Your queen must be down by your fourth turn, and nothing moves before she is. All bugs must stay in one group. Queen steps one. Beetle steps one and may climb on top. Hopper jumps a straight line. Spider slides two spaces. Ant slides anywhere round the edge. Surround the blue queen on all six sides to win.',
    init(o, prev) { const hand = () => Object.fromEntries(Object.entries(KIND).map(([t, v]) => [t, v[2]])); return { b: {}, hand: [hand(), hand()], turns: [0, 0], side: 0, sel: null, level: prev?.level || 2, last: null }; },
    render(root, S) {
      const over = result(S), mine = S.side === 0 && !over, all = mine ? moves(S) : [];
      const to = S.sel ? all.filter(m => S.sel.drop ? m.drop === S.sel.drop : m.from === S.sel.from).map(m => m.to) : [];
      root.append(levelRow(S), msgEl(over || (!mine ? 'Computer is thinking…' : !S.turns[0] ? 'Pick a bug below, then a lit cell.' : !queenDown(S, 0) && S.turns[0] >= 3 ? 'You must place your queen now.' : 'Your move.')));
      const cells = [...new Set([...Object.keys(S.b), ...to])]; if (!cells.length) cells.push('0,0');
      const pos = cells.map(k => { const [q, r] = xy(k); return [q + r / 2, r * .87]; });
      const xs = pos.map(p => p[0]), ys = pos.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0 + 1, ht = Math.max(...ys) - y0 + 1.15, unit = Math.min(52, 340 / w);
      const hive = h('div', { className: 'hive' }); hive.style.width = w * unit + 'px'; hive.style.height = ht * unit + 'px';
      cells.forEach((k, i) => {
        const p = top(S.b, k), can = to.includes(k);
        const e = h('button', { type: 'button', ariaLabel: `cell ${k}`, className: `bug ${p ? 'p' + p.s : ''} ${can ? 'can' : ''} ${S.sel?.from === k ? 'sel' : ''} ${S.last === k ? 'last' : ''}`, on: () => {
          if (!mine) return;
          if (can) { const m = S.sel.drop ? { drop: S.sel.drop, to: k } : { from: S.sel.from, to: k }; Object.assign(S, play(S, m), { sel: null }); }
          else if (p && p.s === 0) S.sel = { from: k };
          App.draw();
        } }, p ? KIND[p.t][0] : '', S.b[k]?.length > 1 ? h('small', {}, String(S.b[k].length)) : null);
        e.style.left = (pos[i][0] - x0) * unit + 'px'; e.style.top = (pos[i][1] - y0) * unit + 'px'; e.style.width = unit * .96 + 'px'; e.style.height = unit * 1.11 + 'px'; e.style.fontSize = unit * .48 + 'px';
        hive.append(e);
      });
      root.append(hive);
      if (over) return root.append(h('div', { className: 'row' }, btn('Play again', () => App.restart())));
      root.append(h('div', { className: 'row' }, Object.entries(KIND).map(([t, v]) => btn(`${v[0]} ${v[1]} ${S.hand[0][t]}`, () => { S.sel = { drop: t }; App.draw(); }, S.sel?.drop === t ? '' : 'ghost', !mine || !all.some(m => m.drop === t))),
        mine && !all.length ? btn('Pass', () => { Object.assign(S, play(S, {})); App.draw(); }) : null));
    },
    tick(S) { if (S.side === 1 && !result(S)) App.later(() => Object.assign(S, play(S, botMove(S, S.level))), 600); }
  };
})();

/* ---------- Jade Counter (collect tokens, buy cards) ---------- */
(() => {
  const C = ['jade', 'ruby', 'pearl', 'onyx', 'amber'], ICON = ['🟢', '🔴', '⚪', '⚫', '🟠'], GOLD = '🟡';
  const sum = a => a.reduce((x, y) => x + y, 0);
  function makeTier(t) {
    return shuffle(Array.from({ length: [30, 24, 18][t] }, (_, i) => {
      const colour = i % 5, cost = [0,0,0,0,0];
      let total = [3, 6, 9][t] + rnd([2, 3, 4][t]);
      const kinds = shuffle([0,1,2,3,4].filter(c => c !== colour)).slice(0, [3, 3, 4][t]);
      while (total > 0) { const c = kinds[rnd(kinds.length)]; if (cost[c] < [3, 5, 7][t]) { cost[c]++; total--; } }
      const pts = t === 0 ? (sum(cost) >= 4 ? 1 : 0) : t === 1 ? 1 + (sum(cost) >= 7) + (sum(cost) >= 8) : 3 + (sum(cost) >= 11) + (sum(cost) >= 12);
      return { colour, cost, pts };
    }));
  }
  const bonus = (P, c) => P.cards.filter(x => x.colour === c).length;
  const points = P => sum(P.cards.map(x => x.pts));
  const short = (P, card) => sum(card.cost.map((n, c) => Math.max(0, n - bonus(P, c) - P.gems[c])));
  const affordable = (P, card) => short(P, card) <= P.gold;
  const held = P => sum(P.gems) + P.gold;
  const won = P => points(P) >= 15 || [0,1,2,3,4].some(c => sum(P.cards.filter(x => x.colour === c).map(x => x.pts)) >= 7);
  function after(S, msg) {
    const p = S.turn; S.msg = msg; S.pick = [];
    if (won(S.P[p])) { S.over = true; S.msg = p ? 'The computer wins.' : 'You win!'; return; }
    if (++S.turns > 300) { S.over = true; S.msg = 'Time called.'; return; }
    S.turn = 1 - p;
  }
  const name = p => p ? 'Computer' : 'You';
  function buy(S, t, i) {
    const p = S.turn, P = S.P[p], card = t < 0 ? P.held[i] : S.rows[t][i];
    card.cost.forEach((n, c) => { let due = Math.max(0, n - bonus(P, c)); const pay = Math.min(due, P.gems[c]); P.gems[c] -= pay; S.bank[c] += pay; due -= pay; P.gold -= due; S.gold += due; });
    if (t < 0) P.held.splice(i, 1); else S.rows[t][i] = S.decks[t].pop() || null;
    P.cards.push(card); after(S, `${name(p)} bought a ${C[card.colour]} card.`);
  }
  function reserve(S, t, i) {
    const p = S.turn, P = S.P[p]; P.held.push(S.rows[t][i]); S.rows[t][i] = S.decks[t].pop() || null;
    if (S.gold && held(P) < 10) { S.gold--; P.gold++; }
    after(S, `${name(p)} reserved a card.`);
  }
  function take(S, list) { const p = S.turn; for (const c of list) { S.bank[c]--; S.P[p].gems[c]++; } after(S, `${name(p)} took ${list.map(c => ICON[c]).join('')}.`); }
  const canTake = (S, list) => {
    const P = S.P[S.turn]; if (!list.length || held(P) + list.length > 10) return false;
    if (list.length === 2 && list[0] === list[1]) return S.bank[list[0]] >= 4;
    const avail = [0,1,2,3,4].filter(c => S.bank[c]).length;
    return new Set(list).size === list.length && list.every(c => S.bank[c]) && (list.length === 3 || list.length === Math.min(3, avail, 10 - held(P)));
  };
  function bot(S) {
    const P = S.P[1];
    const all = [...S.rows.flatMap((row, t) => row.map((card, i) => card && { card, t, i })), ...P.held.map((card, i) => ({ card, t: -1, i }))].filter(Boolean);
    const worth = x => x.card.pts * 3 + 2 - bonus(P, x.card.colour) * .4 - short(P, x.card) * 1.1;
    const can = all.filter(x => affordable(P, x.card)).sort((a, b) => worth(b) - worth(a));
    if (can.length) return buy(S, can[0].t, can[0].i);
    const goal = all.sort((a, b) => worth(b) - worth(a))[0];
    const need = c => goal ? Math.max(0, goal.card.cost[c] - bonus(P, c) - P.gems[c]) : 0;
    const two = [0,1,2,3,4].find(c => need(c) >= 2 && S.bank[c] >= 4 && held(P) <= 8);
    const three = [0,1,2,3,4].filter(c => S.bank[c]).sort((a, b) => need(b) - need(a) + Math.random() - .5).slice(0, Math.min(3, 10 - held(P)));
    if (two !== undefined && [0,1,2,3,4].filter(need).length === 1) return take(S, [two, two]);
    if (canTake(S, three)) return take(S, three);
    if (P.held.length < 3 && goal && goal.t >= 0) return reserve(S, goal.t, goal.i);
    after(S, 'Computer passed.');
  }
  Games.jade = {
    cat: 'Board', name: 'Jade Counter', icon: '◆', colour: '#1f7a55', blurb: 'Gather stones, buy cards, outpace your rival.', buy, take, reserve, bot, canTake, affordable,
    rules: 'On your turn: take three different stones, or two of one colour if four remain; or buy a card; or reserve a card and get a gold, which stands for any colour. Each card you own discounts its colour by one. Hold at most 10 stones and 3 reserved cards. Win with 15 points, or 7 points in a single colour.',
    init() { const decks = [0,1,2].map(makeTier); return { decks, rows: decks.map(d => d.splice(0, 4)), bank: [4,4,4,4,4], gold: 5, P: [0,1].map(() => ({ gems: [0,0,0,0,0], gold: 0, cards: [], held: [] })), turn: 0, pick: [], sel: null, turns: 0, over: false, msg: 'Take stones, buy or reserve.' }; },
    render(root, S) {
      const mine = S.turn === 0 && !S.over, me = S.P[0];
      const card = (x, on, sel) => x ? h('button', { type: 'button', className: `jcard c${x.colour} ${sel ? 'sel' : ''} ${mine && affordable(me, x) ? 'can' : ''}`, on }, h('b', {}, `${x.pts || ''} ${ICON[x.colour]}`), h('small', {}, x.cost.map((n, c) => n ? h('span', {}, `${ICON[c]}${n}`) : null))) : h('div', { className: 'jcard gone' });
      const sel = (t, i) => S.sel && S.sel[0] === t && S.sel[1] === i;
      const choose = (t, i) => () => { if (mine) { S.sel = [t, i]; S.pick = []; App.draw(); } };
      const who_ = p => { const P = S.P[p]; return h('div', { className: 'mute' }, `${p ? 'Computer' : 'You'}: ${points(P)} pts · stones ${P.gems.map((n, c) => `${ICON[c]}${n}`).join(' ')} ${GOLD}${P.gold} · cards ${[0,1,2,3,4].map(c => `${ICON[c]}${bonus(P, c)}`).join(' ')}${p ? ` · ${P.held.length} reserved` : ''}`); };
      root.append(h('div', {}, msgEl(S.msg), who_(1), [2,1,0].map(t => h('div', { className: 'jrow' }, S.rows[t].map((x, i) => card(x, choose(t, i), sel(t, i))))),
        h('div', { className: 'row' }, S.bank.map((n, c) => btn(`${ICON[c]} ${n}`, () => { if (mine && S.pick.length < 3 && n > S.pick.filter(x => x === c).length) { S.pick.push(c); S.sel = null; App.draw(); } }, 'ghost'))),
        who_(0), me.held.length ? h('div', { className: 'jrow' }, me.held.map((x, i) => card(x, choose(-1, i), sel(-1, i)))) : null));
      if (S.over) return root.append(h('div', { className: 'row' }, btn('Play again', () => App.restart())));
      const x = S.sel ? (S.sel[0] < 0 ? me.held[S.sel[1]] : S.rows[S.sel[0]][S.sel[1]]) : null;
      root.append(h('div', { className: 'row' }, S.pick.length ? [btn(`Take ${S.pick.map(c => ICON[c]).join('')}`, () => { take(S, S.pick); App.draw(); }, '', !mine || !canTake(S, S.pick)), btn('Clear', () => { S.pick = []; App.draw(); }, 'ghost')] : null,
        x ? [btn('Buy', () => { const [t, i] = S.sel; S.sel = null; buy(S, t, i); App.draw(); }, '', !mine || !affordable(me, x)), S.sel[0] >= 0 ? btn('Reserve', () => { const [t, i] = S.sel; S.sel = null; reserve(S, t, i); App.draw(); }, 'ghost', !mine || me.held.length >= 3) : null] : null,
        mine && !S.pick.length && !x ? btn('Pass', () => { after(S, 'You passed.'); App.draw(); }, 'ghost') : null));
    },
    tick(S) { if (S.turn === 1 && !S.over) App.later(() => bot(S), 900); }
  };
})();

/* ---------- Scrap Quilt (patches against the clock) ---------- */
(() => {
  const N = 7, END = 40, PAY = [8, 16, 24, 32, 40];
  const SHAPES = [['##'], ['###'], ['##', '#.'], ['##', '##'], ['###', '.#.'], ['###', '#..'], ['##.', '.##'], ['####'], ['#.#', '###'], ['.#.', '###', '.#.'], ['###', '###'], ['##', '#.', '#.'], ['#..', '##.', '.##'], ['###', '.#.', '.#.']];
  const cells = rows => rows.flatMap((row, r) => [...row].map((ch, c) => ch === '#' ? [r, c] : null)).filter(Boolean);
  const norm = list => { const y = Math.min(...list.map(c => c[0])), x = Math.min(...list.map(c => c[1])); return list.map(c => [c[0] - y, c[1] - x]); };
  const makePatches = () => shuffle(Array.from({ length: 28 }, (_, i) => {
    const shape = cells(SHAPES[i % SHAPES.length]), size = shape.length, cost = Math.max(0, size + rnd(5) - 2), time = 1 + rnd(5);
    const income = Math.max(0, Math.min(3, Math.floor((cost + time - size) / 2) + rnd(2) - (size > 4 ? 0 : 1)));
    return { shape, cost, time, income };
  }));
  const at = (g, shape, i) => { const r = i / N | 0, c = i % N, out = []; for (const [a, b] of shape) { const y = r + a, x = c + b; if (y >= N || x >= N || g[y*N+x]) return null; out.push(y*N+x); } return out; };
  const spots = (g, shape) => { const out = []; let s = shape; for (let k = 0; k < 4; k++) { for (let i = 0; i < N*N; i++) { const hit = at(g, s, i); if (hit) out.push({ shape: s, i, hit }); } s = norm(s.map(([a, b]) => [b, -a])); } return out; };
  const full5 = g => [0,1,2].some(r => [0,1,2].some(c => [...Array(25).keys()].every(k => g[(r + (k / 5 | 0)) * N + c + k % 5])));
  const score = (S, p) => S.money[p] - 2 * S.g[p].filter(x => !x).length + (S.bonus === p ? 7 : 0);
  const next = S => S.patches.slice(0, 3);
  const whose = S => S.pos[0] < S.pos[1] ? 0 : S.pos[1] < S.pos[0] ? 1 : 1 - S.moved;
  function advance(S, p, to) {
    for (const mark of PAY) if (S.pos[p] < mark && to >= mark) S.money[p] += S.income[p];
    S.pos[p] = to; S.moved = p;
    if (S.pos[0] >= END && S.pos[1] >= END) { S.over = true; const a = score(S, 0), b = score(S, 1); S.msg = `${a > b ? 'You win!' : a < b ? 'The computer wins.' : 'Draw.'} ${a} to ${b}.`; }
    S.turn = whose(S);
  }
  function skip(S) { const p = S.turn, to = Math.min(END, S.pos[1-p] + 1); S.money[p] += to - S.pos[p]; S.msg = `${p ? 'Computer' : 'You'} rested for ${to - S.pos[p]} buttons.`; advance(S, p, to); }
  function buy(S, k, place) {
    const p = S.turn, patch = S.patches[k];
    S.money[p] -= patch.cost; S.income[p] += patch.income; place.hit.forEach(i => S.g[p][i] = k % 4 + 1 + (S.patches.length % 2));
    S.patches = [...S.patches.slice(k + 1), ...S.patches.slice(0, k)];
    if (S.bonus === null && full5(S.g[p])) S.bonus = p;
    S.sel = null; S.msg = `${p ? 'Computer' : 'You'} sewed a patch.`; advance(S, p, Math.min(END, S.pos[p] + patch.time));
  }
  function bot(S) {
    const g = S.g[1]; let best = null;
    next(S).forEach((patch, k) => {
      if (patch.cost > S.money[1]) return;
      const pays = PAY.filter(m => m > S.pos[1]).length;
      const value = (patch.shape.length * 2 - patch.cost + patch.income * pays) / (patch.time + 1);
      if (value <= .3) return;
      for (const place of spots(g, patch.shape)) {
        const touch = place.hit.reduce((a, i) => a + [i - N, i + N, i % N ? i - 1 : -1, i % N < N-1 ? i + 1 : -1].filter(j => j < 0 || j >= N*N || g[j]).length, 0);
        const v = value * 100 + touch * 3 + Math.random();
        if (!best || v > best.v) best = { v, k, place };
      }
    });
    best ? buy(S, best.k, best.place) : skip(S);
  }
  const shapeEl = shape => { const w = Math.max(...shape.map(c => c[1])) + 1, ht = Math.max(...shape.map(c => c[0])) + 1; const e = h('span', { className: 'mini-shape' }, Array.from({ length: w * ht }, (_, i) => h('i', { className: shape.some(([a, b]) => a * w + b === i) ? 'on' : '' }))); e.style.gridTemplateColumns = `repeat(${w},9px)`; return e; };
  Games.quilt = {
    cat: 'Board', name: 'Scrap Quilt', icon: '▚', colour: '#8a4f7d', blurb: 'Buy patches with buttons and time.', buy, skip, bot, spots, score,
    rules: 'Whoever is further back on the clock goes. Buy one of the next three patches (buttons now, plus time) and sew it in, or rest to jump just ahead of your rival and earn a button per step. Patches with income pay out each time you pass 8, 16, 24, 32 and 40. First to fill a 5×5 block earns 7. At the end, buttons count and each empty square costs 2.',
    init() { return { patches: makePatches(), g: [Array(49).fill(0), Array(49).fill(0)], money: [6, 6], income: [0, 0], pos: [0, 0], moved: 1, turn: 0, bonus: null, sel: null, shape: null, over: false, msg: 'Pick a patch or rest.' }; },
    render(root, S) {
      const mine = S.turn === 0 && !S.over, patch = S.sel !== null ? S.patches[S.sel] : null;
      root.append(msgEl(S.msg), h('div', { className: 'mute' }, `You: ${S.money[0]} buttons · income ${S.income[0]} · time ${S.pos[0]}/${END}`), h('div', { className: 'mute' }, `Computer: ${S.money[1]} buttons · income ${S.income[1]} · time ${S.pos[1]}/${END}`),
        h('div', { className: 'patches' }, next(S).map((x, k) => h('button', { type: 'button', className: `patch ${S.sel === k ? 'sel' : ''}`, ariaLabel: `patch ${k + 1}`, on: () => { if (mine && x.cost <= S.money[0]) { S.sel = k; S.shape = x.shape; App.draw(); } } }, shapeEl(x.shape), h('small', {}, `🔘${x.cost} ⏳${x.time}${x.income ? ' +' + x.income : ''}`)))));
      root.append(h('div', { className: 'quilt' }, S.g[0].map((v, i) => h('button', { type: 'button', ariaLabel: `stitch ${i}`, className: `q${v}`, on: () => { if (!mine || !patch) return; const hit = at(S.g[0], S.shape, i); if (hit) { buy(S, S.sel, { hit }); App.draw(); } } }))));
      if (patch) root.append(h('div', { className: 'row' }, shapeEl(S.shape), btn('Turn ⟳', () => { S.shape = norm(S.shape.map(([a, b]) => [b, -a])); App.draw(); }, 'ghost'), btn('Flip ⇋', () => { S.shape = norm(S.shape.map(([a, b]) => [a, -b])); App.draw(); }, 'ghost')), h('div', { className: 'mute' }, 'Tap the quilt where its top-left corner goes.'));
      if (S.over) return root.append(h('div', { className: 'row' }, btn('Play again', () => App.restart())));
      root.append(h('div', { className: 'row' }, btn('Rest', () => { S.sel = null; skip(S); App.draw(); }, 'ghost', !mine)));
      const g2 = h('div', { className: 'quilt small' }, S.g[1].map(v => h('span', { className: `q${v}` }))); root.append(h('div', { className: 'mute' }, 'Computer’s quilt'), g2);
    },
    tick(S) { if (S.turn === 1 && !S.over) App.later(() => bot(S), 900); }
  };
})();
