// Card ids 0..51: suit = floor(id/13) (0 clubs,1 diamonds,2 spades,3 hearts), rank index 0..12 = 2..A
const SUITS = ['♣', '♦', '♠', '♥'], RANKS = ['2','3','4','5','6','7','8','9','10','J','Q','K','A'];
const suit = c => Math.floor(c / 13), rank = c => c % 13;
const isRed = c => suit(c) === 1 || suit(c) === 3;
const deck = () => shuffle([...Array(52).keys()]);
const label = c => RANKS[rank(c)] + SUITS[suit(c)];
function cardEl(c, o = {}) {
  if (c === null) return h('button', { className: 'card empty', type: 'button', on: o.on, ariaLabel: o.name || 'empty pile' }, o.text || '');
  if (o.down) return h('button', { className: 'card back', type: 'button', on: o.on, ariaLabel: o.name || 'face-down card' });
  return h('button', { className: `card ${isRed(c) ? 'red' : ''} ${o.cls || ''}`, type: 'button', on: o.on, ariaLabel: label(c) },
    h('span', {}, RANKS[rank(c)], h('br'), SUITS[suit(c)]), h('small', {}, SUITS[suit(c)]));
}
const seatRow = (S, info) => h('div', { className: 'seats' }, [1, 2, 3].map(p =>
  h('div', { className: 'seat' + (S.turn === p ? ' on' : '') }, h('b', {}, ['You','West','North','East'][p]), h('br'), info(p))));
const NAMES = ['You', 'West', 'North', 'East'];

