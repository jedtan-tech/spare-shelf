// Two-player board games against the computer. Each is wrapped so helper names stay private.
const levelRow = S => h('div', { className: 'row' }, ['Easy', 'Medium', 'Hard'].map((n, i) =>
  btn(n, () => { S.level = i + 1; App.draw(); }, S.level === i + 1 ? '' : 'ghost')));
const msgEl = (...k) => h('div', { className: 'msg' }, ...k);
// generic alpha-beta: game = {moves(s), play(s,m), score(s) from side to move, over(s) -> null or score}
function negamax(game, s, depth, a, b) {
  const end = game.over(s);
  if (end !== null) return end * (depth + 1);
  if (!depth) return game.score(s);
  for (const m of game.moves(s)) {
    const n = game.play(s, m);
    const v = n.side === s.side ? negamax(game, n, depth - 1, a, b) : -negamax(game, n, depth - 1, -b, -a);
    if (v >= b) return b;
    if (v > a) a = v;
  }
  return a;
}
function bestMove(game, s, depth, noise = 1) {
  let best = null, top = -Infinity;
  for (const m of shuffle(game.moves(s))) {
    const n = game.play(s, m);
    const v = (n.side === s.side ? negamax(game, n, depth - 1, -Infinity, Infinity) : -negamax(game, n, depth - 1, -Infinity, Infinity)) + Math.random() * noise;
    if (v > top) { top = v; best = m; }
  }
  return best;
}

/* ---------- Checkers (English draughts) ---------- */
(() => {
  const start = () => Array.from({ length: 64 }, (_, i) => ((i >> 3) + i) % 2 === 0 ? '.' : i < 24 ? 'w' : i >= 40 ? 'b' : '.').join('');
  const dirs = p => p === 'b' ? [[-1,-1],[-1,1]] : p === 'w' ? [[1,-1],[1,1]] : [[-1,-1],[-1,1],[1,-1],[1,1]];
  const mine = (p, side) => p !== '.' && p.toLowerCase() === side;
  const inside = (r, f) => r >= 0 && r < 8 && f >= 0 && f < 8;
  const crown = (p, to) => (p === 'b' && to < 8) ? 'B' : (p === 'w' && to >= 56) ? 'W' : p;
  function jumps(b, i, p, path, taken, out) {
    let more = false;
    for (const [a, c] of dirs(p)) {
      const r = (i >> 3) + a, f = (i & 7) + c, r2 = r + a, f2 = f + c;
      if (!inside(r2, f2)) continue;
      const mid = r * 8 + f, to = r2 * 8 + f2;
      if (b[mid] === '.' || mine(b[mid], p.toLowerCase()) || taken.includes(mid) || (b[to] !== '.' && to !== path[0])) continue;
      more = true;
      const np = crown(p, to);
      if (np !== p) out.push({ path: [...path, to], taken: [...taken, mid] }); // crowning ends the turn
      else jumps(b, to, p, [...path, to], [...taken, mid], out);
    }
    if (!more && taken.length) out.push({ path, taken });
  }
  function moves(s) {
    const caps = [], steps = [];
    for (let i = 0; i < 64; i++) {
      const p = s.b[i];
      if (!mine(p, s.side)) continue;
      jumps(s.b, i, p, [i], [], caps);
      for (const [a, c] of dirs(p)) {
        const r = (i >> 3) + a, f = (i & 7) + c;
        if (inside(r, f) && s.b[r * 8 + f] === '.') steps.push({ path: [i, r * 8 + f], taken: [] });
      }
    }
    return caps.length ? caps : steps;
  }
  function play(s, m) {
    const b = s.b.split(''), from = m.path[0], to = m.path[m.path.length - 1], p = b[from];
    b[from] = '.'; m.taken.forEach(i => b[i] = '.'); b[to] = crown(p, to);
    return { b: b.join(''), side: s.side === 'b' ? 'w' : 'b', quiet: m.taken.length || p === p.toLowerCase() ? 0 : s.quiet + 1 };
  }
  function score(s) {
    let v = 0;
    for (let i = 0; i < 64; i++) {
      const p = s.b[i]; if (p === '.') continue;
      const r = i >> 3, f = i & 7;
      let x = p === 'B' || p === 'W' ? 175 : 100 + (p === 'b' ? 7 - r : r) * 4 + ((p === 'b' ? r === 7 : r === 0) ? 8 : 0);
      x += f > 1 && f < 6 ? 3 : 0;
      v += p.toLowerCase() === s.side ? x : -x;
    }
    return v;
  }
  const game = { moves, play, score, over: s => !moves(s).length ? -10000 : s.quiet >= 80 ? 0 : null };
  Games.checkers = {
    cat: 'Board', name: 'Checkers', icon: '⛂', colour: '#a33b2b', blurb: 'Jump and crown. Three strengths.', game,
    rules: 'You are red and move up. Pieces move diagonally forward; kings both ways. If you can jump, you must, and keep jumping while you can. A piece that reaches the far side becomes a king and ends the turn. You win when your opponent cannot move. 40 king moves each with no capture is a draw.',
    init(o, prev) { return { b: start(), side: 'b', quiet: 0, level: prev?.level || 2, path: [], last: [] }; },
    render(root, S) {
      const all = moves(S), over = game.over(S), your = S.side === 'b' && over === null;
      const fit = your ? all.filter(m => S.path.every((x, i) => m.path[i] === x)) : [];
      const next = S.path.length ? fit.map(m => m.path[S.path.length]) : [];
      root.append(levelRow(S), msgEl(over !== null ? (over === 0 ? 'Draw.' : S.side === 'b' ? 'The computer wins.' : 'You win!') :
        your ? (all[0].taken.length ? 'You must jump.' : 'Your move.') : 'Computer is thinking…'));
      root.append(h('div', { className: 'grid8' }, [...S.b].map((p, i) => {
        const shownFrom = S.path.length ? S.path[S.path.length - 1] : -1;
        return h('button', { type: 'button', ariaLabel: `square ${i}`,
          className: `sq ${((i >> 3) + i) % 2 ? 'd' : ''} ${next.includes(i) ? 'can' : ''} ${shownFrom === i ? 'sel' : ''} ${S.last.includes(i) ? 'last' : ''}`,
          on: () => {
            if (!your) return;
            if (next.includes(i)) {
              S.path.push(i);
              const done = all.find(m => m.path.length === S.path.length && m.path.every((x, k) => x === S.path[k]));
              if (done) { Object.assign(S, play(S, done)); S.last = done.path; S.path = []; }
            } else S.path = all.some(m => m.path[0] === i) ? [i] : [];
            App.draw();
          } }, p === '.' ? '' : h('span', { className: 'disc ' + (p.toLowerCase() === 'b' ? 'red' : 'w') }, p === 'B' || p === 'W' ? '♛' : ''));
      })));
    },
    tick(S) {
      if (S.side === 'w' && game.over(S) === null) App.later(() => {
        const m = bestMove(game, S, [1, 3, 6][S.level - 1], S.level === 1 ? 80 : 3);
        Object.assign(S, play(S, m)); S.last = m.path;
      }, 500);
    }
  };
})();

