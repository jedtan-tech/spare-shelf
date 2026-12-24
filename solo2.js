const dieEl = (v, sel, on) => h(on ? 'button' : 'div', { type: 'button', className: 'die' + (sel ? ' sel' : ''), ariaLabel: `die ${v}`, on: on || null },
  Array.from({ length: 9 }, (_, p) => PIPS[v].includes(p) ? h('i') : h('span')));

/* ---------- Yacht ---------- */
(() => {
  const CATS = ['Ones','Twos','Threes','Fours','Fives','Sixes','3 of a kind','4 of a kind','Full house','Small straight','Large straight','Five of a kind','Chance'];
  function score(d, k) {
    const n = [0,0,0,0,0,0,0]; d.forEach(x => n[x]++);
    const sum = d.reduce((a, b) => a + b, 0), max = Math.max(...n), run = n.slice(1).map(x => x ? '1' : '0').join('');
    if (k < 6) return n[k+1] * (k+1);
    return [max >= 3 ? sum : 0, max >= 4 ? sum : 0, n.includes(3) && n.includes(2) || max === 5 ? 25 : 0, run.includes('1111') ? 30 : 0, run.includes('11111') ? 40 : 0, max === 5 ? 50 : 0, sum][k-6];
  }
  const upper = card => card.slice(0, 6).reduce((a, x) => a + (x || 0), 0);
  const total = card => card.reduce((a, x) => a + (x || 0), 0) + (upper(card) >= 63 ? 35 : 0);
  // how good is taking category k with these dice, compared with what it usually yields
  const PAR = [2, 5, 8, 11, 14, 17, 18, 10, 14, 20, 18, 8, 22];
  const worth = (d, card) => Math.max(...CATS.map((_, k) => card[k] === null ? score(d, k) - PAR[k] + (k < 6 ? (score(d, k) - 3 * (k+1)) * 1.2 : 0) : -999));
  const pickCat = (d, card) => CATS.map((_, k) => k).filter(k => card[k] === null).sort((a, b) => (score(d, b) - PAR[b] + (b < 6 ? (score(d, b) - 3*(b+1)) * 1.2 : 0)) - (score(d, a) - PAR[a] + (a < 6 ? (score(d, a) - 3*(a+1)) * 1.2 : 0)))[0];
  function holds(d, card) {
    let best = 0, top = -1e9;
    for (let mask = 0; mask < 32; mask++) {
      let sum = 0; const trials = mask === 31 ? 1 : 250;
      for (let t = 0; t < trials; t++) sum += worth(d.map((x, i) => mask >> i & 1 ? x : 1 + rnd(6)), card);
      if (sum / trials > top) { top = sum / trials; best = mask; }
    }
    return d.map((_, i) => !!(best >> i & 1));
  }
  const roll = S => { S.dice = S.dice.map((x, i) => S.held[i] ? x : 1 + rnd(6)); S.rolls++; };
  function take(S, k) {
    const p = S.turn; S.cards[p][k] = score(S.dice, k);
    S.msg = `${p ? 'Computer' : 'You'} scored ${S.cards[p][k]} in ${CATS[k]}.`;
    S.turn = 1 - p; S.rolls = 0; S.held = [false,false,false,false,false];
    if (S.cards.every(c => c.every(x => x !== null))) {
      S.over = true; const a = total(S.cards[0]), b = total(S.cards[1]);
      S.msg = a > b ? `You win, ${a} to ${b}!` : a < b ? `The computer wins, ${b} to ${a}.` : `A tie on ${a}.`;
    }
  }
  Games.yacht = {
    cat: 'Dice and solo', name: 'Yacht', icon: '⚅', colour: '#1f6f8b', blurb: 'Fill your scoresheet with five dice.', score, total,
    rules: 'Roll up to three times a turn, tapping dice to hold them, then put the result in one empty box. Each box is used once. Score 63 or more in the number boxes for a 35 bonus. Highest total after 13 turns wins.',
    init() { return { cards: [Array(13).fill(null), Array(13).fill(null)], dice: [1,2,3,4,5], held: [false,false,false,false,false], rolls: 0, turn: 0, over: false, msg: 'Your turn. Roll the dice.' }; },
    render(root, S) {
      const mine = S.turn === 0 && !S.over;
      root.append(h('div', { className: 'felt' },
        h('div', { className: 'table' }, S.dice.map((x, i) => dieEl(x, S.held[i], () => { if (mine && S.rolls) { S.held[i] = !S.held[i]; App.draw(); } }))),
        h('div', { className: 'msg' }, S.msg),
        h('div', { className: 'row' }, S.over ? btn('Play again', () => App.restart()) : btn(`Roll (${3 - S.rolls} left)`, () => { roll(S); S.msg = 'Hold dice, roll again, or pick a box.'; App.draw(); }, '', !mine || S.rolls >= 3))));
      const cell = (p, k) => S.cards[p][k] !== null ? String(S.cards[p][k]) :
        p === 0 && mine && S.rolls ? btn(String(score(S.dice, k)), () => { take(S, k); App.draw(); }, 'ghost') : '';
      root.append(h('table', { className: 'sheet' },
        h('tr', {}, h('th', {}, ''), h('th', {}, 'You'), h('th', {}, 'CPU')),
        CATS.map((n, k) => h('tr', {}, h('td', {}, n), h('td', {}, cell(0, k)), h('td', {}, cell(1, k)))),
        h('tr', {}, h('th', {}, 'Total'), h('th', {}, String(total(S.cards[0]))), h('th', {}, String(total(S.cards[1]))))));
    },
    tick(S) {
      if (S.turn !== 1 || S.over) return;
      App.later(() => {
        if (!S.rolls) { roll(S); S.msg = 'Computer is rolling…'; return; }
        if (S.rolls < 3) { S.held = holds(S.dice, S.cards[1]); if (!S.held.every(Boolean)) return roll(S); }
        take(S, pickCat(S.dice, S.cards[1]));
      }, 900);
    }
  };
})();