/* ---------- Hearts ---------- */
const HQ = 2 * 13 + 10; // queen of spades
const points = c => suit(c) === 3 ? 1 : c === HQ ? 13 : 0;
function heartsDeal(S) {
  const d = deck();
  S.hands = [0,1,2,3].map(p => d.slice(p * 13, p * 13 + 13).sort((a, b) => a - b));
  S.taken = [0,0,0,0]; S.trick = []; S.broken = false; S.tricks = 0; S.sel = [];
  S.dir = [1, 3, 2, 0][S.round % 4];
  S.phase = S.dir ? 'pass' : 'play';
  S.msg = S.dir ? `Choose 3 cards to pass ${['', 'left', 'across', 'right'][S.dir]}.` : 'No passing this round.';
  if (!S.dir) S.turn = S.hands.findIndex(x => x.includes(0));
}
function heartsLegal(S, p) {
  const hand = S.hands[p];
  if (!S.trick.length) {
    if (S.tricks === 0) return hand.filter(c => c === 0);
    const non = hand.filter(c => suit(c) !== 3);
    return S.broken || !non.length ? hand : non;
  }
  const lead = suit(S.trick[0].c), follow = hand.filter(c => suit(c) === lead);
  if (follow.length) return follow;
  if (S.tricks === 0) { const safe = hand.filter(c => !points(c)); if (safe.length) return safe; }
  return hand;
}
const danger = c => c === HQ ? 100 : suit(c) === 2 && rank(c) > 10 ? 60 + rank(c) : suit(c) === 3 ? 30 + rank(c) : rank(c);
function heartsBot(S, p) {
  const legal = heartsLegal(S, p), low = [...legal].sort((a, b) => rank(a) - rank(b));
  if (!S.trick.length) return low.find(c => !(suit(c) === 2 && rank(c) >= 10)) ?? low[0];
  const lead = suit(S.trick[0].c);
  if (suit(legal[0]) !== lead) return [...legal].sort((a, b) => danger(b) - danger(a))[0];
  const top = Math.max(...S.trick.filter(t => suit(t.c) === lead).map(t => rank(t.c)));
  const under = low.filter(c => rank(c) < top);
  if (under.includes(HQ)) return HQ;
  if (under.length) return under[under.length - 1];
  const safe = low.filter(c => c !== HQ);
  if (S.trick.length === 3 && safe.length && !S.trick.some(t => points(t.c))) return safe[safe.length - 1];
  return safe[0] ?? low[0];
}
function heartsPlay(S, p, c) {
  S.hands[p].splice(S.hands[p].indexOf(c), 1);
  S.trick.push({ p, c });
  if (suit(c) === 3) S.broken = true;
  S.turn = (p + 1) % 4;
  if (S.trick.length === 4) { S.phase = 'collect'; S.turn = -1; } else S.msg = '';
}
function heartsCollect(S) {
  const lead = suit(S.trick[0].c);
  const win = S.trick.filter(t => suit(t.c) === lead).sort((a, b) => rank(b.c) - rank(a.c))[0].p;
  S.taken[win] += S.trick.reduce((n, t) => n + points(t.c), 0);
  S.trick = []; S.tricks++; S.turn = win; S.phase = 'play'; S.msg = `${NAMES[win]} took the trick.`;
  if (S.tricks < 13) return;
  const moon = S.taken.indexOf(26);
  const add = moon >= 0 ? S.taken.map((_, i) => i === moon ? 0 : 26) : S.taken;
  S.score = S.score.map((s, i) => s + add[i]);
  S.phase = 'over'; S.turn = -1;
  const best = Math.min(...S.score);
  S.done = Math.max(...S.score) >= 100;
  S.msg = (moon >= 0 ? `${NAMES[moon]} shot the moon! ` : 'Round over. ') +
    (S.done ? `Game over: ${NAMES.filter((_, i) => S.score[i] === best).join(' & ')} won.` : '');
}
Games.hearts = {
  name: 'Hearts', icon: '♥', colour: '#b8322a', blurb: 'Dodge the points. 3 computer players.',
  rules: 'Follow the suit that was led if you can. Each heart is 1 point and the queen of spades is 13. Lowest total wins when someone reaches 100. Take all 26 points in a round and everyone else gets them instead. The 2 of clubs leads first.',
  init() { const S = { score: [0,0,0,0], round: 0 }; heartsDeal(S); return S; },
  render(root, S) {
    const legal = S.phase === 'play' && S.turn === 0 ? heartsLegal(S, 0) : [];
    const click = c => () => {
      if (S.phase === 'pass') {
        const i = S.sel.indexOf(c);
        if (i >= 0) S.sel.splice(i, 1); else if (S.sel.length < 3) S.sel.push(c);
        App.draw();
      } else if (legal.includes(c)) { heartsPlay(S, 0, c); App.draw(); }
    };
    const felt = h('div', { className: 'felt' },
      seatRow(S, p => `${S.score[p]} pts · ${S.taken[p]} this round`),
      h('div', { className: 'table' }, S.trick.map(t => h('div', { className: 'played' }, cardEl(t.c), h('div', {}, NAMES[t.p])))),
      h('div', { className: 'msg' }, S.msg || (S.turn === 0 ? 'Your turn.' : '')),
      h('div', { className: 'mute' }, `You: ${S.score[0]} pts · ${S.taken[0]} this round`),
      h('div', { className: 'hand' }, S.hands[0].map(c => cardEl(c, { on: click(c), cls: S.sel.includes(c) ? 'sel' : legal.length && !legal.includes(c) ? 'dim' : '' }))));
    if (S.phase === 'pass') felt.append(h('div', { className: 'row' }, btn('Pass cards', () => {
      const give = [S.sel, ...[1,2,3].map(p => [...S.hands[p]].sort((a, b) => danger(b) - danger(a)).slice(0, 3))];
      S.hands = S.hands.map((x, p) => x.filter(c => !give[p].includes(c)));
      give.forEach((g, p) => S.hands[(p + S.dir) % 4].push(...g));
      S.hands.forEach(x => x.sort((a, b) => a - b));
      S.sel = []; S.phase = 'play'; S.turn = S.hands.findIndex(x => x.includes(0)); S.msg = '';
      App.draw();
    }, '', S.sel.length !== 3)));
    if (S.phase === 'over') felt.append(h('div', { className: 'row' }, btn(S.done ? 'Play again' : 'Next round', () => {
      if (S.done) return App.restart();
      S.round++; heartsDeal(S); App.draw();
    })));
    root.append(felt);
  },
  tick(S) {
    if (S.phase === 'collect') App.later(() => heartsCollect(S), 1100);
    else if (S.phase === 'play' && S.turn > 0) App.later(() => heartsPlay(S, S.turn, heartsBot(S, S.turn)), 550);
  }
};

