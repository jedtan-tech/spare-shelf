/* ---------- Farkle ---------- */
// score a set of dice; returns 0 unless every die counts
function farkleScore(d) {
  if (!d.length) return 0;
  const n = [0,0,0,0,0,0,0]; d.forEach(x => n[x]++);
  if (d.length === 6) {
    if (n.slice(1).every(x => x === 1)) return 1500;
    if (n.filter(x => x === 2).length === 3) return 1500;
  }
  let s = 0;
  for (let v = 1; v <= 6; v++) {
    const k = n[v];
    if (k >= 3) s += (v === 1 ? 1000 : v * 100) * 2 ** (k - 3);
    else if (v === 1) s += 100 * k;
    else if (v === 5) s += 50 * k;
    else if (k) return 0;
  }
  return s;
}
function farkleBest(d) { // highest score, fewest dice on ties
  let best = { s: 0, idx: [] };
  for (let mask = 1; mask < 1 << d.length; mask++) {
    const idx = d.map((_, i) => i).filter(i => mask >> i & 1), s = farkleScore(idx.map(i => d[i]));
    if (s > best.s || (s && s === best.s && idx.length < best.idx.length)) best = { s, idx };
  }
  return best;
}
function farkleRoll(S) {
  S.dice = Array.from({ length: S.left }, () => 1 + rnd(6)); S.sel = [];
  const who = S.turn ? 'Computer' : 'You';
  if (!farkleBest(S.dice).s) { S.phase = 'bust'; S.msg = `Farkle! ${who} lost ${S.pot} points.`; }
  else { S.phase = 'pick'; S.msg = S.turn ? 'Computer rolled.' : 'Tap the scoring dice to keep.'; }
}
function farkleKeep(S) {
  S.pot += farkleScore(S.sel.map(i => S.dice[i]));
  S.left -= S.sel.length; if (!S.left) S.left = 6;
}
function farklePass(S, banked) {
  if (banked) S.total[S.turn] += S.pot;
  if (banked && S.total[S.turn] >= 10000 && !S.final && S.turn === 0) { S.final = true; }
  else if (banked && S.total[S.turn] >= 10000 && S.turn === 1) { S.over = true; }
  if (S.final && S.turn === 1) S.over = true;
  if (S.over) { S.msg = S.total[0] > S.total[1] ? 'You win!' : S.total[0] < S.total[1] ? 'The computer wins.' : 'A tie.'; S.phase = 'end'; S.dice = []; return; }
  S.turn = 1 - S.turn; S.pot = 0; S.left = 6; S.dice = []; S.sel = []; S.phase = 'roll';
  S.msg = S.turn ? 'Computer\u2019s turn.' : 'Your turn. Roll the dice.';
}
const PIPS = [[], [4], [0,8], [0,4,8], [0,2,6,8], [0,2,4,6,8], [0,2,3,5,6,8]];
Games.farkle = {
  name: 'Farkle', icon: '⚄', colour: '#7a3b8f', blurb: 'Push your luck with six dice.',
  rules: 'Keep at least one scoring die after each roll, then roll again or bank. 1 = 100, 5 = 50, three of a kind = face × 100 (three 1s = 1000), doubled for each extra die. Straight or three pairs = 1500. A roll with no score loses the turn. Use all six and you get six fresh dice. First to 10,000 wins; if you get there first the computer has one last turn.',
  init() { return { total: [0,0], turn: 0, pot: 0, left: 6, dice: [], sel: [], phase: 'roll', msg: 'Your turn. Roll the dice.' }; },
  render(root, S) {
    const mine = S.turn === 0 && !S.over;
    const sel = S.sel.length ? farkleScore(S.sel.map(i => S.dice[i])) : 0;
    root.append(h('div', { className: 'felt' },
      h('div', { className: 'msg' }, `You ${S.total[0]} · Computer ${S.total[1]}`),
      h('div', { className: 'mute' }, `Turn points: ${S.pot + (mine ? sel : 0)}${S.final ? ' · final turn' : ''}`),
      h('div', { className: 'table' }, S.dice.map((v, i) => {
        const e = h('button', { type: 'button', className: 'die' + (S.sel.includes(i) ? ' sel' : ''), ariaLabel: `die ${v}`, on: () => {
          if (!mine || S.phase !== 'pick') return;
          const k = S.sel.indexOf(i); k >= 0 ? S.sel.splice(k, 1) : S.sel.push(i); App.draw();
        } }, Array.from({ length: 9 }, (_, p) => PIPS[v].includes(p) ? h('i') : h('span')));
        return e;
      })),
      h('div', { className: 'msg' }, S.msg),
      h('div', { className: 'row' },
        S.over ? btn('Play again', () => App.restart()) :
        !mine ? null :
        S.phase === 'roll' ? btn('Roll', () => { farkleRoll(S); App.draw(); }) :
        S.phase === 'bust' ? btn('OK', () => { farklePass(S, false); App.draw(); }) : [
          btn('Keep and roll', () => { farkleKeep(S); farkleRoll(S); App.draw(); }, '', !sel),
          btn('Bank', () => { farkleKeep(S); farklePass(S, true); App.draw(); }, 'ghost', !sel)
        ])));
  },
  tick(S) {
    if (S.turn !== 1 || S.over) return;
    App.later(() => {
      if (S.phase === 'roll') farkleRoll(S);
      else if (S.phase === 'bust') farklePass(S, false);
      else if (S.phase === 'pick') { S.sel = farkleBest(S.dice).idx; S.phase = 'kept'; S.msg = 'Computer keeps these.'; }
      else {
        farkleKeep(S);
        const total = S.total[1] + S.pot;
        const bank = S.final ? total > S.total[0] : total >= 10000 || S.pot >= (S.left <= 2 ? 300 : S.left === 3 ? 500 : 1000);
        bank ? farklePass(S, true) : farkleRoll(S);
      }
    }, 900);
  }
};

