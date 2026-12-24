/* ---------- Go (9×9) ---------- */
(() => {
  const N = 9, KOMI = 6.5;
  const NB = [...Array(N*N).keys()].map(i => [i % N ? i-1 : -1, i % N < N-1 ? i+1 : -1, i-N, i+N].filter(j => j >= 0 && j < N*N));
  const DG = [...Array(N*N).keys()].map(i => { const r = i/N|0, c = i%N; return [[-1,-1],[-1,1],[1,-1],[1,1]].map(([a,b]) => [r+a, c+b]).filter(([a,b]) => a>=0 && a<N && b>=0 && b<N).map(([a,b]) => a*N+b); });
  function group(b, i) {
    const col = b[i], seen = [i], libs = new Set();
    for (let k = 0; k < seen.length; k++) for (const j of NB[seen[k]]) { if (!b[j]) libs.add(j); else if (b[j] === col && !seen.includes(j)) seen.push(j); }
    return { stones: seen, libs: libs.size };
  }
  // board is an array of 0 empty, 1 black, 2 white. Returns null if illegal.
  function place(b, i, p, ko) {
    if (b[i] || i === ko) return null;
    const n = b.slice(); n[i] = p; let taken = [];
    for (const j of NB[i]) if (n[j] === 3 - p) { const g = group(n, j); if (!g.libs) { g.stones.forEach(s => n[s] = 0); taken.push(...g.stones); } }
    const me = group(n, i);
    if (!me.libs) return null;
    return { b: n, ko: taken.length === 1 && me.stones.length === 1 && me.libs === 1 ? taken[0] : -1 };
  }
  const isEye = (b, i, p) => NB[i].every(j => b[j] === p) && DG[i].filter(j => b[j] !== p && b[j] !== 0).length < (DG[i].length === 4 ? 2 : 1);
  function area(b) {
    const s = [0, 0, 0], seen = new Set();
    for (let i = 0; i < N*N; i++) {
      if (b[i]) { s[b[i]]++; continue; }
      if (seen.has(i)) continue;
      const reg = [i], edge = new Set(); seen.add(i);
      for (let k = 0; k < reg.length; k++) for (const j of NB[reg[k]]) { if (b[j]) edge.add(b[j]); else if (!seen.has(j)) { seen.add(j); reg.push(j); } }
      if (edge.size === 1) s[[...edge][0]] += reg.length;
    }
    return { black: s[1], white: s[2] + KOMI };
  }
  function playout(b, p, ko) {
    let passes = 0; const first = new Map();
    for (let n = 0; n < 130 && passes < 2; n++) {
      const empty = []; for (let i = 0; i < N*N; i++) if (!b[i]) empty.push(i);
      let done = false;
      while (empty.length) {
        const k = rnd(empty.length), i = empty[k]; empty[k] = empty[empty.length-1]; empty.pop();
        if (isEye(b, i, p)) continue;
        const r = place(b, i, p, ko);
        if (r) { b = r.b; ko = r.ko; done = true; if (!first.has(i)) first.set(i, p); break; }
      }
      passes = done ? 0 : passes + 1; if (!done) ko = -1; p = 3 - p;
    }
    const a = area(b);
    return { win: a.black > a.white ? 1 : 2, first };
  }
  // Monte Carlo with "all moves as first" statistics
  function bot(b, p, ko, ms) {
    const cand = [];
    for (let i = 0; i < N*N; i++) if (!b[i] && !isEye(b, i, p) && place(b, i, p, ko)) cand.push({ i, n: 0, w: 0, an: 0, aw: 0 });
    if (!cand.length) return -1;
    const at = new Map(cand.map(c => [c.i, c])), end = Date.now() + ms;
    const q = c => { const beta = 300 / (300 + 3 * c.n); return (1 - beta) * (c.w / (c.n || 1)) + beta * (c.an ? c.aw / c.an : .5); };
    let total = 0;
    while (Date.now() < end || total < cand.length) {
      let best = cand[0], top = -1;
      for (const c of cand) { const v = c.n || c.an ? q(c) + .25 * Math.sqrt(Math.log(total + 1) / (c.n + 1)) : 1 + Math.random(); if (v > top) { top = v; best = c; } }
      const r = place(b, best.i, p, ko), out = playout(r.b, 3 - p, r.ko), won = out.win === p ? 1 : 0;
      best.n++; best.w += won; total++;
      for (const [i, who] of out.first) if (who === p) { const c = at.get(i); if (c) { c.an++; c.aw += won; } }
    }
    const score = c => { const r = c.i / N | 0, f = c.i % N, edge = Math.min(r, f, N-1-r, N-1-f); return q(c) - (edge === 0 ? .03 : 0); };
    return cand.sort((x, y) => score(y) - score(x))[0].i;
  }
  function move(S, i) {
    const p = S.turn;
    if (i < 0) { S.passes++; S.ko = -1; S.msg = p === 2 ? 'Computer passed. Pass too to count the score.' : 'You passed.'; }
    else { const r = place(S.b, i, p, S.ko); if (!r) return; S.b = r.b; S.ko = r.ko; S.passes = 0; S.last = i; S.msg = ''; }
    S.turn = 3 - p;
    if (S.passes >= 2) { const a = area(S.b); S.over = true; S.msg = `Black ${a.black}, White ${a.white}. ${a.black > a.white ? 'You win!' : 'The computer wins.'}`; }
  }
  Games.go = {
    cat: 'Board', name: 'Go', icon: '○', colour: '#3c3c3c', blurb: 'Surround territory on 9×9.', place, area, bot,
    rules: 'You are black. Surround empty points and capture stones by taking their last liberty. Suicide and immediate ko recapture are not allowed. Two passes end the game. Area scoring with 6.5 points for white; all stones left on the board count as alive, so capture dead ones before passing.',
    init(o, prev) { return { b: Array(N*N).fill(0), turn: 1, ko: -1, passes: 0, last: -1, over: false, msg: '', level: prev?.level || 2 }; },
    render(root, S) {
      root.append(levelRow(S), msgEl(S.msg || (S.turn === 1 ? 'Your move.' : 'Computer is thinking…')));
      root.append(h('div', { className: 'gomoku go' }, S.b.map((x, i) => h('button', { type: 'button', ariaLabel: `row ${(i/N|0)+1} column ${i%N+1}`, className: 'pt' + (S.last === i ? ' last' : ''),
        on: () => { if (!S.over && S.turn === 1) { move(S, i); App.draw(); } } }, x ? h('span', { className: 'disc ' + (x === 2 ? 'w' : '') }) : ''))));
      root.append(h('div', { className: 'row' }, S.over ? btn('Play again', () => App.restart()) : btn('Pass', () => { if (S.turn === 1) { move(S, -1); App.draw(); } }, 'ghost', S.turn !== 1)));
    },
    tick(S) {
      if (S.turn === 2 && !S.over) App.later(() => {
        const a = area(S.b);
        move(S, S.passes && a.white > a.black ? -1 : bot(S.b, 2, S.ko, [120, 600, 1600][S.level - 1]));
      }, 150);
    }
  };
})();