/* ---------- Big Two ---------- */
// strength order: 3 lowest ... A, 2 highest; suits ♦ < ♣ < ♥ < ♠
const b2r = c => (rank(c) + 12) % 13, b2s = c => [1, 0, 3, 2][suit(c)], b2v = c => b2r(c) * 4 + b2s(c);
const FIVE = ['straight', 'flush', 'full house', 'four of a kind', 'straight flush'];
function b2type(cs) {
  const n = cs.length, s = [...cs].sort((a, b) => b2v(a) - b2v(b)), top = b2v(s[n - 1]);
  const same = s.every(c => b2r(c) === b2r(s[0]));
  if (n === 1) return { n, k: 0, v: top, name: 'single' };
  if (n === 2 || n === 3) return same ? { n, k: 0, v: top, name: n === 2 ? 'pair' : 'triple' } : null;
  if (n !== 5) return null;
  const counts = {}; s.forEach(c => counts[b2r(c)] = (counts[b2r(c)] || 0) + 1);
  const groups = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  const flush = s.every(c => suit(c) === suit(s[0]));
  // straights run 3-4-5-6-7 up to 10-J-Q-K-A; 2 is not used
  const straight = groups.length === 5 && b2r(s[4]) - b2r(s[0]) === 4 && b2r(s[4]) < 12;
  let k = -1, v = top;
  if (straight && flush) k = 4;
  else if (groups[0][1] === 4) { k = 3; v = +groups[0][0]; }
  else if (groups[0][1] === 3 && groups[1][1] === 2) { k = 2; v = +groups[0][0]; }
  else if (flush) { k = 1; v = suit(s[0]) === 3 ? 2 : suit(s[0]) === 2 ? 3 : suit(s[0]) === 0 ? 1 : 0; v = v * 100 + top; }
  else if (straight) k = 0;
  return k < 0 ? null : { n, k, v, name: FIVE[k] };
}
const b2beats = (a, b) => !b || (a.n === b.n && (a.k > b.k || (a.k === b.k && a.v > b.v)));
function combos(arr, n, start = 0, cur = [], out = []) {
  if (cur.length === n) { out.push([...cur]); return out; }
  for (let i = start; i <= arr.length - (n - cur.length); i++) { cur.push(arr[i]); combos(arr, n, i + 1, cur, out); cur.pop(); }
  return out;
}
function b2moves(hand, last, mustHave) {
  const sizes = last ? [last.n] : [5, 3, 2, 1], out = [];
  for (const n of sizes) if (hand.length >= n) for (const cs of combos(hand, n)) {
    const t = b2type(cs);
    if (t && b2beats(t, last) && (mustHave === null || cs.includes(mustHave))) out.push({ cs, t });
  }
  return out;
}
function b2bot(S, p) {
  const hand = S.hands[p], moves = b2moves(hand, S.last, S.must);
  if (!moves.length) return null;
  const finish = moves.find(m => m.cs.length === hand.length);
  if (finish) return finish.cs;
  const counts = {}; hand.forEach(c => counts[b2r(c)] = (counts[b2r(c)] || 0) + 1);
  const urgent = S.hands.some((x, i) => i !== p && x.length <= 2);
  const cost = m => m.t.v % 1000 + m.t.k * 30 + (m.cs.length < 5 ? m.cs.reduce((a, c) => a + (counts[b2r(c)] - m.cs.length) * 40, 0) : 0)
    - (S.last ? 0 : m.cs.length * 60);
  moves.sort((a, b) => cost(a) - cost(b));
  if (urgent && S.last) return moves[moves.length - 1].cs;
  // keep 2s back early on rather than spending them on a small card
  if (S.last && hand.length > 6 && moves[0].cs.some(c => b2r(c) === 12)) return null;
  return moves[0].cs;
}
function b2play(S, p, cs) {
  if (!cs) { S.passes++; S.log[p] = 'passed'; }
  else {
    const t = b2type(cs);
    S.hands[p] = S.hands[p].filter(c => !cs.includes(c));
    S.last = t; S.shown = [...cs].sort((a, b) => b2v(a) - b2v(b)); S.owner = p; S.passes = 0; S.must = null; S.log[p] = t.name;
    if (!S.hands[p].length) {
      S.over = true; S.turn = -1;
      S.pen = S.hands.map(x => x.length >= 13 ? x.length * 3 : x.length >= 10 ? x.length * 2 : x.length);
      S.total = S.total.map((v, i) => v + S.pen[i]);
      S.msg = `${NAMES[p]} won the round!`;
      return;
    }
  }
  S.turn = (p + 1) % 4; S.msg = '';
  if (S.passes >= 3) { S.turn = S.owner; S.last = null; S.shown = []; S.passes = 0; S.log = ['','','','']; S.msg = `${NAMES[S.owner]} leads a new round.`; }
}
Games.bigtwo = {
  name: 'Big Two', icon: '♠', colour: '#2c4a7c', blurb: 'Shed your hand first. 3 computer players.',
  rules: 'Cards rank 3 (low) to A then 2 (high); suits rank ♦ ♣ ♥ ♠. Beat the last play with the same number of cards: single, pair, triple or five-card hand (straight < flush < full house < four of a kind plus one < straight flush). The 3♦ must be in the first play. Straights run from 3 up to A and do not use 2; flushes compare by suit first. Penalty points are the cards left (doubled at 10+, tripled at 13). Lower totals are better.',
  init(opts, prev) {
    const d = deck(), hands = [0,1,2,3].map(p => d.slice(p * 13, p * 13 + 13).sort((a, b) => b2v(a) - b2v(b)));
    const start = 13 + 1; // 3 of diamonds
    return { hands, sel: [], last: null, shown: [], passes: 0, owner: 0, must: start, log: ['','','',''],
      turn: hands.findIndex(x => x.includes(start)), total: prev ? prev.total : [0,0,0,0], msg: '' };
  },
  render(root, S) {
    const mine = S.turn === 0 && !S.over;
    const t = S.sel.length ? b2type(S.sel) : null;
    const ok = mine && t && b2beats(t, S.last) && (S.must === null || S.sel.includes(S.must));
    const felt = h('div', { className: 'felt' },
      seatRow(S, p => `${S.hands[p].length} cards · ${S.total[p]} pen.${S.log[p] ? ' · ' + S.log[p] : ''}`),
      h('div', { className: 'table' }, S.shown.map(c => cardEl(c))),
      h('div', { className: 'msg' }, S.msg || (S.shown.length ? `${NAMES[S.owner]} played a ${S.last.name}.` : mine ? 'You lead.' : ''), mine && S.must !== null ? ' Include the 3♦.' : ''),
      h('div', { className: 'mute' }, `You: ${S.total[0]} penalty points`),
      h('div', { className: 'hand' }, S.hands[0].map(c => cardEl(c, { cls: S.sel.includes(c) ? 'sel' : '', on: () => {
        const i = S.sel.indexOf(c); i >= 0 ? S.sel.splice(i, 1) : S.sel.push(c); App.draw(); } }))),
      h('div', { className: 'row' },
        S.over ? btn('Next round', () => App.restart()) : [
          btn(t ? `Play ${t.name}` : 'Play', () => { const cs = S.sel; S.sel = []; b2play(S, 0, cs); App.draw(); }, '', !ok),
          btn('Pass', () => { S.sel = []; b2play(S, 0, null); App.draw(); }, 'ghost', !mine || !S.last),
          btn('Hint', () => { S.sel = b2bot(S, 0) || []; if (!S.sel.length) S.msg = 'Better to pass.'; App.draw(); }, 'ghost', !mine)
        ]));
    root.append(felt);
  },
  tick(S) { if (!S.over && S.turn > 0) App.later(() => b2play(S, S.turn, b2bot(S, S.turn)), 800); }
};

