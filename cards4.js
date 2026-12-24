// Ids 0..51 are the usual cards; a second deck is 52..103; 104+ are jokers.
const face = (c, o = {}) => c >= 104 && !o.down ? h('button', { type: 'button', className: `card joker ${o.cls || ''}`, ariaLabel: 'joker', on: o.on }, '★', h('small', {}, 'J')) : cardEl(c % 52, o);
const felt = (...k) => h('div', { className: 'felt' }, ...k);
const note = t => h('div', { className: 'mute' }, t);
const toggle = (S, c) => { const i = S.sel.indexOf(c); i >= 0 ? S.sel.splice(i, 1) : S.sel.push(c); };

/* ---------- Rummy ---------- */
(() => {
  const isMeld = cs => cs.length >= 3 && allMelds(cs).some(m => m.length === cs.length);
  const extends_ = (meld, c) => isMeld([...meld, c]);
  const pts = c => gval(c);
  function end(S, p) {
    const n = S.hands[1-p].reduce((a, c) => a + pts(c), 0); S.score[p] += n; S.over = true; S.done = S.score[p] >= 100;
    S.msg = `${p ? 'Computer goes' : 'You go'} out and ${p ? 'scores' : 'score'} ${n}.` + (S.done ? (p ? ' The computer wins.' : ' You win!') : '');
  }
  function draw(S, p, fromPile) {
    if (!fromPile && !S.stock.length) { const top = S.pile.pop(); S.stock = S.pile.reverse(); S.pile = top === undefined ? [] : [top]; }
    const c = fromPile ? S.pile.pop() : S.stock.pop(); if (c !== undefined) S.hands[p].push(c);
    S.taken = fromPile ? c : null; S.phase = 'play';
  }
  const remove = (S, p, cs) => S.hands[p] = S.hands[p].filter(c => !cs.includes(c));
  function discard(S, p, c) {
    remove(S, p, [c]); S.pile.push(c); S.sel = [];
    if (!S.hands[p].length) return end(S, p);
    S.turn = 1 - p; S.phase = 'draw'; S.turns++; S.msg = p ? `Computer discarded ${label(c)}. Your turn.` : '';
    if (S.turns > 120) { S.over = true; S.msg = 'Nobody could go out. Deal again.'; }
  }
  function botPlay(S) {
    const best = bestMelds(S.hands[1]);
    for (const m of best.melds) { S.melds.push(m); remove(S, 1, m); }
    for (let moved = true; moved;) { moved = false; for (const c of S.hands[1]) { const m = S.melds.find(m => extends_(m, c)); if (m) { m.push(c); remove(S, 1, [c]); moved = true; break; } } }
    if (!S.hands[1].length) return end(S, 1);
    const banned = S.hands[1].length > 1 ? S.taken : null;
    discard(S, 1, bestDiscard(S.hands[1], banned)?.c ?? S.hands[1][0]);
  }
  Games.rummy = {
    cat: 'Cards', name: 'Rummy', icon: '♢', colour: '#9a5b13', blurb: 'Lay down sets and runs first.',
    rules: 'Draw, lay down any sets (same rank) or runs (same suit, ace low), add cards to any meld on the table, then discard. First out scores the other hand: aces 1, pictures 10. First to 100.',
    init(o, prev) { const d = deck(); return { hands: [d.splice(0, 10), d.splice(0, 10)], pile: [d.pop()], stock: d, melds: [], turn: 0, phase: 'draw', sel: [], taken: null, turns: 0, over: false, done: false, score: prev?.score && !prev.done ? prev.score : [0, 0], msg: 'Draw from the stock or the discard.' }; },
    render(root, S) {
      const mine = S.turn === 0 && !S.over, playing = mine && S.phase === 'play';
      const meldRow = h('div', { className: 'melds' }, S.melds.map(m => h('button', { type: 'button', className: 'meldbox', ariaLabel: 'meld', on: () => {
        if (!playing || !S.sel.length) return;
        const all = [...m, ...S.sel];
        if (isMeld(all)) { m.push(...S.sel); remove(S, 0, S.sel); S.sel = []; if (!S.hands[0].length) end(S, 0); App.draw(); }
      } }, [...m].sort((a, b) => grank(a) - grank(b)).map(c => h('span', { className: isRed(c) ? 'red' : '' }, label(c))))));
      root.append(felt(
        note(`Computer ${S.score[1]} pts · ${S.hands[1].length} cards`),
        h('div', { className: 'table' },
          h('div', { className: 'played' }, cardEl(0, { down: true, name: 'draw from stock', on: () => { if (mine && S.phase === 'draw') { draw(S, 0, false); S.msg = ''; App.draw(); } } }), h('div', {}, `Stock ${S.stock.length}`)),
          h('div', { className: 'played' }, S.pile.length ? cardEl(S.pile[S.pile.length-1], { on: () => { if (mine && S.phase === 'draw') { draw(S, 0, true); S.msg = ''; App.draw(); } } }) : cardEl(null), h('div', {}, 'Discard'))),
        meldRow, h('div', { className: 'msg' }, S.msg || (playing ? 'Meld if you can, then discard one.' : '')), note(`You ${S.score[0]} pts`),
        h('div', { className: 'hand' }, [...S.hands[0]].sort((a, b) => suit(a) - suit(b) || grank(a) - grank(b)).map(c => cardEl(c, { cls: S.sel.includes(c) ? 'sel' : '', on: () => { if (playing) { toggle(S, c); App.draw(); } } }))),
        h('div', { className: 'row' }, S.over ? btn(S.done ? 'Play again' : 'Next hand', () => App.restart()) : [
          btn('Lay down', () => { S.melds.push([...S.sel]); remove(S, 0, S.sel); S.sel = []; if (!S.hands[0].length) end(S, 0); App.draw(); }, '', !playing || !isMeld(S.sel)),
          btn('Discard', () => { discard(S, 0, S.sel[0]); App.draw(); }, '', !playing || S.sel.length !== 1 || (S.sel[0] === S.taken && S.hands[0].length > 1))])));
    },
    tick(S) { if (S.turn === 1 && !S.over) App.later(() => {
      if (S.phase === 'draw') { const up = S.pile[S.pile.length-1]; draw(S, 1, up !== undefined && (S.melds.some(m => extends_(m, up)) || bestMelds([...S.hands[1], up]).dead < bestMelds(S.hands[1]).dead)); }
      else botPlay(S);
    }, 700); }
  };
})();