/* ---------- Liar's Dice ---------- */
(() => {
  const count = (S, f) => S.dice.flat().filter(x => x === f || (f !== 1 && x === 1)).length;
  const higher = (n, f, bid) => !bid || n > bid.n || (n === bid.n && f > bid.f);
  function roll(S) { S.dice = S.left.map(n => Array.from({ length: n }, () => 1 + rnd(6)).sort()); S.bid = null; S.reveal = false; }
  function chance(S, bid) { // probability the bid holds, from the computer's view
    const have = S.dice[1].filter(x => x === bid.f || (bid.f !== 1 && x === 1)).length;
    const n = S.left[0], p = bid.f === 1 ? 1/6 : 1/3; let need = bid.n - have, total = 0;
    if (need <= 0) return 1;
    for (let k = need; k <= n; k++) { let c = 1; for (let i = 0; i < k; i++) c = c * (n - i) / (i + 1); total += c * p**k * (1-p)**(n-k); }
    return total;
  }
  function call(S) {
    const liar = S.turn, bidder = 1 - liar, n = count(S, S.bid.f), good = n >= S.bid.n, loser = good ? liar : bidder;
    S.left[loser]--; S.reveal = true; S.turn = loser;
    S.msg = `${liar ? 'Computer' : 'You'} called it. There were ${n}. ${loser ? 'Computer loses' : 'You lose'} a die.`;
    if (!S.left[loser]) { S.over = true; S.msg += loser ? ' You win!' : ' The computer wins.'; }
  }
  const make = (S, n, f) => { S.bid = { n, f }; S.msg = `${S.turn ? 'Computer bids' : 'You bid'} ${n} × ${f}${n > 1 ? 's' : ''}.`; S.turn = 1 - S.turn; };
  function bot(S) {
    const options = [];
    for (let n = 1; n <= S.left[0] + S.left[1]; n++) for (let f = 2; f <= 6; f++) if (higher(n, f, S.bid)) options.push({ n, f, p: chance(S, { n, f }) });
    const safe = options.filter(o => o.p >= .55).sort((a, b) => a.n - b.n || b.p - a.p);
    if (S.bid && (chance(S, S.bid) < .35 || (!safe.length && chance(S, S.bid) < .6) || !options.length)) return call(S);
    const pick = safe.length ? safe[rnd(Math.min(3, safe.length))] : options.sort((a, b) => b.p - a.p)[0];
    make(S, pick.n, pick.f);
  }
  Games.liars = {
    cat: 'Dice and solo', name: "Liar's Dice", icon: '⚂', colour: '#5a3d8a', blurb: 'Bluff the computer.', chance,
    rules: 'Each side rolls in secret. Bid how many dice of a face are on the table in total; 1s are wild. Each bid must raise the number, or keep it and raise the face. Call Liar to check: whoever was wrong loses a die. Lose them all and you are out.',
    init() { const S = { left: [5, 5], turn: 0, over: false, qty: 2, face: 2, msg: 'Make the first bid.' }; roll(S); return S; },
    render(root, S) {
      const mine = S.turn === 0 && !S.over && !S.reveal;
      if (mine && !higher(S.qty, S.face, S.bid)) { S.qty = S.bid.n + (S.face <= S.bid.f ? 1 : 0); }
      const max = S.left[0] + S.left[1];
      const step = (label, d) => btn(label, () => { S.qty = Math.min(max, Math.max(1, S.qty + d)); App.draw(); }, 'ghost');
      root.append(h('div', { className: 'felt' },
        h('div', { className: 'mute' }, `Computer: ${S.left[1]} dice`),
        h('div', { className: 'table' }, S.dice[1].map(x => S.reveal ? dieEl(x) : h('div', { className: 'die hidden' }, '?'))),
        h('div', { className: 'msg' }, S.msg),
        h('div', { className: 'mute' }, 'Your dice'),
        h('div', { className: 'table' }, S.dice[0].map(x => dieEl(x))),
        mine ? [h('div', { className: 'row' }, step('−', -1), h('b', {}, `${S.qty} ×`), step('+', 1), [2,3,4,5,6].map(f => btn(String(f), () => { S.face = f; App.draw(); }, S.face === f ? '' : 'ghost'))),
          h('div', { className: 'row' }, btn(`Bid ${S.qty} × ${S.face}`, () => { make(S, S.qty, S.face); App.draw(); }, '', !higher(S.qty, S.face, S.bid) || S.qty > max),
            btn('Liar!', () => { call(S); App.draw(); }, 'ghost', !S.bid))] : null,
        h('div', { className: 'row' }, S.over ? btn('Play again', () => App.restart()) : S.reveal ? btn('Next round', () => { roll(S); S.qty = 2; S.face = 2; S.msg = S.turn ? 'Computer starts.' : 'You start.'; App.draw(); }) : null)));
    },
    tick(S) { if (S.turn === 1 && !S.over && !S.reveal) App.later(() => bot(S), 1000); }
  };
})();