/* ---------- Gin Rummy ---------- */
const grank = c => (rank(c) + 1) % 13; // A=0 ... K=12
const gval = c => Math.min(grank(c) + 1, 10);
function allMelds(hand) {
  const out = [];
  for (let r = 0; r < 13; r++) {
    const g = hand.filter(c => grank(c) === r);
    if (g.length >= 3) { combos(g, 3).forEach(x => out.push(x)); if (g.length === 4) out.push(g); }
  }
  for (let s = 0; s < 4; s++) {
    const g = hand.filter(c => suit(c) === s).sort((a, b) => grank(a) - grank(b));
    for (let i = 0; i < g.length; i++) {
      const run = [g[i]];
      for (let j = i + 1; j < g.length && grank(g[j]) === grank(g[j - 1]) + 1; j++) { run.push(g[j]); if (run.length >= 3) out.push([...run]); }
    }
  }
  return out;
}
function bestMelds(hand) {
  const melds = allMelds(hand);
  let best = { dead: hand.reduce((n, c) => n + gval(c), 0), melds: [], loose: hand };
  (function search(from, rest, used) {
    const dead = rest.reduce((n, c) => n + gval(c), 0);
    if (dead < best.dead) best = { dead, melds: [...used], loose: rest };
    for (let i = from; i < melds.length; i++) if (melds[i].every(c => rest.includes(c)))
      search(i + 1, rest.filter(c => !melds[i].includes(c)), [...used, melds[i]]);
  })(0, hand, []);
  return best;
}
function bestDiscard(hand, banned) {
  let pick = null;
  for (const c of hand) {
    if (c === banned) continue;
    const rest = hand.filter(x => x !== c), e = bestMelds(rest);
    const near = e.loose.filter(x => e.loose.some(y => y !== x && (grank(x) === grank(y) || (suit(x) === suit(y) && Math.abs(grank(x) - grank(y)) <= 2)))).length;
    const score = e.dead * 10 - near * 8 - gval(c);
    if (!pick || score < pick.score) pick = { c, dead: e.dead, score };
  }
  return pick;
}
function ginScore(S, knocker) {
  const other = 1 - knocker, k = bestMelds(S.hands[knocker]), d = bestMelds(S.hands[other]);
  let loose = [...d.loose];
  if (k.dead > 0) { // lay off onto the knocker's melds (not allowed against gin)
    const melds = k.melds.map(m => [...m]);
    for (let moved = true; moved;) {
      moved = false;
      for (const c of [...loose]) {
        const m = melds.find(m => allMelds([...m, c]).some(x => x.length === m.length + 1));
        if (m) { m.push(c); loose.splice(loose.indexOf(c), 1); moved = true; }
      }
    }
  }
  const dd = loose.reduce((n, c) => n + gval(c), 0);
  let win, pts, how;
  if (k.dead === 0) { win = knocker; pts = 25 + dd; how = 'Gin!'; }
  else if (k.dead < dd) { win = knocker; pts = dd - k.dead; how = 'Knock.'; }
  else { win = other; pts = 25 + k.dead - dd; how = 'Undercut!'; }
  S.total[win] += pts; S.over = true; S.done = S.total[win] >= 100;
  S.msg = `${how} ${win ? 'The computer scores' : 'You score'} ${pts}. Deadwood: you ${knocker === 0 ? k.dead : dd}, computer ${knocker === 1 ? k.dead : dd}.` +
    (S.done ? ` ${win ? 'Computer wins' : 'You win'} the game.` : '');
}
function ginTake(S, p, fromPile) {
  const c = fromPile ? S.pile.pop() : S.stock.pop();
  S.hands[p].push(c); S.taken = fromPile ? c : null; S.phase = 'discard';
}
function ginDrop(S, p, c, knock) {
  S.hands[p].splice(S.hands[p].indexOf(c), 1); S.pile.push(c); S.sel = null;
  if (knock) return ginScore(S, p);
  if (S.stock.length <= 2) { S.over = true; S.msg = 'Stock ran out. No score this hand.'; return; }
  S.turn = 1 - p; S.phase = 'draw';
  S.msg = p ? `Computer discarded ${label(c)}. Your turn.` : '';
}
Games.gin = {
  name: 'Gin Rummy', icon: '♦', colour: '#b36b12', blurb: 'Make sets and runs. You against the computer.',
  rules: 'Draw from the stock or the discard pile, then discard. Group cards into sets (same rank) or runs (same suit, ace low). Loose cards are deadwood: aces 1, faces 10. Knock at 10 or less; 0 is gin (25 bonus). If your opponent matches or beats your knock they undercut you. First to 100 wins.',
  init(opts, prev) {
    const d = deck();
    return { hands: [d.splice(0, 10), d.splice(0, 10)], pile: [d.pop()], stock: d, turn: 0, phase: 'draw', sel: null, taken: null,
      total: prev && !prev.done ? prev.total : [0, 0], msg: 'Draw from the stock or take the discard.' };
  },
  render(root, S) {
    const mine = S.turn === 0 && !S.over;
    const m = bestMelds(S.hands[0]), inMeld = new Set(m.melds.flat());
    const hand = [...m.melds.flat(), ...[...m.loose].sort((a, b) => suit(a) - suit(b) || grank(a) - grank(b))];
    const draw = fromPile => () => { if (mine && S.phase === 'draw') { ginTake(S, 0, fromPile); S.msg = 'Choose a card to discard.'; App.draw(); } };
    const canDrop = mine && S.phase === 'discard' && S.sel !== null && S.sel !== S.taken;
    const after = canDrop ? bestMelds(S.hands[0].filter(c => c !== S.sel)).dead : null;
    root.append(h('div', { className: 'felt' },
      h('div', { className: 'mute' }, `Computer · ${S.total[1]} pts`),
      h('div', { className: 'hand' }, S.hands[1].map(c => S.over ? cardEl(c) : cardEl(c, { down: true }))),
      h('div', { className: 'table' },
        h('div', { className: 'played' }, cardEl(0, { down: true, on: draw(false), name: 'draw from stock' }), h('div', {}, `Stock ${S.stock.length}`)),
        h('div', { className: 'played' }, S.pile.length ? cardEl(S.pile[S.pile.length - 1], { on: draw(true) }) : cardEl(null), h('div', {}, 'Discard'))),
      h('div', { className: 'msg' }, S.msg),
      h('div', { className: 'mute' }, `You · ${S.total[0]} pts · deadwood ${m.dead}`),
      h('div', { className: 'hand' }, hand.map(c => cardEl(c, { cls: (S.sel === c ? 'sel ' : '') + (inMeld.has(c) ? 'meld' : ''),
        on: () => { if (mine && S.phase === 'discard') { S.sel = S.sel === c ? null : c; App.draw(); } } }))),
      h('div', { className: 'row' },
        S.over ? btn(S.done ? 'Play again' : 'Next hand', () => App.restart()) : [
          btn('Discard', () => { ginDrop(S, 0, S.sel, false); App.draw(); }, '', !canDrop),
          btn(after === 0 ? 'Gin!' : 'Knock', () => { ginDrop(S, 0, S.sel, true); App.draw(); }, 'ghost', after === null || after > 10)
        ])));
  },
  tick(S) {
    if (S.over || S.turn !== 1) return;
    App.later(() => {
      if (S.phase === 'draw') {
        const up = S.pile[S.pile.length - 1];
        const take = up !== undefined && bestDiscard([...S.hands[1], up], up).dead < bestMelds(S.hands[1]).dead;
        ginTake(S, 1, take);
      } else {
        const d = bestDiscard(S.hands[1], S.taken);
        ginDrop(S, 1, d.c, d.dead <= 10);
      }
    }, 700);
  }
};