/* ---------- Canasta (two players) ---------- */
(() => {
  const r = c => c >= 104 ? -1 : c % 13;          // 0=two, 1=three ... 12=ace
  const wild = c => c >= 104 || r(c) === 0;
  const red3 = c => c < 104 && r(c) === 1 && isRed(c % 52);
  const black3 = c => c < 104 && r(c) === 1 && !isRed(c % 52);
  const val = c => c >= 104 ? 50 : r(c) === 0 || r(c) === 12 ? 20 : r(c) >= 6 ? 10 : 5;
  const sum = cs => cs.reduce((a, c) => a + val(c), 0);
  const need = score => score < 0 ? 15 : score < 1500 ? 50 : score < 3000 ? 90 : 120;
  const valid = cs => { const n = cs.filter(c => !wild(c)), w = cs.length - n.length; return cs.length >= 3 && n.length >= 2 && w <= 3 && n.every(c => r(c) === r(n[0]) && r(c) > 1); };
  const rankOf = cs => r(cs.find(c => !wild(c)) ?? -1);
  const canastas = (S, p) => S.melds[p].filter(m => m.length >= 7).length;
  const frozen = S => S.pile.some(c => wild(c) || red3(c));
  const opened = (S, p) => S.open[p];
  const pendingPts = S => sum(S.melds[0].flat());
  function redThrees(S, p) {
    for (let i = S.hands[p].findIndex(red3); i >= 0; i = S.hands[p].findIndex(red3)) { S.reds[p].push(...S.hands[p].splice(i, 1)); if (S.stock.length) S.hands[p].push(S.stock.pop()); }
  }
  function deal(S) {
    const d = shuffle([...Array(108).keys()]);
    S.hands = [d.splice(0, 15), d.splice(0, 15)]; S.stock = d; S.pile = [d.pop()];
    while (red3(S.pile[S.pile.length-1]) || wild(S.pile[S.pile.length-1])) S.pile.push(S.stock.pop());
    S.melds = [[], []]; S.reds = [[], []]; S.open = [false, false]; S.sel = []; S.turn = 0; S.phase = 'draw'; S.over = false; S.backup = null;
    redThrees(S, 0); redThrees(S, 1); S.msg = 'Draw two, or take the pile.';
  }
  function finish(S, out) {
    const res = [0, 1].map(p => {
      let n = sum(S.melds[p].flat());
      for (const m of S.melds[p]) if (m.length >= 7) n += m.some(wild) ? 300 : 500;
      n += (S.reds[p].length === 4 ? 800 : S.reds[p].length * 100) * (S.open[p] ? 1 : -1);
      if (out === p) n += 100;
      return n - sum(S.hands[p]);
    });
    if (!S.open[0]) res[0] -= sum(S.melds[0].flat());
    S.score = S.score.map((s, p) => s + res[p]); S.over = true; S.done = Math.max(...S.score) >= 5000 && S.score[0] !== S.score[1];
    S.msg = `Hand over. You ${res[0]}, computer ${res[1]}.` + (S.done ? (S.score[0] > S.score[1] ? ' You win!' : ' The computer wins.') : '');
  }
  function drawTwo(S, p) {
    if (!S.stock.length) return finish(S, -1);
    for (let k = 0; k < 2 && S.stock.length; k++) { S.hands[p].push(S.stock.pop()); redThrees(S, p); }
    S.phase = 'play';
  }
  // cards needed from hand to take the pile, or null
  function pickup(S, p) {
    const top = S.pile[S.pile.length-1];
    if (top === undefined || wild(top) || black3(top) || red3(top)) return null;
    const hand = S.hands[p], nat = hand.filter(c => r(c) === r(top)), meld = S.melds[p].find(m => rankOf(m) === r(top));
    let use = null;
    if (nat.length >= 2) use = nat.slice(0, 2);
    else if (!frozen(S) && opened(S, p)) { if (meld) use = []; else if (nat.length && hand.some(wild)) use = [nat[0], hand.find(wild)]; }
    if (!use) return null;
    let extra = [];
    if (!opened(S, p)) {
      const groups = {}; hand.filter(c => !use.includes(c) && !wild(c) && r(c) > 1 && r(c) !== r(top)).forEach(c => (groups[r(c)] ||= []).push(c));
      extra = Object.values(groups).filter(g => g.length >= 3);
      if (sum([top, ...use]) + sum(extra.flat()) < need(S.score[p])) return null;
    }
    if (hand.length - use.length - extra.flat().length + S.pile.length - 1 < 2 && canastas(S, p) < 2) return null;
    return { top, use, extra, meld };
  }
  function takePile(S, p, k) {
    S.pile.pop(); S.hands[p] = S.hands[p].filter(c => !k.use.includes(c) && !k.extra.flat().includes(c));
    if (k.meld) k.meld.push(k.top, ...k.use); else S.melds[p].push([k.top, ...k.use]);
    S.melds[p].push(...k.extra); S.hands[p].push(...S.pile); S.pile = []; S.open[p] = true; S.phase = 'play'; redThrees(S, p);
  }
  // add cards as a new meld or onto the meld of that rank; returns false if not allowed
  function meld(S, p, cs, target) {
    const rk = target ? rankOf(target) : rankOf(cs);
    const m = target || S.melds[p].find(x => rankOf(x) === rk);
    const all = m ? [...m, ...cs] : cs;
    if (!cs.length || !valid(all)) return false;
    const rest = S.hands[p].filter(c => !cs.includes(c));
    const after = canastas(S, p) + (all.length >= 7 && (!m || m.length < 7) ? 1 : 0);
    if (rest.length < 2 && after < 2) return false;
    S.hands[p] = rest; if (m) m.push(...cs); else S.melds[p].push([...cs]);
    if (sum(S.melds[p].flat()) >= need(S.score[p])) S.open[p] = true;
    if (!S.hands[p].length) finish(S, p);
    return true;
  }
  function discard(S, p, c) {
    S.hands[p].splice(S.hands[p].indexOf(c), 1); S.pile.push(c); S.sel = []; S.backup = null;
    if (!S.hands[p].length) return finish(S, p);
    S.turn = 1 - p; S.phase = 'draw'; S.msg = p ? 'Computer has played. Your turn.' : '';
  }
  function botMelds(S) {
    const groups = {}; S.hands[1].filter(c => !wild(c) && r(c) > 1).forEach(c => (groups[r(c)] ||= []).push(c));
    if (!S.open[1]) {
      const g = Object.values(groups).filter(x => x.length >= 3);
      if (sum(g.flat()) < need(S.score[1])) return;
      g.forEach(x => meld(S, 1, x)); return;
    }
    for (const [rk, g] of Object.entries(groups)) {
      if (S.over) return;
      const m = S.melds[1].find(x => rankOf(x) === +rk);
      if (m) g.forEach(c => !S.over && meld(S, 1, [c], m)); else if (g.length >= 3) meld(S, 1, g);
    }
    for (const m of S.melds[1]) { // finish canastas with wild cards
      const w = S.hands[1].filter(wild).slice(0, 3 - m.filter(wild).length);
      if (!S.over && m.length < 7 && m.length + w.length >= 7) meld(S, 1, w.slice(0, 7 - m.length), m);
    }
  }
  Games.canasta = {
    cat: 'Cards', name: 'Canasta', icon: '♣', colour: '#3d6b35', blurb: 'Build seven-card melds.',
    rules: 'Two packs plus four jokers. Draw two (or take the whole discard pile), meld sets of one rank, discard one. Jokers and 2s are wild: a meld needs two natural cards and at most three wilds. Seven cards make a canasta (500 natural, 300 mixed). Your first melds must total the minimum shown. Take the pile with two matching naturals; with one plus a wild, or onto your meld, only when it is not frozen. Red 3s are bonus cards, black 3s block the pile. You need two canastas to go out. First to 5000.',
    init() { const S = { score: [0, 0], done: false }; deal(S); return S; },
    render(root, S) {
      const mine = S.turn === 0 && !S.over, playing = mine && S.phase === 'play';
      const melds = p => h('div', { className: 'melds' }, S.melds[p].map(m => h('button', { type: 'button', className: 'meldbox' + (m.length >= 7 ? ' full' : ''), ariaLabel: 'meld', on: () => {
        if (p === 0 && playing && S.sel.length && meld(S, 0, S.sel, m)) { S.sel = []; App.draw(); }
      } }, h('span', {}, `${RANKS[rankOf(m)]} × ${m.length}`), m.some(wild) ? h('span', {}, `(${m.filter(wild).length} wild)`) : null)), S.reds[p].length ? h('span', { className: 'mute' }, `Red 3s: ${S.reds[p].length}`) : null);
      const k = mine && S.phase === 'draw' ? pickup(S, 0) : null;
      const top = S.pile[S.pile.length-1];
      root.append(felt(
        note(`Computer ${S.score[1]} · ${S.hands[1].length} cards`), melds(1),
        h('div', { className: 'table' },
          h('div', { className: 'played' }, cardEl(0, { down: true, name: 'draw two', on: () => { if (mine && S.phase === 'draw') { drawTwo(S, 0); if (!S.over) S.msg = ''; App.draw(); } } }), h('div', {}, `Stock ${S.stock.length}`)),
          h('div', { className: 'played' }, top === undefined ? cardEl(null) : face(top), h('div', {}, `Pile ${S.pile.length}${frozen(S) ? ' · frozen' : ''}`))),
        h('div', { className: 'msg' }, S.msg || (playing ? 'Meld, then discard one.' : '')),
        melds(0), note(`You ${S.score[0]}${S.open[0] ? '' : ` · first meld needs ${need(S.score[0])}, you have ${pendingPts(S)}`}`),
        h('div', { className: 'hand' }, [...S.hands[0]].sort((a, b) => r(a) - r(b) || a - b).map(c => face(c, { cls: S.sel.includes(c) ? 'sel' : '', on: () => { if (playing) { toggle(S, c); App.draw(); } } }))),
        h('div', { className: 'row' }, S.over ? btn(S.done ? 'Play again' : 'Next hand', () => { if (S.done) return App.restart(); deal(S); App.draw(); }) : [
          S.phase === 'draw' && mine ? [btn('Draw two', () => { drawTwo(S, 0); if (!S.over) S.msg = ''; App.draw(); }), btn('Take pile', () => { takePile(S, 0, k); S.msg = ''; App.draw(); }, 'ghost', !k)] : null,
          playing ? [
            btn('Meld', () => { if (!S.open[0] && !S.backup) S.backup = JSON.stringify([S.hands[0], S.melds[0]]); if (meld(S, 0, S.sel)) { S.sel = []; if (!S.over) S.msg = ''; } else S.msg = 'That meld is not allowed. Keep at least two cards until you have two canastas.'; App.draw(); }, '', !S.sel.length),
            !S.open[0] && S.melds[0].length ? btn('Take back', () => { [S.hands[0], S.melds[0]] = JSON.parse(S.backup); S.backup = null; S.sel = []; App.draw(); }, 'ghost') : null,
            btn('Discard', () => { discard(S, 0, S.sel[0]); App.draw(); }, '', S.sel.length !== 1 || (!S.open[0] && S.melds[0].length > 0) || (S.hands[0].length === 1 && canastas(S, 0) < 2))] : null])));
    },
    tick(S) { if (S.turn === 1 && !S.over) App.later(() => {
      if (S.phase === 'draw') { const k = pickup(S, 1); if (k && (S.pile.length > 2 || !S.open[1])) takePile(S, 1, k); else drawTwo(S, 1); return; }
      botMelds(S);
      if (S.over || !S.hands[1].length) return;
      const count = c => S.hands[1].filter(x => r(x) === r(c)).length;
      const cost = c => wild(c) ? 1000 : black3(c) ? -100 : count(c) * 20 + val(c) + (S.melds[0].some(m => rankOf(m) === r(c)) ? 30 : 0);
      discard(S, 1, [...S.hands[1]].sort((a, b) => cost(a) - cost(b))[0]);
    }, 800); }
  };
})();