/* ---------- Four in a Row ---------- */
(() => {
  const LINES = [];
  for (let r = 0; r < 6; r++) for (let c = 0; c < 7; c++) for (const [a, b] of [[0,1],[1,0],[1,1],[1,-1]])
    if (r + 3*a < 6 && c + 3*b >= 0 && c + 3*b < 7) LINES.push([0,1,2,3].map(k => (r + k*a) * 7 + c + k*b));
  const drop = (b, c) => { for (let r = 5; r >= 0; r--) if (b[r*7+c] === '.') return r*7+c; return -1; };
  const winner = b => LINES.find(l => b[l[0]] !== '.' && l.every(i => b[i] === b[l[0]]));
  const game = {
    moves: s => [3,2,4,1,5,0,6].filter(c => s.b[c] === '.'),
    play: (s, c) => { const i = drop(s.b, c); return { b: s.b.slice(0, i) + s.side + s.b.slice(i + 1), side: s.side === 'y' ? 'c' : 'y', last: i }; },
    over: s => winner(s.b) ? -100000 : !s.b.includes('.') ? 0 : null,
    score: s => LINES.reduce((v, l) => {
      let me = 0, them = 0;
      for (const i of l) if (s.b[i] === s.side) me++; else if (s.b[i] !== '.') them++;
      return v + (!them ? [0,1,6,40,0][me] : 0) - (!me ? [0,1,6,40,0][them] : 0);
    }, 0)
  };
  Games.four = {
    cat: 'Board', name: 'Four in a Row', icon: '◉', colour: '#c4861a', blurb: 'Line up four. Three strengths.', game,
    rules: 'Tap a column to drop your red disc. First to line up four across, down or diagonally wins.',
    init(o, prev) { return { b: '.'.repeat(42), side: 'y', last: -1, level: prev?.level || 2 }; },
    render(root, S) {
      const over = game.over(S), line = winner(S.b) || [];
      root.append(levelRow(S), msgEl(over === null ? (S.side === 'y' ? 'Your turn.' : 'Computer is thinking…') : over === 0 ? 'Draw.' : S.side === 'c' ? 'You win!' : 'The computer wins.'));
      root.append(h('div', { className: 'four' }, [...S.b].map((p, i) => h('button', { type: 'button', ariaLabel: `column ${i % 7 + 1}`,
        className: 'hole' + (line.includes(i) ? ' win' : ''), on: () => {
          if (over !== null || S.side !== 'y' || S.b[i % 7] !== '.') return;
          Object.assign(S, game.play(S, i % 7)); App.draw();
        } }, p === '.' ? '' : h('span', { className: 'disc ' + (p === 'y' ? 'red' : 'gold') })))));
    },
    tick(S) { if (S.side === 'c' && game.over(S) === null) App.later(() => Object.assign(S, game.play(S, bestMove(game, S, [1, 4, 7][S.level - 1], S.level === 1 ? 30 : 1))), 450); }
  };
})();