/* ---------- Chinese Chess (xiangqi) ---------- */
(() => { // 9 wide, 10 tall, index 0 top-left. Upper case = red (you), at the bottom.
  const START = 'rheakaehr' + '.........' + '.c.....c.' + 'p.p.p.p.p' + '.........' + '.........' + 'P.P.P.P.P' + '.C.....C.' + '.........' + 'RHEAKAEHR';
  const isRed = x => x !== '.' && x === x.toUpperCase();
  const inB = (r, f) => r >= 0 && r < 10 && f >= 0 && f < 9;
  const palace = (r, f, red) => f >= 3 && f <= 5 && (red ? r >= 7 && r <= 9 : r >= 0 && r <= 2);
  const O = [[1,0],[-1,0],[0,1],[0,-1]], Dg = [[1,1],[1,-1],[-1,1],[-1,-1]];
  function pseudo(b, red) {
    const out = [];
    for (let i = 0; i < 90; i++) {
      const x = b[i];
      if (x === '.' || isRed(x) !== red) continue;
      const r = i / 9 | 0, f = i % 9, t = x.toUpperCase();
      const add = (rr, ff) => { const y = b[rr*9+ff]; if (y === '.' || isRed(y) !== red) out.push([i, rr*9+ff]); };
      if (t === 'K') { for (const [a, c] of O) if (palace(r+a, f+c, red)) add(r+a, f+c); }
      else if (t === 'A') { for (const [a, c] of Dg) if (palace(r+a, f+c, red)) add(r+a, f+c); }
      else if (t === 'E') { for (const [a, c] of Dg) { const rr = r+2*a, ff = f+2*c; if (inB(rr, ff) && (red ? rr >= 5 : rr <= 4) && b[(r+a)*9+f+c] === '.') add(rr, ff); } }
      else if (t === 'H') { for (const [a, c] of O) { if (!inB(r+a, f+c) || b[(r+a)*9+f+c] !== '.') continue; for (const s of [-1, 1]) { const rr = r + 2*a + (a ? 0 : s), ff = f + 2*c + (c ? 0 : s); if (inB(rr, ff)) add(rr, ff); } } }
      else if (t === 'P') { const d = red ? -1 : 1; if (inB(r+d, f)) add(r+d, f); if (red ? r <= 4 : r >= 5) for (const c of [-1, 1]) if (inB(r, f+c)) add(r, f+c); }
      else for (const [a, c] of O) { // rook and cannon
        let rr = r+a, ff = f+c, screened = false;
        while (inB(rr, ff)) {
          const y = b[rr*9+ff];
          if (!screened) { if (y === '.') out.push([i, rr*9+ff]); else if (t === 'R') { add(rr, ff); break; } else screened = true; }
          else if (y !== '.') { add(rr, ff); break; }
          rr += a; ff += c;
        }
      }
    }
    return out;
  }
  const play = (b, [a, z]) => { const n = b.split(''); n[z] = n[a]; n[a] = '.'; return n.join(''); };
  function inCheck(b, red) {
    const k = b.indexOf(red ? 'K' : 'k'), e = b.indexOf(red ? 'k' : 'K');
    if (k % 9 === e % 9) { let clear = true; for (let j = Math.min(k, e) + 9; j < Math.max(k, e); j += 9) if (b[j] !== '.') { clear = false; break; } if (clear) return true; }
    return pseudo(b, !red).some(m => m[1] === k);
  }
  const legal = (b, red) => pseudo(b, red).filter(m => !inCheck(play(b, m), red));
  const VAL = { K: 6000, R: 900, C: 450, H: 400, A: 200, E: 200, P: 100 };
  const game = {
    moves: s => legal(s.b, s.side === 'r').sort((x, y) => (VAL[s.b[y[1]].toUpperCase()] || 0) - (VAL[s.b[x[1]].toUpperCase()] || 0)),
    play: (s, m) => ({ b: play(s.b, m), side: s.side === 'r' ? 'k' : 'r', quiet: s.b[m[1]] === '.' ? s.quiet + 1 : 0 }),
    over: s => !legal(s.b, s.side === 'r').length ? -100000 : s.quiet >= 120 ? 0 : null,
    score: s => {
      let v = 0;
      for (let i = 0; i < 90; i++) {
        const x = s.b[i]; if (x === '.') continue;
        const red = isRed(x), t = x.toUpperCase(), r = red ? 9 - (i / 9 | 0) : i / 9 | 0, mid = 4 - Math.abs(i % 9 - 4);
        let w = VAL[t];
        if (t === 'P' && r >= 5) w += 100 + mid * 10 + (r - 5) * 10;
        if (t === 'H') w += mid * 8 + Math.min(r, 6) * 4;
        if (t === 'C') w += mid * 4;
        if (t === 'R') w += Math.min(r, 7) * 4;
        v += (red === (s.side === 'r')) ? w : -w;
      }
      return v;
    }
  };
  const HAN = { K: '帥', A: '仕', E: '相', H: '傌', R: '俥', C: '炮', P: '兵', k: '將', a: '士', e: '象', h: '馬', r: '車', c: '砲', p: '卒' };
  const NAME = { K: 'general', A: 'advisor', E: 'elephant', H: 'horse', R: 'chariot', C: 'cannon', P: 'soldier' };
  Games.xiangqi = {
    cat: 'Board', name: 'Chinese Chess', icon: '帥', colour: '#9b2c20', blurb: 'Xiangqi. Three strengths.', game, start: START,
    rules: 'You are red and move first. The general stays in the palace and may not face the other general on an open file. Horses are blocked by an adjacent piece; elephants cannot cross the river; cannons capture by jumping exactly one piece; soldiers move sideways after crossing. You win if the other side has no legal move. 60 moves each without a capture is a draw.',
    init(o, prev) { return { b: START, side: 'r', quiet: 0, sel: -1, last: [], seen: [], latin: prev?.latin || false, level: prev?.level || 2 }; },
    render(root, S) {
      const repeat = S.seen.filter(x => x === S.b + S.side).length >= 3;
      const over = repeat ? 0 : game.over(S), your = S.side === 'r' && over === null;
      const opts = your && S.sel >= 0 ? legal(S.b, true).filter(m => m[0] === S.sel) : [];
      root.append(levelRow(S), msgEl(over !== null ? (over === 0 ? 'Draw.' : S.side === 'r' ? 'The computer wins.' : 'You win!') : your ? (inCheck(S.b, true) ? 'Check! Your move.' : 'Your move.') : 'Computer is thinking…'));
      root.append(h('div', { className: 'xq' }, [...S.b].map((x, i) => h('button', { type: 'button', ariaLabel: `point ${i} ${x === '.' ? '' : (isRed(x) ? 'red ' : 'black ') + NAME[x.toUpperCase()]}`,
        className: `xp ${i === 36 || (i >= 36 && i < 54) ? 'river' : ''} ${opts.some(m => m[1] === i) ? 'can' : ''} ${S.sel === i ? 'sel' : ''} ${S.last.includes(i) ? 'last' : ''}`,
        on: () => {
          if (!your) return;
          const m = opts.find(m => m[1] === i);
          if (m) { Object.assign(S, game.play(S, m)); S.last = m; S.sel = -1; S.seen.push(S.b + S.side); }
          else S.sel = isRed(x) ? i : -1;
          App.draw();
        } }, x === '.' ? '' : h('span', { className: 'man ' + (isRed(x) ? 'red' : '') }, S.latin ? (x.toUpperCase() === 'E' ? 'E' : x.toUpperCase() === 'K' ? 'G' : x.toUpperCase()) : HAN[x])))));
      root.append(h('div', { className: 'row' }, btn(S.latin ? 'Show Chinese characters' : 'Show letters', () => { S.latin = !S.latin; App.draw(); }, 'ghost')));
    },
    tick(S) {
      if (S.side !== 'k' || game.over(S) !== null || S.seen.filter(x => x === S.b + S.side).length >= 3) return;
      App.later(() => { const m = bestMove(game, S, [1, 2, 3][S.level - 1], S.level === 1 ? 120 : 5); Object.assign(S, game.play(S, m)); S.last = m; S.seen.push(S.b + S.side); }, 350);
    }
  };
})();