/* ---------- Mole Patch (find the moles from the number clues) ---------- */
(() => {
  const SIZES = { Easy: [8, 8, 8], Medium: [9, 11, 15], Hard: [10, 14, 28] }; // width, height, moles
  const around = (S, i) => { const r = i / S.w | 0, c = i % S.w, out = []; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if ((a || b) && r+a >= 0 && r+a < S.h && c+b >= 0 && c+b < S.w) out.push((r+a)*S.w + c+b); return out; };
  const clue = (S, i) => around(S, i).filter(j => S.moles.includes(j)).length;
  function dig(S, i) {
    if (S.over || S.flags.includes(i) || S.open.includes(i)) return;
    if (!S.moles.length) { const safe = [i, ...around(S, i)]; S.moles = shuffle([...Array(S.w*S.h).keys()].filter(j => !safe.includes(j))).slice(0, S.count); }
    if (S.moles.includes(i)) { S.over = 'You woke a mole. Try again.'; return; }
    const queue = [i];
    while (queue.length) { const j = queue.pop(); if (S.open.includes(j)) continue; S.open.push(j); S.flags = S.flags.filter(x => x !== j); if (!clue(S, j)) queue.push(...around(S, j)); }
    if (S.open.length === S.w*S.h - S.count) S.over = 'Patch cleared. You win!';
  }
  Games.moles = {
    cat: 'Dice and solo', name: 'Mole Patch', icon: '❋', colour: '#5d7a2a', blurb: 'Dig the lawn, leave the moles asleep.', dig,
    rules: 'Each number says how many of the neighbouring squares hide a sleeping mole. Dig every other square. Switch to Flag mode to mark a suspect. Your first dig is always safe.',
    init(o, prev) { const level = o?.level || prev?.level || 'Easy', [w, ht, count] = SIZES[level]; return { level, w, h: ht, count, moles: [], open: [], flags: [], over: '', flag: false }; },
    render(root, S) {
      root.append(h('div', { className: 'row' }, Object.keys(SIZES).map(n => btn(n, () => App.restart({ level: n }), S.level === n ? '' : 'ghost'))), msgEl(S.over || `${S.count - S.flags.length} moles to find`));
      const grid = h('div', { className: 'lawn' }, [...Array(S.w*S.h).keys()].map(i => {
        const open = S.open.includes(i), mole = S.over && S.moles.includes(i), n = open ? clue(S, i) : 0;
        return h('button', { type: 'button', className: `turf ${open ? 'dug' : ''} n${n}`, ariaLabel: `square ${i} ${open ? 'dug ' + n : ''}`, on: () => {
          if (S.over || open) return;
          if (S.flag) { const k = S.flags.indexOf(i); k >= 0 ? S.flags.splice(k, 1) : S.flags.push(i); } else dig(S, i);
          App.draw();
        } }, mole ? '🐾' : S.flags.includes(i) ? '⚑' : n ? String(n) : '');
      }));
      grid.style.gridTemplateColumns = `repeat(${S.w},1fr)`;
      root.append(grid, h('div', { className: 'row' }, btn(S.flag ? 'Mode: flag ⚑' : 'Mode: dig', () => { S.flag = !S.flag; App.draw(); }, S.flag ? '' : 'ghost'), S.over ? btn('Play again', () => App.restart()) : null));
    }
  };
})();