/* ---------- Gomoku ---------- */
(() => {
  const N = 13, D = [[0,1],[1,0],[1,1],[1,-1]];
  const at = (b, r, c) => r >= 0 && r < N && c >= 0 && c < N ? b[r*N+c] : '#';
  function line(b, i, p, [a, d]) { // length and open ends if p is placed at i
    const r = i / N | 0, c = i % N; let len = 1, open = 0;
    for (const s of [1, -1]) { let k = 1; while (at(b, r + a*k*s, c + d*k*s) === p) { len++; k++; } if (at(b, r + a*k*s, c + d*k*s) === '.') open++; }
    return { len, open };
  }
  const wins = (b, i, p) => D.some(d => line(b, i, p, d).len >= 5);
  function value(b, i, p) {
    let total = 0, threats = 0;
    for (const d of D) {
      const { len, open } = line(b, i, p, d);
      if (len >= 5) total += 1e7;
      else if (len === 4 && open) { total += open === 2 ? 1e5 : 1e4; threats++; }
      else if (len === 3 && open === 2) { total += 5000; threats++; }
      else total += [0, 1, 10, 100, 0][len] * open * open;
    }
    return threats > 1 ? total + 4e4 : total;
  }
  function bot(b, me, level) {
    const you = me === 'w' ? 'b' : 'w'; let best = -1, top = -1;
    for (let i = 0; i < N*N; i++) if (b[i] === '.') {
      const r = i / N | 0, c = i % N;
      const v = value(b, i, me) * 1.1 + value(b, i, you) * [0.4, 0.8, 1][level - 1] + (N - Math.abs(r - 6) - Math.abs(c - 6)) * .5 + Math.random() * [200, 5, 1][level - 1];
      if (v > top) { top = v; best = i; }
    }
    return best;
  }
  function put(S, i, p) {
    const won = wins(S.b, i, p);
    S.b = S.b.slice(0, i) + p + S.b.slice(i + 1); S.last = i; S.side = p === 'b' ? 'w' : 'b';
    if (won) S.over = p === 'b' ? 'You win!' : 'The computer wins.'; else if (!S.b.includes('.')) S.over = 'Draw.';
  }
  Games.gomoku = {
    cat: 'Board', name: 'Gomoku', icon: '◎', colour: '#8a6a35', blurb: 'Five in a row on a 13×13 board.', bot, wins,
    rules: 'You are black and go first. Place stones on empty squares. Five or more in a row, in any direction, wins.',
    init(o, prev) { return { b: '.'.repeat(N*N), side: 'b', last: -1, over: '', level: prev?.level || 2 }; },
    render(root, S) {
      root.append(levelRow(S), msgEl(S.over || (S.side === 'b' ? 'Your turn.' : 'Computer is thinking…')));
      root.append(h('div', { className: 'gomoku' }, [...S.b].map((p, i) => h('button', { type: 'button', ariaLabel: `row ${(i/N|0)+1} column ${i%N+1}`,
        className: 'pt' + (S.last === i ? ' last' : ''), on: () => { if (!S.over && S.side === 'b' && S.b[i] === '.') { put(S, i, 'b'); App.draw(); } } },
        p === '.' ? '' : h('span', { className: 'disc ' + (p === 'w' ? 'w' : '') })))));
    },
    tick(S) { if (S.side === 'w' && !S.over) App.later(() => put(S, bot(S.b, 'w', S.level), 'w'), 400); }
  };
})();