/* ---------- Hex ---------- */
(() => {
  const N = 9;
  const NB = [...Array(N*N).keys()].map(i => { const r = i/N|0, c = i%N; return [[0,-1],[0,1],[-1,0],[1,0],[-1,1],[1,-1]].map(([a,b]) => [r+a, c+b]).filter(([a,b]) => a>=0 && a<N && b>=0 && b<N).map(([a,b]) => a*N+b); });
  // fewest empty cells p still needs: 'r' joins top to bottom, 'b' left to right
  function dist(b, p) {
    const d = Array(N*N).fill(99), q = [];
    const cost = i => b[i] === p ? 0 : b[i] === '.' ? 1 : 99;
    for (let k = 0; k < N; k++) { const i = p === 'r' ? k : k*N; if (cost(i) < 99) { d[i] = cost(i); q.push(i); } }
    while (q.length) {
      q.sort((x, y) => d[x] - d[y]); const i = q.shift();
      for (const j of NB[i]) if (cost(j) < 99 && d[i] + cost(j) < d[j]) { d[j] = d[i] + cost(j); q.push(j); }
    }
    return Math.min(...[...Array(N).keys()].map(k => d[p === 'r' ? (N-1)*N + k : k*N + N-1]));
  }
  const set = (b, i, p) => b.slice(0, i) + p + b.slice(i + 1);
  function bot(b, level) {
    let best = -1, top = -1e9;
    for (let i = 0; i < N*N; i++) if (b[i] === '.') {
      const n = set(b, i, 'b'), r = i/N|0, c = i%N;
      let bridges = 0; // two-bridge links to friendly stones make the path hard to cut
      for (const [a, d] of [[-1,-1],[1,1],[-2,1],[2,-1],[-1,2],[1,-2]]) if (r+a>=0 && r+a<N && c+d>=0 && c+d<N && b[(r+a)*N+c+d] === 'b') bridges++;
      const v = dist(n, 'r') * [6, 9, 10][level-1] - dist(n, 'b') * 10 + bridges * (level - 1) * 1.5 - (Math.abs(r-4) + Math.abs(c-4)) * .3 + Math.random() * [14, 3, .5][level-1];
      if (v > top) { top = v; best = i; }
    }
    return best;
  }
  function put(S, i, p) {
    S.b = set(S.b, i, p); S.last = i; S.side = p === 'r' ? 'b' : 'r';
    if (dist(S.b, p) === 0) S.over = p === 'r' ? 'You win!' : 'The computer wins.';
  }
  Games.hex = {
    cat: 'Board', name: 'Hex', icon: '⬡', colour: '#4b4f9b', blurb: 'Connect your two sides.', dist, bot,
    rules: 'You are red: build an unbroken chain from the top edge to the bottom edge. The computer is blue and joins left to right. Tap any empty cell. There are no draws.',
    init(o, prev) { return { b: '.'.repeat(N*N), side: 'r', last: -1, over: '', level: prev?.level || 2 }; },
    render(root, S) {
      root.append(levelRow(S), msgEl(S.over || (S.side === 'r' ? 'Your turn: join top to bottom.' : 'Computer is thinking…')));
      root.append(h('div', { className: 'hex' }, [...Array(N).keys()].map(r => {
        const row = h('div', { className: 'hexrow' }, [...Array(N).keys()].map(c => { const i = r*N+c, x = S.b[i];
          return h('button', { type: 'button', className: `cellx ${x === 'r' ? 'r' : x === 'b' ? 'u' : ''} ${S.last === i ? 'last' : ''}`, ariaLabel: `row ${r+1} column ${c+1}`,
            on: () => { if (!S.over && S.side === 'r' && x === '.') { put(S, i, 'r'); App.draw(); } } }); }));
        row.style.marginLeft = `calc(var(--w) * ${r / 2})`; return row;
      })));
    },
    tick(S) { if (S.side === 'b' && !S.over) App.later(() => put(S, bot(S.b, S.level), 'b'), 400); }
  };
})();