/* ---------- Blackjack ---------- */
(() => {
  const value = cs => { let t = 0, aces = 0; for (const c of cs) { const v = rank(c) === 12 ? 11 : Math.min(rank(c) + 2, 10); t += v; if (v === 11) aces++; } while (t > 21 && aces) { t -= 10; aces--; } return t; };
  const natural = cs => cs.length === 2 && value(cs) === 21;
  function settle(S) {
    const p = value(S.you), d = value(S.dealer); let win;
    if (p > 21) win = -S.bet; else if (natural(S.you) && !natural(S.dealer)) win = S.bet * 1.5; else if (natural(S.dealer) && !natural(S.you)) win = -S.bet;
    else if (d > 21 || p > d) win = S.bet; else if (p < d) win = -S.bet; else win = 0;
    S.chips += win; S.phase = 'bet'; S.msg = win > 0 ? `You win ${win}.` : win < 0 ? `Dealer wins. You lose ${-win}.` : 'Push. Your bet comes back.';
  }
  const stand = S => { while (value(S.dealer) < 17) S.dealer.push(S.d.pop()); settle(S); };
  Games.blackjack = {
    cat: 'Cards', name: 'Blackjack', icon: '♠', colour: '#1c1c1c', blurb: 'Beat the dealer to 21. Play chips.', value,
    rules: 'Get closer to 21 than the dealer without going over. Aces count 1 or 11. The dealer draws to 17 and stands. A two-card 21 pays 3 to 2. Double takes exactly one more card. Splitting is not included. The chips are pretend.',
    init() { return { chips: 500, bet: 20, you: [], dealer: [], d: [], phase: 'bet', msg: 'Choose your bet.' }; },
    render(root, S) {
      const playing = S.phase === 'play';
      root.append(felt(
        note(`Dealer${S.dealer.length && !playing ? ' · ' + value(S.dealer) : ''}`),
        h('div', { className: 'hand' }, S.dealer.map((c, i) => cardEl(c, { down: playing && i === 1 }))),
        h('div', { className: 'msg' }, S.msg),
        h('div', { className: 'hand' }, S.you.map(c => cardEl(c))),
        note(`${S.you.length ? 'You ' + value(S.you) + ' · ' : ''}Chips ${S.chips} · Bet ${S.bet}`),
        h('div', { className: 'row' }, playing ? [
          btn('Hit', () => { S.you.push(S.d.pop()); if (value(S.you) > 21) settle(S); else if (value(S.you) === 21) stand(S); App.draw(); }),
          btn('Stand', () => { stand(S); App.draw(); }),
          btn('Double', () => { S.bet *= 2; S.you.push(S.d.pop()); value(S.you) > 21 ? settle(S) : stand(S); App.draw(); }, 'ghost', S.you.length !== 2 || S.chips < S.bet * 2)
        ] : S.chips < 10 ? btn('Start over', () => App.restart()) : [
          [10, 20, 50, 100].map(n => btn(String(n), () => { S.bet = n; App.draw(); }, S.bet === n ? '' : 'ghost', n > S.chips)),
          btn('Deal', () => { S.deals = (S.deals || 1) + 1; S.bet = Math.min(S.bet, S.chips); S.d = deck(); S.you = [S.d.pop(), S.d.pop()]; S.dealer = [S.d.pop(), S.d.pop()]; S.phase = 'play'; S.msg = 'Hit or stand?'; if (natural(S.you) || natural(S.dealer)) settle(S); App.draw(); })])));
    }
  };
})();