/* ---------- Dots and Boxes ---------- */
(() => {
  const N = 4; // boxes per side; edges: horizontal (N+1)*N first, then vertical N*(N+1)
  const H = (r, c) => r*N + c, V = (r, c) => (N+1)*N + r*(N+1) + c, E = 2*N*(N+1);
  const BOX = [...Array(N*N).keys()].map(b => { const r = b / N | 0, c = b % N; return [H(r,c), H(r+1,c), V(r,c), V(r,c+1)]; });
  const sides = (e, box) => BOX[box].filter(x => e[x]).length;
  const touching = i => BOX.map((_, b) => b).filter(b => BOX[b].includes(i));
  const free = e => [...e.keys()].filter(i => !e[i]);
  function giveaway(e, i) { // boxes the opponent could take in a row after edge i
    const c = [...e]; c[i] = 1; let n = 0;
    for (let again = true; again;) { again = false; BOX.forEach((edges, b) => { if (sides(c, b) === 3) { c[edges.find(x => !c[x])] = 1; n++; again = true; } }); }
    return n;
  }
  function bot(e) {
    const f = shuffle(free(e));
    return f.find(i => touching(i).some(b => sides(e, b) === 3)) ?? f.find(i => touching(i).every(b => sides(e, b) < 2)) ??
      f.map(i => [giveaway(e, i), i]).sort((a, b) => a[0] - b[0])[0][1];
  }
  function draw(S, i) {
    const p = S.side; S.e[i] = p + 1; S.last = i; let got = 0;
    for (const b of touching(i)) if (sides(S.e, b) === 4 && !S.own[b]) { S.own[b] = p + 1; got++; }
    if (!got) S.side = 1 - p;
  }
  Games.dots = {
    cat: 'Board', name: 'Dots and Boxes', icon: '⊞', colour: '#3b6ea5', blurb: 'Close boxes, take another turn.', draw, bot,
    rules: 'Take turns drawing a line between two dots. Whoever draws the fourth side of a box claims it and goes again. Most boxes wins.',
    init() { return { e: Array(E).fill(0), own: Array(N*N).fill(0), side: 0, last: -1 }; },
    render(root, S) {
      const you = S.own.filter(x => x === 1).length, cpu = S.own.filter(x => x === 2).length, over = !free(S.e).length;
      root.append(msgEl(`You ${you} · Computer ${cpu}`, h('br'), over ? (you > cpu ? 'You win!' : you < cpu ? 'The computer wins.' : 'Draw.') : S.side ? 'Computer’s turn.' : 'Your turn.'));
      const line = i => h('button', { type: 'button', ariaLabel: `line ${i}`, className: `edge p${S.e[i]} ${S.last === i ? 'last' : ''}`,
        on: () => { if (!over && !S.side && !S.e[i]) { draw(S, i); App.draw(); } } }, h('span'));
      const cells = [];
      for (let r = 0; r <= 2*N; r++) for (let c = 0; c <= 2*N; c++) {
        if (r % 2 === 0) cells.push(c % 2 === 0 ? h('div', { className: 'dot' }) : line(H(r/2, (c-1)/2)));
        else if (c % 2 === 0) cells.push(line(V((r-1)/2, c/2)));
        else { const o = S.own[(r-1)/2*N + (c-1)/2]; cells.push(h('div', { className: 'owned p' + o }, o ? (o === 1 ? 'You' : 'CPU') : '')); }
      }
      root.append(h('div', { className: 'dots' }, cells));
    },
    tick(S) { if (S.side === 1 && free(S.e).length) App.later(() => draw(S, bot(S.e)), 550); }
  };
})();

/* ---------- Mancala (Kalah rules) ---------- */
(() => { // pits 0-5 yours, 6 your store, 7-12 computer, 13 computer store
  const own = side => side ? [7,8,9,10,11,12] : [0,1,2,3,4,5];
  function play(s, i) {
    const p = [...s.p]; let n = p[i], j = i; p[i] = 0;
    const skip = s.side ? 6 : 13, store = s.side ? 13 : 6;
    while (n) { j = (j + 1) % 14; if (j === skip) continue; p[j]++; n--; }
    if (j !== store && p[j] === 1 && own(s.side).includes(j) && p[12 - j]) { p[store] += p[12 - j] + 1; p[j] = p[12 - j] = 0; }
    let side = j === store ? s.side : 1 - s.side;
    if ([0, 1].some(x => own(x).every(k => !p[k]))) for (const x of [0, 1]) for (const k of own(x)) { p[x ? 13 : 6] += p[k]; p[k] = 0; }
    return { p, side };
  }
  const diff = s => (s.p[6] - s.p[13]) * (s.side ? -1 : 1);
  const game = {
    moves: s => own(s.side).filter(i => s.p[i]), play,
    over: s => own(s.side).every(i => !s.p[i]) ? diff(s) * 1000 : null,
    score: s => diff(s) * 10 + own(s.side).reduce((a, i) => a + s.p[i], 0) - own(1 - s.side).reduce((a, i) => a + s.p[i], 0)
  };
  Games.mancala = {
    cat: 'Board', name: 'Mancala', icon: '⬭', colour: '#7b5136', blurb: 'Sow seeds, fill your store.', game,
    rules: 'Tap one of your pits (bottom row). Its seeds are dropped one by one anticlockwise. End in your store and you go again. End in an empty pit of yours and you capture that seed and the seeds opposite. When one side is empty, the other keeps what is left. Most seeds wins.',
    init(o, prev) { return { p: [4,4,4,4,4,4,0,4,4,4,4,4,4,0], side: 0, last: -1, level: prev?.level || 2 }; },
    render(root, S) {
      const over = game.over(S) !== null;
      root.append(levelRow(S), msgEl(over ? (S.p[6] > S.p[13] ? 'You win!' : S.p[6] < S.p[13] ? 'The computer wins.' : 'Draw.') : S.side ? 'Computer’s turn.' : 'Your turn.',
        S.last >= 7 ? h('div', { className: 'mute' }, `Computer played its pit ${S.last - 6}.`) : ''));
      const pit = (i, mine) => h('button', { type: 'button', className: 'pit' + (S.last === i ? ' last' : ''), ariaLabel: `${mine ? 'your' : 'computer'} pit with ${S.p[i]} seeds`,
        on: () => { if (mine && !over && !S.side && S.p[i]) { Object.assign(S, play(S, i)); S.last = i; App.draw(); } } }, String(S.p[i]));
      root.append(h('div', { className: 'mancala' },
        h('div', { className: 'store' }, String(S.p[13]), h('small', {}, 'CPU')),
        h('div', { className: 'pits' }, [12,11,10,9,8,7].map(i => pit(i, false)), [0,1,2,3,4,5].map(i => pit(i, true))),
        h('div', { className: 'store' }, String(S.p[6]), h('small', {}, 'You'))));
    },
    tick(S) { if (S.side === 1 && game.over(S) === null) App.later(() => { const i = bestMove(game, S, [1, 4, 8][S.level - 1], S.level === 1 ? 40 : .5); Object.assign(S, play(S, i)); S.last = i; }, 900); }
  };
})();