/* ---------- Solitaire (Klondike) ---------- */
const lowRank = c => (rank(c) + 1) % 13; // A=0
const onTableau = (c, col) => col.length ? (() => { const t = col[col.length - 1]; return t.up && isRed(t.c) !== isRed(c) && lowRank(t.c) === lowRank(c) + 1; })() : lowRank(c) === 12;
const onFoundation = (c, f) => f.length ? suit(f[f.length - 1]) === suit(c) && lowRank(c) === lowRank(f[f.length - 1]) + 1 : lowRank(c) === 0;
const solSnap = S => JSON.stringify({ stock: S.stock, waste: S.waste, found: S.found, cols: S.cols });
function solMove(S, from, to) { // from: {p:'waste'|'found'|'col', i, at}; to: {p:'found'|'col', i}
  const cards = from.p === 'waste' ? S.waste.slice(-1) : from.p === 'found' ? S.found[from.i].slice(-1) : S.cols[from.i].slice(from.at).map(x => x.c);
  if (!cards.length) return false;
  const ok = to.p === 'found' ? cards.length === 1 && from.p !== 'found' && onFoundation(cards[0], S.found[to.i])
    : !(from.p === 'col' && from.i === to.i) && onTableau(cards[0], S.cols[to.i]);
  if (!ok) return false;
  S.hist.push(solSnap(S)); if (S.hist.length > 200) S.hist.shift();
  if (from.p === 'waste') S.waste.pop();
  else if (from.p === 'found') S.found[from.i].pop();
  else { S.cols[from.i].splice(from.at); const t = S.cols[from.i][S.cols[from.i].length - 1]; if (t) t.up = true; }
  if (to.p === 'found') S.found[to.i].push(cards[0]); else S.cols[to.i].push(...cards.map(c => ({ c, up: true })));
  S.moves++; S.sel = null;
  return true;
}
function solDraw(S) {
  if (!S.stock.length && !S.waste.length) return;
  S.hist.push(solSnap(S)); S.sel = null;
  if (S.stock.length) S.waste.push(...S.stock.splice(-S.draw).reverse());
  else { S.stock = S.waste.reverse(); S.waste = []; }
  S.moves++;
}
const solHome = (S, from) => [0,1,2,3].some(i => solMove(S, from, { p: 'found', i }));
Games.solitaire = {
  name: 'Solitaire', icon: '♣', colour: '#1f5c4d', blurb: 'Classic patience, with undo.',
  rules: 'Build the four top piles from Ace to King by suit. In the columns, stack downwards in alternating colours; only a King fills an empty column. Tap a card, then tap where it goes. Tap the selected card again to send it to a top pile.',
  init(opts, prev) {
    const d = deck();
    const cols = Array.from({ length: 7 }, (_, i) => d.splice(0, i + 1).map((c, j) => ({ c, up: j === i })));
    return { cols, stock: d, waste: [], found: [[],[],[],[]], sel: null, hist: [], moves: 0, draw: opts?.draw || prev?.draw || 1 };
  },
  render(root, S) {
    const same = (a, b) => a && a.p === b.p && a.i === b.i && a.at === b.at;
    const tap = (src, dest) => () => {
      if (S.sel && same(S.sel, src || {})) { if (!solHome(S, S.sel)) S.sel = null; }
      else if (S.sel && dest && solMove(S, S.sel, dest)) {}
      else S.sel = src;
      App.draw();
    };
    const won = S.found.every(f => f.length === 13);
    const canFinish = !won && !S.stock.length && !S.waste.length && S.cols.every(c => c.every(x => x.up));
    const top = [
      S.stock.length ? cardEl(0, { down: true, on: () => { solDraw(S); App.draw(); }, name: 'stock' }) : cardEl(null, { text: '↻', name: 'turn waste over', on: () => { solDraw(S); App.draw(); } }),
      S.waste.length ? cardEl(S.waste[S.waste.length - 1], { cls: S.sel?.p === 'waste' ? 'sel' : '', on: tap({ p: 'waste' }) }) : cardEl(null),
      h('div'),
      ...S.found.map((f, i) => f.length
        ? cardEl(f[f.length - 1], { cls: same(S.sel, { p: 'found', i }) ? 'sel' : '', on: tap({ p: 'found', i }, { p: 'found', i }) })
        : cardEl(null, { text: 'A', name: 'ace pile', on: tap(null, { p: 'found', i }) }))];
    const cols = S.cols.map((col, i) => h('div', { className: 'col' },
      col.length ? col.map((x, at) => !x.up ? cardEl(x.c, { down: true }) :
        cardEl(x.c, { cls: S.sel?.p === 'col' && S.sel.i === i && at >= S.sel.at ? 'sel' : '', on: tap({ p: 'col', i, at }, { p: 'col', i }) }))
        : cardEl(null, { text: 'K', name: 'empty column', on: tap(null, { p: 'col', i }) })));
    root.append(h('div', { className: 'felt' },
      h('div', { className: 'msg' }, won ? `Solved in ${S.moves} moves!` : `${S.moves} moves`),
      h('div', { className: 'sol' }, top), h('div', { style: 'height:10px' }), h('div', { className: 'sol' }, cols),
      h('div', { className: 'row' },
        btn('Undo', () => { Object.assign(S, JSON.parse(S.hist.pop())); S.sel = null; App.draw(); }, 'ghost', !S.hist.length),
        btn(S.draw === 1 ? 'Draw 1' : 'Draw 3', () => { S.draw = S.draw === 1 ? 3 : 1; App.draw(); }, 'ghost'),
        canFinish ? btn('Finish', () => {
          for (let moved = true; moved;) { moved = false; S.cols.forEach((c, i) => { if (c.length && solHome(S, { p: 'col', i, at: c.length - 1 })) moved = true; }); }
          App.draw();
        }) : null)));
  }
};