/* ---------- Texas Hold'em, heads-up ---------- */
(() => {
  const NAMESH = ['high card', 'a pair', 'two pair', 'three of a kind', 'a straight', 'a flush', 'a full house', 'four of a kind', 'a straight flush'];
  function five(cs) {
    const rs = cs.map(rank).sort((a, b) => b - a), flush = cs.every(c => suit(c) === suit(cs[0]));
    const n = {}; rs.forEach(x => n[x] = (n[x] || 0) + 1);
    const g = Object.entries(n).map(([r, k]) => [k, +r]).sort((a, b) => b[0] - a[0] || b[1] - a[1]);
    const wheel = rs.join() === '12,3,2,1,0', run = g.length === 5 && (rs[0] - rs[4] === 4 || wheel);
    const cat = run && flush ? 8 : g[0][0] === 4 ? 7 : g[0][0] === 3 && g[1][0] === 2 ? 6 : flush ? 5 : run ? 4 : g[0][0] === 3 ? 3 : g[0][0] === 2 && g[1][0] === 2 ? 2 : g[0][0] === 2 ? 1 : 0;
    const kick = run ? [wheel ? 3 : rs[0]] : g.map(x => x[1]);
    return [...kick, 0, 0, 0, 0, 0].slice(0, 5).reduce((a, x) => a * 13 + x, cat);
  }
  const best = cs => Math.max(...combos(cs, 5).map(five));
  const catOf = v => Math.floor(v / 13 ** 5);
  function equity(hole, board, n) {
    const rest = [...Array(52).keys()].filter(c => !hole.includes(c) && !board.includes(c)); let w = 0;
    for (let t = 0; t < n; t++) {
      for (let i = 0; i < 9 - board.length; i++) { const j = i + rnd(rest.length - i); [rest[i], rest[j]] = [rest[j], rest[i]]; }
      const full = [...board, ...rest.slice(2, 7 - board.length)];
      const a = best([...hole, ...full]), b = best([rest[0], rest[1], ...full]); w += a > b ? 1 : a === b ? .5 : 0;
    }
    return w / n;
  }
  const put = (S, p, n) => { n = Math.min(n, S.stack[p]); S.stack[p] -= n; S.bet[p] += n; S.pot += n; };
  function deal(S) {
    const d = deck(); S.d = d; S.hole = [[d.pop(), d.pop()], [d.pop(), d.pop()]]; S.board = []; S.pot = 0; S.bet = [0, 0]; S.acted = [false, false]; S.over = false;
    S.button = 1 - S.button; put(S, S.button, 10); put(S, 1 - S.button, 20); S.turn = S.button; S.msg = `${S.button ? 'Computer' : 'You'} posted the small blind.`;
    if (!S.stack[0] || !S.stack[1]) runOut(S);
  }
  function runOut(S) {
    const over = S.bet[0] - S.bet[1]; if (over) { const p = over > 0 ? 0 : 1; S.stack[p] += Math.abs(over); S.bet[p] -= Math.abs(over); S.pot -= Math.abs(over); }
    while (S.board.length < 5) S.board.push(S.d.pop());
    const a = best([...S.hole[0], ...S.board]), b = best([...S.hole[1], ...S.board]);
    if (a > b) S.stack[0] += S.pot; else if (b > a) S.stack[1] += S.pot; else { S.stack[0] += Math.ceil(S.pot / 2); S.stack[1] += Math.floor(S.pot / 2); }
    S.msg = a === b ? `Split pot with ${NAMESH[catOf(a)]}.` : `${a > b ? 'You win' : 'Computer wins'} ${S.pot} with ${NAMESH[catOf(Math.max(a, b))]}.`;
    finish(S, true);
  }
  function finish(S, shown) { S.pot = 0; S.over = true; S.shown = shown; S.turn = -1; S.done = !S.stack[0] || !S.stack[1]; if (S.done) S.msg += S.stack[0] ? ' You win the match!' : ' The computer wins the match.'; }
  function act(S, p, kind, to) {
    const o = 1 - p, diff = S.bet[o] - S.bet[p], who = p ? 'Computer' : 'You';
    if (kind === 'fold') { S.stack[o] += S.pot; S.msg = `${who} folded. ${o ? 'Computer' : 'You'} took ${S.pot}.`; return finish(S, false); }
    if (kind === 'raise') { put(S, p, to - S.bet[p]); S.acted = [false, false]; S.msg = `${who} raised to ${S.bet[p]}.`; }
    else { put(S, p, diff); S.msg = diff > 0 ? `${who} called.` : `${who} checked.`; }
    S.acted[p] = true;
    const level = S.bet[0] === S.bet[1] || (!S.stack[p] && S.bet[p] < S.bet[o]);
    if (S.acted[0] && S.acted[1] && level) {
      if (!S.stack[0] || !S.stack[1] || S.board.length === 5) return runOut(S);
      S.board.push(...Array.from({ length: S.board.length ? 1 : 3 }, () => S.d.pop()));
      S.bet = [0, 0]; S.acted = [false, false]; S.turn = 1 - S.button;
    } else S.turn = o;
  }
  const ceiling = (S, p) => Math.min(S.stack[p] + S.bet[p], S.stack[1-p] + S.bet[1-p]);
  const raiseTo = (S, p, size) => Math.min(ceiling(S, p), Math.max(S.bet[1-p] + Math.max(20, S.bet[1-p] - S.bet[p]), S.bet[1-p] + size));
  Games.holdem = {
    cat: 'Cards', name: "Texas Hold'em", icon: '♦', colour: '#14532d', blurb: 'Heads-up poker with play chips.', best, five,
    rules: 'Two cards each and five shared. Make the best five-card hand. Blinds are 10 and 20, with a betting round before the flop and after the flop, turn and river. The match ends when one side has all the chips. No real money is involved.',
    init() { const S = { stack: [1000, 1000], button: 1, done: false }; deal(S); return S; },
    render(root, S) {
      const mine = S.turn === 0 && !S.over, diff = S.bet[1] - S.bet[0], canRaise = mine && ceiling(S, 0) > S.bet[1];
      root.append(felt(
        note(`Computer · ${S.stack[1]} chips${S.button ? ' · dealer' : ''}`),
        h('div', { className: 'hand' }, S.hole[1].map(c => cardEl(c, { down: !(S.over && S.shown) }))),
        h('div', { className: 'table' }, S.board.length ? S.board.map(c => cardEl(c)) : note('No shared cards yet')),
        h('div', { className: 'msg' }, S.msg, h('br'), `Pot ${S.pot}`),
        h('div', { className: 'hand' }, S.hole[0].map(c => cardEl(c))),
        note(`You · ${S.stack[0]} chips${S.button ? '' : ' · dealer'}`),
        h('div', { className: 'row' }, S.over ? btn(S.done ? 'Play again' : 'Next hand', () => { if (S.done) return App.restart(); deal(S); App.draw(); }) : mine ? [
          btn('Fold', () => { act(S, 0, 'fold'); App.draw(); }, 'ghost'),
          btn(diff > 0 ? `Call ${Math.min(diff, S.stack[0])}` : 'Check', () => { act(S, 0, 'call'); App.draw(); }),
          canRaise ? [['Raise', 40], ['Pot', S.pot + Math.max(0, diff)], ['All in', 1e9]].map(([t, n]) => btn(`${t} to ${raiseTo(S, 0, n)}`, () => { act(S, 0, 'raise', raiseTo(S, 0, n)); App.draw(); }, 'ghost')) : null
        ] : null)));
    },
    tick(S) { if (S.turn === 1 && !S.over) App.later(() => {
      const eq = equity(S.hole[1], S.board, 250), diff = S.bet[0] - S.bet[1], odds = diff / (S.pot + diff), x = Math.random();
      const can = ceiling(S, 1) > S.bet[0];
      if (can && (eq > .8 || (eq > .62 && x < .6) || (diff <= 0 && x < .08))) act(S, 1, 'raise', raiseTo(S, 1, eq > .85 ? S.pot : Math.max(20, S.pot / 2 | 0)));
      else if (diff > 0 && eq < odds + (diff > 200 ? .2 : .05)) act(S, 1, 'fold');
      else act(S, 1, 'call');
    }, 800); }
  };
})();