/* ---------- Nine Men's Morris ---------- */
(() => {
  const XY = [[0,0],[3,0],[6,0],[1,1],[3,1],[5,1],[2,2],[3,2],[4,2],[0,3],[1,3],[2,3],[4,3],[5,3],[6,3],[2,4],[3,4],[4,4],[1,5],[3,5],[5,5],[0,6],[3,6],[6,6]];
  const MILLS = [[0,1,2],[3,4,5],[6,7,8],[9,10,11],[12,13,14],[15,16,17],[18,19,20],[21,22,23],[0,9,21],[3,10,18],[6,11,15],[1,4,7],[16,19,22],[8,12,17],[5,13,20],[2,14,23]];
  const ADJ = XY.map(() => []);
  for (const m of MILLS) for (const [a, b] of [[m[0], m[1]], [m[1], m[2]]]) { ADJ[a].push(b); ADJ[b].push(a); }
  const inMill = (b, i) => MILLS.some(m => m.includes(i) && m.every(j => b[j] === b[i]));
  const num = (b, p) => [...b].filter(x => x === p).length;
  const other = p => p === 'y' ? 'c' : 'y';
  function steps(s) { // placements or slides, before any removal
    if (s.hand[s.side === 'y' ? 0 : 1]) return [...s.b].map((x, i) => x === '.' ? { from: -1, to: i } : null).filter(Boolean);
    const fly = num(s.b, s.side) === 3, out = [];
    [...s.b].forEach((x, from) => { if (x === s.side) for (const to of fly ? [...Array(24).keys()] : ADJ[from]) if (s.b[to] === '.') out.push({ from, to }); });
    return out;
  }
  function moved(s, m) { const b = s.b.split(''); if (m.from >= 0) b[m.from] = '.'; b[m.to] = s.side; return b.join(''); }
  function removable(b, p) { const all = [...Array(24).keys()].filter(i => b[i] === p); const loose = all.filter(i => !inMill(b, i)); return loose.length ? loose : all; }
  const moves = s => steps(s).flatMap(m => { const b = moved(s, m); return inMill(b, m.to) ? removable(b, other(s.side)).map(take => ({ ...m, take })) : [m]; });
  function play(s, m) {
    let b = moved(s, m);
    if (m.take !== undefined) b = b.slice(0, m.take) + '.' + b.slice(m.take + 1);
    const hand = [...s.hand]; if (m.from < 0) hand[s.side === 'y' ? 0 : 1]--;
    return { b, hand, side: other(s.side), quiet: m.take !== undefined || m.from < 0 ? 0 : s.quiet + 1 };
  }
  const left = (s, p) => num(s.b, p) + s.hand[p === 'y' ? 0 : 1];
  const game = {
    moves, play,
    over: s => left(s, s.side) < 3 || !steps(s).length ? -10000 : s.quiet >= 60 ? 0 : null,
    score: s => {
      let v = (left(s, s.side) - left(s, other(s.side))) * 100;
      for (const m of MILLS) {
        const a = m.filter(i => s.b[i] === s.side).length, z = m.filter(i => s.b[i] === other(s.side)).length;
        if (!z) v += [0, 1, 8, 15][a]; if (!a) v -= [0, 1, 8, 15][z];
      }
      for (let i = 0; i < 24; i++) if (s.b[i] !== '.') v += (s.b[i] === s.side ? 1 : -1) * ADJ[i].filter(j => s.b[j] === '.').length * 2;
      return v;
    }
  };
  Games.morris = {
    cat: 'Board', name: "Nine Men's Morris", icon: '▣', colour: '#56633a', blurb: 'Make mills, remove pieces.', game,
    rules: 'Take turns placing nine pieces each, then slide them along the lines. Three in a row is a mill and lets you remove an opposing piece (not one in a mill unless all are). With only three pieces left you may jump anywhere. You win by leaving your opponent with two pieces or no move.',
    init(o, prev) { return { b: '.'.repeat(24), hand: [9, 9], side: 'y', quiet: 0, sel: -1, pending: null, level: prev?.level || 2, last: -1 }; },
    render(root, S) {
      const over = game.over(S), your = S.side === 'y' && over === null;
      const opts = your ? steps(S) : [];
      const takes = S.pending ? removable(moved(S, S.pending), 'c') : [];
      const shown = S.pending ? moved(S, S.pending) : S.b;
      root.append(levelRow(S), msgEl(over !== null ? (over === 0 ? 'Draw.' : S.side === 'y' ? 'The computer wins.' : 'You win!') :
        S.pending ? 'Mill! Tap a white piece to remove.' : your ? (S.hand[0] ? `Place a piece (${S.hand[0]} left).` : 'Slide a piece.') : 'Computer is thinking…'));
      const svg = '<svg viewBox="-0.5 -0.5 7 7" aria-hidden="true">' + [...MILLS].map(m => `<path d="M${XY[m[0]]}L${XY[m[2]]}"/>`).join('') + '</svg>';
      const board = h('div', { className: 'morris', innerHTML: svg });
      XY.forEach(([x, y], i) => {
        const can = S.pending ? takes.includes(i) : opts.some(m => m.to === i && (m.from < 0 || m.from === S.sel));
        const e = h('button', { type: 'button', ariaLabel: `point ${i}`, className: `node ${can ? 'can' : ''} ${S.sel === i ? 'sel' : ''} ${S.last === i ? 'last' : ''}`, on: () => {
          if (!your) return;
          if (S.pending) { if (takes.includes(i)) { Object.assign(S, play(S, { ...S.pending, take: i })); S.last = S.pending.to; S.pending = null; } }
          else {
            const m = opts.find(m => m.to === i && (m.from < 0 || m.from === S.sel));
            if (m) { S.sel = -1; if (inMill(moved(S, m), i)) S.pending = m; else { Object.assign(S, play(S, m)); S.last = i; } }
            else S.sel = S.b[i] === 'y' ? i : -1;
          }
          App.draw();
        } }, shown[i] === '.' ? '' : h('span', { className: 'disc ' + (shown[i] === 'y' ? 'red' : 'w') }));
        e.style.left = (x + .5) / 7 * 100 + '%'; e.style.top = (y + .5) / 7 * 100 + '%';
        board.append(e);
      });
      root.append(board);
    },
    tick(S) {
      if (S.side === 'c' && game.over(S) === null) App.later(() => { const m = bestMove(game, S, [1, 2, 4][S.level - 1], S.level === 1 ? 120 : 3); Object.assign(S, play(S, m)); S.last = m.to; }, 600);
    }
  };
})();