/* ---------- Nonograms ---------- */
(() => {
  const clues = line => { const out = []; let n = 0; for (const x of line) { if (x === 1) n++; else if (n) { out.push(n); n = 0; } } if (n) out.push(n); return out; };
  // cells known from one line: line has 1 filled, 0 empty, -1 unknown
  function solveLine(line, cl) {
    const can1 = Array(line.length).fill(false), can0 = Array(line.length).fill(false), memo = new Map();
    function go(i, k) {
      const key = i * 100 + k; if (memo.has(key)) return memo.get(key);
      let ok = false;
      if (i >= line.length) ok = k === cl.length;
      else {
        if (line[i] !== 1 && go(i + 1, k)) { can0[i] = true; ok = true; }
        if (k < cl.length) {
          const end = i + cl[k];
          if (end <= line.length && line.slice(i, end).every(x => x !== 0) && line[end] !== 1 && go(Math.min(end + 1, line.length), k + 1)) {
            for (let j = i; j < end; j++) can1[j] = true; if (end < line.length) can0[end] = true; ok = true;
          }
        }
      }
      memo.set(key, ok); return ok;
    }
    go(0, 0);
    return line.map((x, i) => can1[i] && !can0[i] ? 1 : can0[i] && !can1[i] ? 0 : -1);
  }
  function solvable(n, rows, cols) {
    const g = Array(n*n).fill(-1);
    for (let changed = true; changed;) {
      changed = false;
      for (let k = 0; k < 2*n; k++) {
        const idx = [...Array(n).keys()].map(j => k < n ? k*n + j : j*n + k - n);
        solveLine(idx.map(i => g[i]), k < n ? rows[k] : cols[k - n]).forEach((v, j) => { if (v !== -1 && g[idx[j]] !== v) { g[idx[j]] = v; changed = true; } });
      }
    }
    return !g.includes(-1);
  }
  function make(n) {
    for (;;) {
      const g = Array.from({ length: n*n }, () => Math.random() < .58 ? 1 : 0);
      const rows = [...Array(n).keys()].map(r => clues(g.slice(r*n, r*n+n))), cols = [...Array(n).keys()].map(c => clues(g.filter((_, i) => i % n === c)));
      if (solvable(n, rows, cols)) return { rows, cols };
    }
  }
  const SIZES = { '5×5': 5, '8×8': 8, '10×10': 10 };
  Games.nonogram = {
    cat: 'Dice and solo', name: 'Nonograms', icon: '▚', colour: '#44546a', blurb: 'Paint by numbers. Fresh every time.', make, solvable,
    rules: 'The numbers give the lengths of the filled blocks in each row and column, in order, with at least one gap between blocks. Tap a square to fill it, again to cross it out, again to clear. Every puzzle can be solved by logic.',
    init(o, prev) { const level = o?.level || prev?.level || '8×8', n = SIZES[level]; return { level, n, ...make(n), g: Array(n*n).fill(0) }; },
    render(root, S) {
      const n = S.n, line = idx => clues(idx.map(i => S.g[i] === 1 ? 1 : 0)).join();
      const rowIdx = r => [...Array(n).keys()].map(c => r*n+c), colIdx = c => [...Array(n).keys()].map(r => r*n+c);
      const won = [...Array(n).keys()].every(k => line(rowIdx(k)) === S.rows[k].join() && line(colIdx(k)) === S.cols[k].join());
      root.append(h('div', { className: 'row' }, Object.keys(SIZES).map(k => btn(k, () => App.restart({ level: k }), S.level === k ? '' : 'ghost'))), msgEl(won ? 'Solved. Well done!' : 'Tap to fill, tap again to cross.'));
      const cells = [h('div')];
      for (let c = 0; c < n; c++) cells.push(h('div', { className: 'clue top' + (line(colIdx(c)) === S.cols[c].join() ? ' done' : '') }, (S.cols[c].length ? S.cols[c] : [0]).map(x => h('span', {}, String(x)))));
      for (let r = 0; r < n; r++) {
        cells.push(h('div', { className: 'clue' + (line(rowIdx(r)) === S.rows[r].join() ? ' done' : '') }, (S.rows[r].length ? S.rows[r] : [0]).join(' ')));
        for (let c = 0; c < n; c++) { const i = r*n+c;
          cells.push(h('button', { type: 'button', className: 'nono' + (S.g[i] === 1 ? ' on' : ''), ariaLabel: `row ${r+1} column ${c+1}`, on: () => { if (!won) { S.g[i] = (S.g[i] + 1) % 3; App.draw(); } } }, S.g[i] === 2 ? '×' : '')); }
      }
      const grid = h('div', { className: 'nonogrid' }, cells); grid.style.gridTemplateColumns = `minmax(52px,1.8fr) repeat(${n},1fr)`;
      root.append(grid);
    }
  };
})();