/* ---------- FreeCell ---------- */
(() => {
  const low = c => (rank(c) + 1) % 13;
  const stacks = (c, on) => isRed(c) !== isRed(on) && low(c) === low(on) - 1;
  const isRun = cs => cs.every((c, i) => !i || stacks(c, cs[i-1]));
  const limit = (S, toEmpty) => (S.cells.filter(x => x === null).length + 1) * 2 ** Math.max(0, S.cols.filter(c => !c.length).length - (toEmpty ? 1 : 0));
  function move(S, from, to) { // from {p:'col'|'cell', i, at}; to {p:'col'|'cell'|'home', i}
    const cs = from.p === 'cell' ? [S.cells[from.i]] : S.cols[from.i].slice(from.at);
    if (!cs.length || cs[0] === null || !isRun(cs)) return false;
    let ok = false;
    if (to.p === 'cell') ok = cs.length === 1 && S.cells[to.i] === null;
    else if (to.p === 'home') ok = cs.length === 1 && suit(cs[0]) === to.i && low(cs[0]) === S.home[to.i];
    else { const t = S.cols[to.i]; ok = !(from.p === 'col' && from.i === to.i) && (!t.length || stacks(cs[0], t[t.length-1])) && cs.length <= limit(S, !t.length); }
    if (!ok) return false;
    S.hist.push(JSON.stringify([S.cells, S.cols, S.home])); if (S.hist.length > 300) S.hist.shift();
    if (from.p === 'cell') S.cells[from.i] = null; else S.cols[from.i].splice(from.at);
    if (to.p === 'cell') S.cells[to.i] = cs[0]; else if (to.p === 'home') S.home[to.i]++; else S.cols[to.i].push(...cs);
    S.moves++; return true;
  }
  Games.freecell = {
    cat: 'Dice and solo', name: 'FreeCell', icon: '♧', colour: '#2e6b4f', blurb: 'All cards face up. Pure planning.', move,
    rules: 'Send every card to the four home piles, Ace to King by suit. Stack downwards in alternating colours. The four free cells hold one card each. Tap a card, then its destination; tap it again to send it home or to a free cell.',
    init() { const d = deck(), cols = Array.from({ length: 8 }, () => []); d.forEach((c, i) => cols[i % 8].push(c)); return { cols, cells: [null,null,null,null], home: [0,0,0,0], sel: null, hist: [], moves: 0 }; },
    render(root, S) {
      const same = (a, b) => a && b && a.p === b.p && a.i === b.i && a.at === b.at;
      const tap = (src, dest) => () => {
        if (S.sel && same(S.sel, src)) { const c = S.sel.p === 'cell' ? S.cells[S.sel.i] : S.cols[S.sel.i][S.sel.at]; move(S, S.sel, { p: 'home', i: suit(c) }) || (S.sel.p === 'col' && S.cells.some((x, i) => move(S, S.sel, { p: 'cell', i }))); S.sel = null; }
        else if (S.sel && dest && move(S, S.sel, dest)) S.sel = null;
        else S.sel = src;
        App.draw();
      };
      const won = S.home.every(x => x === 13);
      const top = [...S.cells.map((c, i) => c === null ? cardEl(null, { name: 'free cell', on: tap(null, { p: 'cell', i }) }) : cardEl(c, { cls: same(S.sel, { p: 'cell', i }) ? 'sel' : '', on: tap({ p: 'cell', i }) })),
        ...S.home.map((n, i) => n ? cardEl(i * 13 + (n + 11) % 13, { on: tap(null, { p: 'home', i }) }) : cardEl(null, { text: SUITS[i], name: 'home pile', on: tap(null, { p: 'home', i }) }))];
      root.append(felt(h('div', { className: 'msg' }, won ? `Solved in ${S.moves} moves!` : `${S.moves} moves`),
        h('div', { className: 'sol eight' }, top), h('div', { style: 'height:10px' }),
        h('div', { className: 'sol eight' }, S.cols.map((col, i) => h('div', { className: 'col' }, col.length ? col.map((c, at) => cardEl(c, { cls: S.sel?.p === 'col' && S.sel.i === i && at >= S.sel.at ? 'sel' : '', on: tap({ p: 'col', i, at }, { p: 'col', i }) })) : cardEl(null, { name: 'empty column', on: tap(null, { p: 'col', i }) })))),
        h('div', { className: 'row' }, btn('Undo', () => { [S.cells, S.cols, S.home] = JSON.parse(S.hist.pop()); S.sel = null; App.draw(); }, 'ghost', !S.hist.length))));
    }
  };
})();