/* ---------- Sea Battle ---------- */
(() => {
  const SIZES = [5, 4, 3, 3, 2];
  function fleet() {
    for (;;) {
      const used = new Set(), ships = [];
      for (const n of SIZES) for (let t = 0; t < 200; t++) {
        const across = rnd(2), r = rnd(across ? 10 : 11 - n), c = rnd(across ? 11 - n : 10);
        const cells = Array.from({ length: n }, (_, k) => (r + (across ? 0 : k)) * 10 + c + (across ? k : 0));
        if (cells.every(i => !used.has(i))) { cells.forEach(i => used.add(i)); ships.push(cells); break; }
      }
      if (ships.length === SIZES.length) return ships;
    }
  }
  const sunk = (ship, shots) => ship.every(i => shots.includes(i));
  const lost = (ships, shots) => ships.every(s => sunk(s, shots));
  const nb = i => [i % 10 > 0 ? i - 1 : -1, i % 10 < 9 ? i + 1 : -1, i - 10, i + 10].filter(j => j >= 0 && j < 100);
  // the computer only uses what a player would know: its shots, hits, and which ships it has sunk
  function bot(ships, shots) {
    const open = i => !shots.includes(i);
    const hits = shots.filter(i => ships.some(s => s.includes(i) && !sunk(s, shots)));
    for (const a of hits) for (const b of nb(a)) if (hits.includes(b)) { const d = b - a; let j = b; while (hits.includes(j)) j = nb(j).includes(j + d) ? j + d : -1; if (j >= 0 && open(j)) return j; }
    const near = shuffle(hits.flatMap(nb).filter(open));
    if (near.length) return near[0];
    const all = [...Array(100).keys()].filter(open), parity = all.filter(i => (i + (i / 10 | 0)) % 2 === 0);
    const pool = parity.length ? parity : all;
    return pool[rnd(pool.length)];
  }
  Games.sea = {
    cat: 'Board', name: 'Sea Battle', icon: '⚓', colour: '#1d5b78', blurb: 'Hunt the hidden fleet.', bot, fleet,
    rules: 'Each side hides ships of length 5, 4, 3, 3 and 2. Take turns firing at the other grid. Sink every ship first to win. Shuffle your fleet as often as you like before your first shot.',
    init() { return { mine: fleet(), theirs: fleet(), my: [], his: [], side: 0, msg: 'Fire on the enemy waters.' }; },
    render(root, S) {
      const over = lost(S.theirs, S.my) || lost(S.mine, S.his);
      root.append(msgEl(over ? (lost(S.theirs, S.my) ? 'You win!' : 'The computer wins.') : S.msg));
      const grid = (ships, shots, show, fire) => h('div', { className: 'sea' + (fire ? '' : ' small') }, [...Array(100).keys()].map(i => {
        const ship = ships.find(s => s.includes(i)), shot = shots.includes(i);
        const cls = shot ? (ship ? (sunk(ship, shots) ? 'sunk' : 'hit') : 'miss') : (show && ship ? 'ship' : '');
        return h('button', { type: 'button', className: 'w ' + cls, ariaLabel: `${'ABCDEFGHIJ'[i % 10]}${(i / 10 | 0) + 1} ${cls}`, on: fire ? () => fire(i) : null }, shot ? (ship ? '✕' : '•') : '');
      }));
      root.append(grid(S.theirs, S.my, over, i => {
        if (over || S.side || S.my.includes(i)) return;
        S.my.push(i); const s = S.theirs.find(x => x.includes(i));
        S.msg = s ? (sunk(s, S.my) ? `You sank a ship of ${s.length}!` : 'Hit!') : 'Miss.'; S.side = 1; App.draw();
      }));
      root.append(h('div', { className: 'mute' }, `Your fleet · ${S.mine.filter(s => !sunk(s, S.his)).length} afloat, enemy ${S.theirs.filter(s => !sunk(s, S.my)).length}`), grid(S.mine, S.his, true));
      if (!S.my.length) root.append(h('div', { className: 'row' }, btn('Shuffle my fleet', () => { S.mine = fleet(); App.draw(); }, 'ghost')));
    },
    tick(S) {
      if (S.side && !lost(S.theirs, S.my)) App.later(() => {
        const i = bot(S.mine, S.his); S.his.push(i); const s = S.mine.find(x => x.includes(i));
        S.msg += s ? (sunk(s, S.his) ? ' Computer sank your ship.' : ' Computer hit you.') : ' Computer missed.'; S.side = 0;
      }, 500);
    }
  };
})();