/* ---------- Sudoku ---------- */
const PEERS = Array.from({ length: 81 }, (_, i) => Array.from({ length: 81 }, (_, j) => j).filter(j => j !== i &&
  (j % 9 === i % 9 || (j / 9 | 0) === (i / 9 | 0) || ((j / 27 | 0) === (i / 27 | 0) && (j % 9 / 3 | 0) === (i % 9 / 3 | 0)))));
// count solutions up to 2; fills the first one found into out
function solve(g, out, random) {
  let best = -1, opts = null;
  for (let i = 0; i < 81; i++) if (!g[i]) {
    const used = new Set(PEERS[i].map(j => g[j]));
    const o = [1,2,3,4,5,6,7,8,9].filter(v => !used.has(v));
    if (!opts || o.length < opts.length) { best = i; opts = o; if (o.length < 2) break; }
  }
  if (best < 0) { if (out && !out.length) out.push(...g); return 1; }
  let n = 0;
  for (const v of random ? shuffle(opts) : opts) {
    g[best] = v; n += solve(g, out, random); g[best] = 0;
    if (n > (random ? 0 : 1)) break;
  }
  return n;
}
function sudokuMake(clues) {
  const full = []; solve(Array(81).fill(0), full, true);
  const g = [...full]; let left = 81;
  for (const i of shuffle([...Array(81).keys()])) {
    if (left <= clues) break;
    const keep = g[i]; g[i] = 0;
    if (solve([...g], null, false) !== 1) g[i] = keep; else left--;
  }
  return { given: g, full };
}
const LEVELS = { Easy: 40, Medium: 32, Hard: 26 };
Games.sudoku = {
  name: 'Sudoku', icon: '▦', colour: '#c0563b', blurb: 'Fresh puzzles, pencil notes, hints.',
  rules: 'Fill every row, column and 3×3 box with 1 to 9. Tap a square, then a number. Turn Notes on to pencil in candidates. Numbers that clash with the solution show in red.',
  init(opts, prev) {
    const level = opts?.level || prev?.level || 'Easy';
    const { given, full } = sudokuMake(LEVELS[level]);
    return { level, given, full, g: [...given], notes: Array.from({ length: 81 }, () => []), sel: null, pencil: false };
  },
  render(root, S) {
    const won = S.g.every((v, i) => v === S.full[i]);
    const put = v => {
      const i = S.sel;
      if (i === null || S.given[i] || won) return;
      if (S.pencil && v) { if (S.g[i]) return; const k = S.notes[i].indexOf(v); k >= 0 ? S.notes[i].splice(k, 1) : S.notes[i].push(v); }
      else { S.g[i] = v; S.notes[i] = []; if (v === S.full[i]) PEERS[i].forEach(j => S.notes[j] = S.notes[j].filter(x => x !== v)); }
      App.draw();
    };
    App.key = k => { if (/^[1-9]$/.test(k)) put(+k); else if (k === 'Backspace' || k === '0') put(0); };
    root.append(h('div', { className: 'row' }, Object.keys(LEVELS).map(n => btn(n, () => App.restart({ level: n }), S.level === n ? '' : 'ghost'))));
    root.append(h('div', { className: 'msg' }, won ? 'Solved. Well done!' : `${S.level} puzzle`));
    root.append(h('div', { className: 'sud' }, S.g.map((v, i) => h('button', { type: 'button',
      className: ['cell', S.given[i] ? 'given' : '', v && v !== S.full[i] ? 'bad' : '', S.sel === i ? 'sel' : S.sel !== null && PEERS[S.sel].includes(i) ? 'peer' : ''].join(' '),
      ariaLabel: `row ${(i / 9 | 0) + 1} column ${i % 9 + 1} ${v || 'empty'}`, on: () => { S.sel = i; App.draw(); } },
      v || (S.notes[i].length ? h('small', {}, [1,2,3,4,5,6,7,8,9].map(n => h('span', {}, S.notes[i].includes(n) ? n : '\u00a0'))) : '')))));
    root.append(h('div', { className: 'row' }, [1,2,3,4,5,6,7,8,9].map(v => btn(String(v), () => put(v), 'ghost'))));
    root.append(h('div', { className: 'row' },
      btn('Erase', () => put(0), 'ghost'),
      btn(S.pencil ? 'Notes: on' : 'Notes: off', () => { S.pencil = !S.pencil; App.draw(); }, S.pencil ? '' : 'ghost'),
      btn('Hint', () => {
        const i = S.sel !== null && S.g[S.sel] !== S.full[S.sel] ? S.sel : S.g.findIndex((v, j) => v !== S.full[j]);
        if (i >= 0) { S.sel = i; S.pencil = false; S.g[i] = S.full[i]; S.notes[i] = []; App.draw(); }
      }, 'ghost', won)));
  }
};
document.addEventListener('keydown', e => { if (App.id === 'sudoku' && App.key) App.key(e.key); });