/* ---------- Book Stack (merge matching volumes) ---------- */
(() => {
  const N = 5, GOAL = 11; // A=1 ... K=11
  const LET = '.ABCDEFGHIJKLMNOPQRSTUVWXY';
  const DIRS = { up: [0, -1], down: [1, 1], left: [2, -1], right: [3, 1] };
  function lines(dir) { // cell indexes, listed from the side books slide towards
    return [...Array(N).keys()].map(k => [...Array(N).keys()].map(j => dir === 'up' ? j*N+k : dir === 'down' ? (N-1-j)*N+k : dir === 'left' ? k*N+j : k*N+N-1-j));
  }
  function slide(g, dir) {
    const out = [...g]; let moved = false, gain = 0;
    for (const l of lines(dir)) {
      const v = l.map(i => g[i]).filter(Boolean), r = [];
      for (let i = 0; i < v.length; i++) { if (v[i] === v[i+1]) { r.push(v[i] + 1); gain += 2 ** v[i]; i++; } else r.push(v[i]); }
      l.forEach((cell, i) => { if (out[cell] !== (r[i] || 0)) moved = true; out[cell] = r[i] || 0; });
    }
    return { g: out, moved, gain };
  }
  const add = g => { const free = g.map((x, i) => x ? -1 : i).filter(i => i >= 0); if (free.length) g[free[rnd(free.length)]] = Math.random() < .88 ? 1 : 2; };
  const stuck = g => ['up','down','left','right'].every(d => !slide(g, d).moved);
  function move(S, dir) {
    const r = slide(S.g, dir); if (!r.moved) return;
    S.g = r.g; S.score += r.gain; add(S.g);
    App.draw();
  }
  Games.stack = {
    cat: 'Dice and solo', name: 'Book Stack', icon: '≣', colour: '#8b4a62', blurb: 'Merge matching volumes up to K.', slide,
    rules: 'Swipe or use the arrows to push every book one way. Two of the same letter merge into the next volume: A + A makes B. Make volume K to win. The game ends when nothing can move.',
    init() { const g = Array(N*N).fill(0); add(g); add(g); add(g); return { g, score: 0 }; },
    render(root, S) {
      App.swipe = d => move(S, d);
      const won = Math.max(...S.g) >= GOAL;
      root.append(msgEl(won ? `Volume K reached! Score ${S.score}` : stuck(S.g) ? `The shelf is full. Score ${S.score}` : `Score ${S.score}`));
      const board = h('div', { className: 'books' }, S.g.map(x => h('div', { className: 'book v' + Math.min(x, 11) }, x ? LET[x] : '')));
      let from = null;
      board.addEventListener('pointerdown', e => from = [e.clientX, e.clientY]);
      board.addEventListener('pointerup', e => {
        if (!from) return; const dx = e.clientX - from[0], dy = e.clientY - from[1]; from = null;
        if (Math.max(Math.abs(dx), Math.abs(dy)) > 25) move(S, Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
      });
      root.append(board, h('div', { className: 'row' }, [['←','left'],['↑','up'],['↓','down'],['→','right']].map(([t, d]) => btn(t, () => move(S, d), 'ghost'))));
    }
  };
})();
document.addEventListener('keydown', e => { if (App.id === 'stack' && /^Arrow/.test(e.key)) { e.preventDefault(); App.swipe(e.key.slice(5).toLowerCase()); } });