/* ---------- Backgammon ---------- */
(() => { // pt[player][0..23]; you move 23→0, computer 0→23. rel = distance index towards home.
  const abs = (p, rel) => p ? 23 - rel : rel;
  const start = () => { const pt = [Array(24).fill(0), Array(24).fill(0)]; for (const p of [0, 1]) for (const [rel, n] of [[23,2],[12,5],[7,3],[5,5]]) pt[p][abs(p, rel)] = n; return { pt, bar: [0, 0], off: [0, 0] }; };
  const clone = s => ({ pt: [[...s.pt[0]], [...s.pt[1]]], bar: [...s.bar], off: [...s.off] });
  function singles(s, p, d) {
    const out = [], o = 1 - p, ok = to => s.pt[o][to] < 2;
    if (s.bar[p]) { const to = abs(p, 24 - d); if (ok(to)) out.push({ from: 'bar', to, die: d }); return out; }
    let far = -1;
    for (let rel = 23; rel >= 0; rel--) if (s.pt[p][abs(p, rel)]) { far = rel; break; }
    for (let rel = 0; rel < 24; rel++) {
      const from = abs(p, rel);
      if (!s.pt[p][from]) continue;
      if (rel - d >= 0) { const to = abs(p, rel - d); if (ok(to)) out.push({ from, to, die: d }); }
      else if (far <= 5 && (rel === d - 1 || rel === far)) out.push({ from, to: 'off', die: d });
    }
    return out;
  }
  function move(s, p, m) {
    const n = clone(s), o = 1 - p;
    if (m.from === 'bar') n.bar[p]--; else n.pt[p][m.from]--;
    if (m.to === 'off') n.off[p]++;
    else { if (n.pt[o][m.to] === 1) { n.pt[o][m.to] = 0; n.bar[o]++; } n.pt[p][m.to]++; }
    return n;
  }
  // every way to finish the turn that uses as many dice as possible
  function turns(s, p, dice) {
    const out = [], seen = new Set();
    (function go(st, left, seq) {
      const key = JSON.stringify(st) + left.join();
      if (seen.has(key)) return; seen.add(key);
      let any = false;
      for (const d of new Set(left)) for (const m of singles(st, p, d)) {
        any = true; const rest = [...left]; rest.splice(rest.indexOf(d), 1);
        go(move(st, p, m), rest, [...seq, m]);
      }
      if (!any) out.push({ seq, st });
    })(s, dice, []);
    const most = Math.max(...out.map(t => t.seq.length));
    let best = out.filter(t => t.seq.length === most);
    if (most === 1 && dice.length === 2) { const big = Math.max(...best.map(t => t.seq[0].die)); best = best.filter(t => t.seq[0].die === big); }
    return best;
  }
  function evaluate(s, p) {
    const o = 1 - p; let v = s.off[p] * 12 - s.off[o] * 12 - s.bar[p] * 25 + s.bar[o] * 25;
    let oppFar = s.bar[o] ? 24 : 0;
    for (let i = 0; i < 24; i++) if (s.pt[o][i]) oppFar = Math.max(oppFar, o ? 23 - i : i);
    for (let i = 0; i < 24; i++) {
      const n = s.pt[p][i], rel = p ? 23 - i : i, m = s.pt[o][i];
      v -= n * rel; v += m * (o ? 23 - i : i);
      if (n >= 2) v += rel < 8 ? 7 : rel > 17 ? 4 : 3;
      if (n === 1 && oppFar + rel > 23) v -= 6 + (23 - rel) * .6;
    }
    return v;
  }
  const roll = () => [1 + rnd(6), 1 + rnd(6)];
  function begin(S) {
    const [a, b] = roll(); S.roll = [a, b]; S.dice = a === b ? [a, a, a, a] : [a, b]; S.sel = null;
    if (!turns(S.s, S.side, S.dice)[0].seq.length) { S.phase = 'none'; S.msg = `${S.side ? 'Computer' : 'You'} rolled ${a} and ${b}: no move.`; }
    else { S.phase = 'move'; S.msg = `${S.side ? 'Computer' : 'You'} rolled ${a} and ${b}.`; }
  }
  const pass = S => { S.side = 1 - S.side; S.phase = 'roll'; S.dice = []; };
  function apply1(S, m) {
    S.s = move(S.s, S.side, m); S.dice.splice(S.dice.indexOf(m.die), 1); S.sel = null; S.last = m.to;
    if (S.s.off[S.side] === 15) { S.phase = 'over'; S.wins[S.side]++; S.msg = S.side ? 'The computer wins.' : 'You win!'; }
    else if (!S.dice.length || !turns(S.s, S.side, S.dice)[0].seq.length) S.phase = 'done';
  }
  Games.backgammon = {
    cat: 'Board', name: 'Backgammon', icon: '⏃', colour: '#7a4a2a', blurb: 'Race home with two dice.', start, turns, evaluate, move,
    rules: 'You are red, moving from the top right round to your home at the bottom right. Roll, then tap a checker and a highlighted point. A lone checker can be hit and sent to the bar, and must re-enter first. You must use as many dice as you can. Once all your checkers are home, bear them off. There is no doubling cube, and you roll first.',
    init(o, prev) { return { s: start(), side: 0, phase: 'roll', dice: [], roll: [], sel: null, msg: 'Your turn. Roll the dice.', wins: prev?.wins || [0, 0], plan: [], last: -1 }; },
    render(root, S) {
      const your = S.side === 0 && S.phase === 'move';
      const firsts = your ? turns(S.s, 0, S.dice).map(t => t.seq[0]) : [];
      const targets = firsts.filter(m => m.from === S.sel);
      const click = i => () => {
        if (!your) return;
        const m = targets.filter(m => m.to === i).sort((a, b) => a.die - b.die)[0];
        if (m) apply1(S, m);
        else S.sel = firsts.some(x => x.from === i) ? i : null;
        App.draw();
      };
      const point = (i, top) => {
        const p = S.s.pt[0][i] ? 0 : 1, n = S.s.pt[p][i];
        return h('button', { type: 'button', ariaLabel: `point ${i + 1}, ${n} ${p ? 'computer' : 'yours'}`,
          className: `tri ${top ? 'top' : ''} ${i % 2 ? 'alt' : ''} ${S.sel === i ? 'sel' : ''} ${targets.some(m => m.to === i) ? 'can' : ''}`, on: click(i) },
          Array.from({ length: Math.min(n, 5) }, (_, k) => h('span', { className: 'chk ' + (p ? 'w' : 'red') }, k === 4 && n > 5 ? String(n) : '')));
      };
      root.append(msgEl(S.msg), h('div', { className: 'mute' }, `Games: you ${S.wins[0]} · computer ${S.wins[1]}`));
      root.append(h('div', { className: 'bg' },
        [12,13,14,15,16,17,18,19,20,21,22,23].map(i => point(i, true)),
        [11,10,9,8,7,6,5,4,3,2,1,0].map(i => point(i, false))));
      root.append(h('div', { className: 'row' },
        btn(`Bar: you ${S.s.bar[0]}, CPU ${S.s.bar[1]}`, () => { if (firsts.some(m => m.from === 'bar')) { S.sel = 'bar'; App.draw(); } }, S.sel === 'bar' ? '' : 'ghost'),
        btn(`Bear off (${S.s.off[0]}/15)`, () => { const m = targets.find(m => m.to === 'off'); if (m) { apply1(S, m); App.draw(); } }, 'ghost', !targets.some(m => m.to === 'off'))));
      root.append(h('div', { className: 'row' }, S.dice.map(d => h('div', { className: 'die' }, Array.from({ length: 9 }, (_, k) => PIPS[d].includes(k) ? h('i') : h('span')))),
        S.phase === 'over' ? btn('Play again', () => App.restart()) :
        S.side ? null :
        S.phase === 'roll' ? btn('Roll', () => { begin(S); App.draw(); }) :
        S.phase !== 'move' ? btn('End turn', () => { pass(S); App.draw(); }) : null));
    },
    tick(S) {
      if (S.side !== 1 || S.phase === 'over') return;
      App.later(() => {
        if (S.phase === 'roll') {
          begin(S);
          if (S.phase === 'move') S.plan = turns(S.s, 1, S.dice).map(t => [evaluate(t.st, 1), t.seq]).sort((a, b) => b[0] - a[0])[0][1];
        } else if (S.phase === 'move') apply1(S, S.plan.shift());
        else { pass(S); S.msg += ' Your turn.'; }
      }, 800);
    }
  };
})();