/* ---------- Spider ---------- */
(() => {
  const low = c => (rank(c) + 1) % 13;
  const movable = col => at => col.slice(at).every((x, i, a) => x.up && (!i || (suit(x.c) === suit(a[i-1].c) && low(x.c) === low(a[i-1].c) - 1)));
  function tidy(S) {
    for (const col of S.cols) {
      if (col.length >= 13 && movable(col)(col.length - 13) && low(col[col.length-13].c) === 12) { col.splice(-13); S.done++; }
      if (col.length) col[col.length-1].up = true;
    }
  }
  const snap = S => S.hist.push(JSON.stringify([S.cols, S.stock, S.done]));
  function move(S, i, at, j) {
    const cs = S.cols[i].slice(at), t = S.cols[j];
    if (i === j || !cs.length || !movable(S.cols[i])(at) || (t.length && low(t[t.length-1].c) !== low(cs[0].c) + 1)) return false;
    snap(S); S.cols[i].splice(at); t.push(...cs); S.moves++; tidy(S); return true;
  }
  Games.spider = {
    cat: 'Dice and solo', name: 'Spider', icon: '✳', colour: '#333f66', blurb: 'Build King-to-Ace runs. 1 or 2 suits.', move,
    rules: 'Build downwards. Only a same-suit run can move together. A full run from King to Ace in one suit is removed; clear all eight to win. Tap a card then a column. Deal adds one card to every column, and needs no column to be empty.',
    init(o, prev) {
      const suits = o?.suits || prev?.suits || 1;
      const d = shuffle(Array.from({ length: 104 }, (_, i) => (suits === 1 ? 2 : i % 2 ? 3 : 2) * 13 + Math.floor(i / 8) % 13));
      const cols = Array.from({ length: 10 }, (_, i) => d.splice(0, i < 4 ? 6 : 5).map((c, k, a) => ({ c, up: k === a.length - 1 })));
      return { suits, cols, stock: d, done: 0, sel: null, hist: [], moves: 0 };
    },
    render(root, S) {
      const tap = (i, at) => () => { if (S.sel && move(S, S.sel[0], S.sel[1], i)) S.sel = null; else S.sel = at !== null && movable(S.cols[i])(at) ? [i, at] : null; App.draw(); };
      root.append(h('div', { className: 'row' }, [1, 2].map(n => btn(`${n} suit${n > 1 ? 's' : ''}`, () => App.restart({ suits: n }), S.suits === n ? '' : 'ghost'))),
        felt(h('div', { className: 'msg' }, S.done === 8 ? 'All runs cleared. You win!' : `Runs ${S.done}/8 · ${S.moves} moves`),
          h('div', { className: 'sol ten' }, S.cols.map((col, i) => h('div', { className: 'col' }, col.length ? col.map((x, at) => x.up ? cardEl(x.c, { cls: S.sel && S.sel[0] === i && at >= S.sel[1] ? 'sel' : '', on: tap(i, at) }) : cardEl(x.c, { down: true })) : cardEl(null, { name: 'empty column', on: tap(i, null) })))),
          h('div', { className: 'row' },
            btn(`Deal (${S.stock.length / 10})`, () => { snap(S); S.cols.forEach(c => c.push({ c: S.stock.pop(), up: true })); S.sel = null; tidy(S); App.draw(); }, '', !S.stock.length || S.cols.some(c => !c.length)),
            btn('Undo', () => { [S.cols, S.stock, S.done] = JSON.parse(S.hist.pop()); S.sel = null; App.draw(); }, 'ghost', !S.hist.length))));
    }
  };
})();

