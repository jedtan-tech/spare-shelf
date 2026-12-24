/* ---------- Chess ---------- */
// board: 64 chars, index 0 = a8. Upper case = white.
const START = 'rnbqkbnrpppppppp' + '.'.repeat(32) + 'PPPPPPPPRNBQKBNR';
const isW = p => p !== '.' && p === p.toUpperCase();
const KN = [[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]];
const DIAG = [[1,1],[1,-1],[-1,1],[-1,-1]], ORTH = [[1,0],[-1,0],[0,1],[0,-1]];
const on = (r, f) => r >= 0 && r < 8 && f >= 0 && f < 8;
function attacked(b, i, byW) {
  const r = i >> 3, f = i & 7;
  const is = (rr, ff, types) => { if (!on(rr, ff)) return false; const p = b[rr * 8 + ff]; return p !== '.' && isW(p) === byW && types.includes(p.toLowerCase()); };
  const pr = byW ? r + 1 : r - 1;
  if (is(pr, f - 1, 'p') || is(pr, f + 1, 'p')) return true;
  if (KN.some(([a, c]) => is(r + a, f + c, 'n'))) return true;
  if ([...DIAG, ...ORTH].some(([a, c]) => is(r + a, f + c, 'k'))) return true;
  for (const [dirs, types] of [[DIAG, 'bq'], [ORTH, 'rq']]) for (const [a, c] of dirs) {
    let rr = r + a, ff = f + c;
    while (on(rr, ff)) { if (b[rr * 8 + ff] !== '.') { if (is(rr, ff, types)) return true; break; } rr += a; ff += c; }
  }
  return false;
}
const inCheck = (b, white) => attacked(b, b.indexOf(white ? 'K' : 'k'), !white);
function pseudo(P) {
  const { b, w, castle, ep } = P, out = [];
  const add = (from, to, extra) => out.push({ from, to, ...extra });
  for (let i = 0; i < 64; i++) {
    const p = b[i];
    if (p === '.' || isW(p) !== w) continue;
    const r = i >> 3, f = i & 7, t = p.toLowerCase();
    if (t === 'p') {
      const d = w ? -1 : 1, last = w ? 0 : 7;
      const pawn = (to, extra) => {
        if ((to >> 3) === last) for (const q of 'qrbn') add(i, to, { ...extra, promo: w ? q.toUpperCase() : q });
        else add(i, to, extra);
      };
      if (on(r + d, f) && b[(r + d) * 8 + f] === '.') {
        pawn((r + d) * 8 + f);
        if (r === (w ? 6 : 1) && b[(r + 2 * d) * 8 + f] === '.') add(i, (r + 2 * d) * 8 + f, { double: true });
      }
      for (const df of [-1, 1]) if (on(r + d, f + df)) {
        const to = (r + d) * 8 + f + df;
        if (b[to] !== '.' && isW(b[to]) !== w) pawn(to);
        else if (to === ep) add(i, to, { enpassant: true });
      }
    } else if (t === 'n' || t === 'k') {
      for (const [a, c] of t === 'n' ? KN : [...DIAG, ...ORTH]) if (on(r + a, f + c)) {
        const to = (r + a) * 8 + f + c;
        if (b[to] === '.' || isW(b[to]) !== w) add(i, to);
      }
      const home = w ? 60 : 4;
      if (t === 'k' && i === home && !attacked(b, i, !w)) {
        if (castle.includes(w ? 'K' : 'k') && b[i+1] === '.' && b[i+2] === '.' && !attacked(b, i+1, !w) && !attacked(b, i+2, !w) && b[i+3] === (w ? 'R' : 'r')) add(i, i+2, { rook: [i+3, i+1] });
        if (castle.includes(w ? 'Q' : 'q') && b[i-1] === '.' && b[i-2] === '.' && b[i-3] === '.' && !attacked(b, i-1, !w) && !attacked(b, i-2, !w) && b[i-4] === (w ? 'R' : 'r')) add(i, i-2, { rook: [i-4, i-1] });
      }
    } else {
      for (const [a, c] of t === 'b' ? DIAG : t === 'r' ? ORTH : [...DIAG, ...ORTH]) {
        let rr = r + a, ff = f + c;
        while (on(rr, ff)) {
          const to = rr * 8 + ff;
          if (b[to] === '.') add(i, to); else { if (isW(b[to]) !== w) add(i, to); break; }
          rr += a; ff += c;
        }
      }
    }
  }
  return out;
}
const LOST = { 60: 'KQ', 63: 'K', 56: 'Q', 4: 'kq', 7: 'k', 0: 'q' };
function apply(P, m) {
  const b = P.b.split(''), p = b[m.from], capture = b[m.to] !== '.' || m.enpassant;
  b[m.to] = m.promo || p; b[m.from] = '.';
  if (m.enpassant) b[m.to + (P.w ? 8 : -8)] = '.';
  if (m.rook) { b[m.rook[1]] = b[m.rook[0]]; b[m.rook[0]] = '.'; }
  const gone = (LOST[m.from] || '') + (LOST[m.to] || '');
  return { b: b.join(''), w: !P.w, castle: [...P.castle].filter(c => !gone.includes(c)).join(''),
    ep: m.double ? (m.from + m.to) / 2 : -1, half: capture || p.toLowerCase() === 'p' ? 0 : P.half + 1 };
}
const legal = P => pseudo(P).filter(m => !inCheck(apply(P, m).b, P.w));
const newPos = () => ({ b: START, w: true, castle: 'KQkq', ep: -1, half: 0 });
const VAL = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
function evaluate(P) { // from the side to move
  let s = 0;
  for (let i = 0; i < 64; i++) {
    const p = P.b[i];
    if (p === '.') continue;
    const w = isW(p), t = p.toLowerCase(), r = i >> 3, f = i & 7;
    const centre = 14 - Math.abs(2 * r - 7) - Math.abs(2 * f - 7);
    let v = VAL[t];
    if (t === 'n' || t === 'b') v += centre * 3;
    else if (t === 'p') v += (w ? 6 - r : r - 1) * 7 + (f > 1 && f < 6 ? centre : 0);
    else if (t === 'q') v += centre;
    else if (t === 'k') v -= centre * 3;
    s += w ? v : -v;
  }
  return P.w ? s : -s;
}
const order = (P, ms) => ms.sort((x, y) => gain(P, y) - gain(P, x));
const gain = (P, m) => (P.b[m.to] !== '.' ? 10 * VAL[P.b[m.to].toLowerCase()] - VAL[P.b[m.from].toLowerCase()] + 10000 : 0) + (m.promo ? 9000 : 0);
function quiet(P, a, b, depth) {
  const stand = evaluate(P);
  if (stand >= b) return b;
  if (stand > a) a = stand;
  if (!depth) return a;
  for (const m of order(P, pseudo(P).filter(m => P.b[m.to] !== '.'))) {
    const Q = apply(P, m);
    if (inCheck(Q.b, P.w)) continue;
    const s = -quiet(Q, -b, -a, depth - 1);
    if (s >= b) return b;
    if (s > a) a = s;
  }
  return a;
}
function search(P, depth, a, b) {
  if (!depth) return quiet(P, a, b, 4);
  let any = false;
  for (const m of order(P, pseudo(P))) {
    const Q = apply(P, m);
    if (inCheck(Q.b, P.w)) continue;
    any = true;
    const s = -search(Q, depth - 1, -b, -a);
    if (s >= b) return b;
    if (s > a) a = s;
  }
  if (!any) return inCheck(P.b, P.w) ? -100000 - depth : 0;
  return a;
}
function chessBot(P, level, seen = []) {
  let best = null, score = -Infinity;
  for (const m of order(P, legal(P))) {
    const Q = apply(P, m);
    let s = -search(Q, [0, 0, 1, 3][level], -Infinity, level === 1 ? Infinity : -score + 1);
    if (seen.includes(Q.b)) s -= 40; // avoid shuffling into repetition
    s += Math.random() * (level === 1 ? 90 : 6);
    if (s > score) { score = s; best = m; }
  }
  return best;
}
const GLYPH = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
const PNAME = { k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn' };
const sqName = i => 'abcdefgh'[i & 7] + (8 - (i >> 3));
function chessStatus(S) {
  const P = S.P, keys = S.keys, me = keys[keys.length - 1];
  if (!legal(P).length) return inCheck(P.b, P.w) ? (P.w ? 'Checkmate. The computer wins.' : 'Checkmate. You win!') : 'Stalemate. Draw.';
  if (P.half >= 100) return 'Draw by the 50-move rule.';
  if (keys.filter(k => k === me).length >= 3) return 'Draw by repetition.';
  const rest = P.b.replace(/[.k]/gi, '');
  if (!rest || /^[nb]$/i.test(rest)) return 'Draw: not enough pieces to mate.';
  return null;
}
const key = P => P.b + P.w + P.castle + P.ep;
function chessMove(S, m) {
  S.hist.push({ P: S.P, last: S.last });
  S.P = apply(S.P, m); S.keys.push(key(S.P)); S.last = [m.from, m.to]; S.sel = null; S.promo = null;
  S.end = chessStatus(S);
}
Games.chess = {
  name: 'Chess', icon: '♞', colour: '#4a4a4a', blurb: 'You play white. Three strengths.',
  rules: 'Standard chess, including castling, en passant and promotion. Tap a piece, then a marked square. Undo takes back your last move and the reply.',
  init(opts, prev) { const P = newPos(); return { P, keys: [key(P)], hist: [], last: [], sel: null, promo: null, end: null, level: opts?.level || prev?.level || 2 }; },
  render(root, S) {
    const P = S.P, mine = P.w && !S.end;
    const moves = mine && S.sel !== null ? legal(P).filter(m => m.from === S.sel) : [];
    root.append(h('div', { className: 'row' }, ['Easy', 'Medium', 'Hard'].map((n, i) =>
      btn(n, () => { S.level = i + 1; App.draw(); }, S.level === i + 1 ? '' : 'ghost'))));
    root.append(h('div', { className: 'msg' }, S.end || (P.w ? (inCheck(P.b, true) ? 'Check! Your move.' : 'Your move.') : 'Computer is thinking…')));
    root.append(h('div', { className: 'grid8' }, [...P.b].map((p, i) => {
      const cls = ['sq', ((i >> 3) + i) & 1 ? 'd' : '', S.sel === i ? 'sel' : '', S.last.includes(i) ? 'last' : '',
        moves.some(m => m.to === i) ? 'can' : '', p !== '.' && isW(p) ? 'W' : ''].join(' ');
      const e = h('button', { type: 'button', className: cls, ariaLabel: sqName(i) + (p === '.' ? '' : ` ${isW(p) ? 'white' : 'black'} ${PNAME[p.toLowerCase()]}`), on: () => {
        if (!mine) return;
        const to = moves.filter(m => m.to === i);
        if (to.length > 1) { S.promo = to; }
        else if (to.length) chessMove(S, to[0]);
        else S.sel = p !== '.' && isW(p) ? i : null;
        App.draw();
      } }, p === '.' ? '' : GLYPH[p.toLowerCase()] + '\uFE0E');
      e.dataset.sq = sqName(i);
      return e;
    })));
    if (S.promo) root.append(h('div', { className: 'row' }, 'Promote to', S.promo.map(m =>
      btn(PNAME[m.promo.toLowerCase()], () => { chessMove(S, m); App.draw(); }))));
    root.append(h('div', { className: 'row' }, btn('Undo', () => {
      do { const x = S.hist.pop(); S.P = x.P; S.last = x.last; S.keys.pop(); } while (!S.P.w && S.hist.length);
      S.end = null; S.sel = null; S.promo = null; S._undo = true; clearTimeout(App.timer); App.draw();
    }, 'ghost', !S.hist.length || (!P.w && !S.end))));
  },
  tick(S) { if (!S.P.w && !S.end) App.later(() => chessMove(S, chessBot(S.P, S.level, S.keys.map(k => k.slice(0, 64)))), 350); }
};

/* ---------- Reversi ---------- */
function flips(b, i, me) {
  if (b[i] !== '.') return [];
  const out = [], r = i >> 3, f = i & 7;
  for (const [a, c] of [...DIAG, ...ORTH]) {
    const run = []; let rr = r + a, ff = f + c;
    while (on(rr, ff) && b[rr * 8 + ff] !== '.' && b[rr * 8 + ff] !== me) { run.push(rr * 8 + ff); rr += a; ff += c; }
    if (run.length && on(rr, ff) && b[rr * 8 + ff] === me) out.push(...run);
  }
  return out;
}
const other = p => p === 'b' ? 'w' : 'b';
const rvMoves = (b, me) => [...Array(64).keys()].filter(i => flips(b, i, me).length);
function rvPut(b, i, me) { const a = b.split(''); for (const j of [i, ...flips(b, i, me)]) a[j] = me; return a.join(''); }
const WEIGHT = [100,-20,10,5,5,10,-20,100, -20,-40,-2,-2,-2,-2,-40,-20, 10,-2,3,1,1,3,-2,10, 5,-2,1,1,1,1,-2,5,
  5,-2,1,1,1,1,-2,5, 10,-2,3,1,1,3,-2,10, -20,-40,-2,-2,-2,-2,-40,-20, 100,-20,10,5,5,10,-20,100];
const count = (b, p) => [...b].filter(x => x === p).length;
function rvSearch(b, me, depth, a, beta, passed) {
  const moves = rvMoves(b, me);
  if (!moves.length) {
    if (passed) return (count(b, me) - count(b, other(me))) * 1000;
    return -rvSearch(b, other(me), depth, -beta, -a, true);
  }
  if (!depth) {
    let s = 0;
    for (let i = 0; i < 64; i++) if (b[i] !== '.') s += b[i] === me ? WEIGHT[i] : -WEIGHT[i];
    return s + 8 * (moves.length - rvMoves(b, other(me)).length);
  }
  for (const m of moves) {
    const s = -rvSearch(rvPut(b, m, me), other(me), depth - 1, -beta, -a, false);
    if (s >= beta) return beta;
    if (s > a) a = s;
  }
  return a;
}
function rvBot(b, me, level) {
  const moves = rvMoves(b, me);
  if (level === 1) return moves[rnd(moves.length)];
  let best = moves[0], score = -Infinity;
  for (const m of moves) {
    const s = -rvSearch(rvPut(b, m, me), other(me), level === 2 ? 1 : 4, -Infinity, -score, false);
    if (s > score) { score = s; best = m; }
  }
  return best;
}
function rvMove(S, i) {
  const me = S.turn;
  S.b = rvPut(S.b, i, me); S.last = i; S.msg = '';
  if (rvMoves(S.b, other(me)).length) S.turn = other(me);
  else if (rvMoves(S.b, me).length) S.msg = me === 'b' ? 'Computer has no move. Go again.' : 'You have no move, so the computer goes again.';
  else {
    S.over = true;
    const d = count(S.b, 'b') - count(S.b, 'w');
    S.msg = d > 0 ? 'You win!' : d < 0 ? 'The computer wins.' : 'A draw.';
  }
}
Games.reversi = {
  name: 'Reversi', icon: '●', colour: '#2c7a58', blurb: 'Flip the board your colour. Three strengths.',
  rules: 'You are black. Place a disc so it traps a line of white discs between it and another black disc; they flip. Most discs at the end wins.',
  init(opts, prev) {
    const a = Array(64).fill('.'); a[27] = a[36] = 'w'; a[28] = a[35] = 'b';
    return { b: a.join(''), turn: 'b', msg: '', over: false, last: -1, level: prev?.level || 2 };
  },
  render(root, S) {
    const can = S.turn === 'b' && !S.over ? rvMoves(S.b, 'b') : [];
    root.append(h('div', { className: 'row' }, ['Easy', 'Medium', 'Hard'].map((n, i) =>
      btn(n, () => { S.level = i + 1; App.draw(); }, S.level === i + 1 ? '' : 'ghost'))));
    root.append(h('div', { className: 'msg' }, `You ${count(S.b, 'b')} · Computer ${count(S.b, 'w')}`, h('br'), S.msg || (S.turn === 'b' ? 'Your move.' : 'Computer is thinking…')));
    root.append(h('div', { className: 'grid8 rv' }, [...S.b].map((p, i) =>
      h('button', { type: 'button', className: `sq ${can.includes(i) ? 'can' : ''} ${S.last === i ? 'last' : ''}`,
        ariaLabel: sqName(i) + ({ b: ' black', w: ' white', '.': '' })[p], on: () => { if (can.includes(i)) { rvMove(S, i); App.draw(); } } },
        p === '.' ? '' : h('span', { className: 'disc ' + (p === 'w' ? 'w' : '') })))));
  },
  tick(S) { if (S.turn === 'w' && !S.over) App.later(() => rvMove(S, rvBot(S.b, 'w', S.level)), 600); }
};