/* ---------- Pyramid ---------- */
(() => {
  const low = c => (rank(c) + 1) % 13 + 1; // A=1 ... K=13
  const idx = (r, k) => r * (r + 1) / 2 + k;
  const exposed = (S, r, k) => S.pyr[idx(r, k)] !== null && (r === 6 || (S.pyr[idx(r+1, k)] === null && S.pyr[idx(r+1, k+1)] === null));
  Games.pyramid = {
    cat: 'Dice and solo', name: 'Pyramid', icon: '△', colour: '#8a5a2b', blurb: 'Pair cards that make 13.',
    rules: 'Remove uncovered cards in pairs that add to 13 (aces 1, jacks 11, queens 12). Kings go alone. Use the pyramid, the top waste card and the stock. You may go through the stock three times. Clear the pyramid to win.',
    init() { const d = deck(); return { pyr: d.splice(0, 28), stock: d, waste: [], sel: null, passes: 1 }; },
    render(root, S) {
      const won = S.pyr.every(x => x === null);
      const remove = at => { if (at.w) S.waste.pop(); else S.pyr[at.i] = null; };
      const tap = at => () => {
        if (low(at.c) === 13) { remove(at); S.sel = null; }
        else if (S.sel && S.sel.c !== at.c && low(S.sel.c) + low(at.c) === 13) { remove(S.sel); remove(at); S.sel = null; }
        else S.sel = S.sel?.c === at.c ? null : at;
        App.draw();
      };
      const rows = [...Array(7).keys()].map(r => h('div', { className: 'prow' }, [...Array(r + 1).keys()].map(k => {
        const c = S.pyr[idx(r, k)];
        if (c === null) return h('div', { className: 'card gap' });
        const free = exposed(S, r, k);
        return cardEl(c, { cls: (free ? '' : 'dim ') + (S.sel?.c === c ? 'sel' : ''), on: free ? tap({ i: idx(r, k), c }) : null });
      })));
      const w = S.waste[S.waste.length-1];
      root.append(felt(h('div', { className: 'msg' }, won ? 'Pyramid cleared. You win!' : 'Make 13.'), h('div', { className: 'pyramid' }, rows),
        h('div', { className: 'row' },
          S.stock.length ? cardEl(0, { down: true, name: 'stock', on: () => { S.waste.push(S.stock.pop()); S.sel = null; App.draw(); } }) : cardEl(null, { text: '↻', name: 'turn waste over', on: () => { if (S.passes < 3) { S.stock = S.waste.reverse(); S.waste = []; S.passes++; App.draw(); } } }),
          w === undefined ? cardEl(null) : cardEl(w, { cls: S.sel?.c === w ? 'sel' : '', on: tap({ w: true, c: w }) }),
          h('div', { className: 'mute' }, `Stock ${S.stock.length} · pass ${S.passes} of 3`))));
    }
  };
})();
