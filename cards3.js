// Partnership helpers: seats 0 (you) + 2 are one side, 1 + 3 the other.
const fourSeats = (S, info) => h('div', { className: 'seats' }, [1, 2, 3].map(p =>
  h('div', { className: 'seat' + (S.turn === p ? ' on' : '') }, h('b', {}, NAMES[p] + (p === 2 && S.partners ? ' (partner)' : '')), h('br'), info(p))));
const trickRow = S => h('div', { className: 'table' }, S.trick.map(t => h('div', { className: 'played' }, cardEl(t.c), h('div', {}, NAMES[t.p]))));

/* ---------- Spades ---------- */
(() => {
  const isSpade = c => suit(c) === 2;
  const beats = (a, b) => suit(a) === suit(b) ? rank(a) > rank(b) : isSpade(a);
  const winner = trick => trick.reduce((w, t) => beats(t.c, w.c) ? t : w);
  function legal(S, p) {
    const hand = S.hands[p];
    if (!S.trick.length) { const non = hand.filter(c => !isSpade(c)); return S.broken || !non.length ? hand : non; }
    const follow = hand.filter(c => suit(c) === suit(S.trick[0].c));
    return follow.length ? follow : hand;
  }
  function estimate(hand) {
    let n = 0;
    const sp = hand.filter(isSpade).length;
    for (const c of hand) {
      const len = hand.filter(x => suit(x) === suit(c)).length;
      if (isSpade(c)) { if (rank(c) >= 9) n += rank(c) >= 11 ? 1 : .6; }
      else if (rank(c) === 12) n += .9; else if (rank(c) === 11 && len >= 2 && len <= 5) n += .6;
    }
    n += Math.max(0, sp - 3) * .7;
    return Math.max(1, Math.min(13, Math.round(n)));
  }
  function bot(S, p) {
    const cards = [...legal(S, p)].sort((a, b) => (isSpade(a) - isSpade(b)) || rank(a) - rank(b));
    const mate = (p + 2) % 4, need = S.bids[p] + S.bids[mate] - S.tricks[p] - S.tricks[mate];
    const nil = S.bids[p] === 0;
    if (!S.trick.length) {
      if (nil) return cards[0];
      return need > 0 ? cards.find(c => !isSpade(c) && rank(c) === 12) ?? cards[0] : cards[0];
    }
    const w = winner(S.trick), winning = cards.filter(c => beats(c, w.c)), losing = cards.filter(c => !beats(c, w.c));
    if (nil) return losing.length ? losing[losing.length - 1] : cards[0];
    if (w.p === mate && S.bids[mate] !== 0 && (rank(w.c) >= 10 || S.trick.length === 3)) return losing[0] ?? cards[0];
    if (need > 0 && winning.length) return S.trick.length === 3 ? winning[0] : winning[winning.length - 1];
    return losing.length ? (need > 0 ? losing[0] : losing[losing.length - 1]) : cards[0];
  }
  function deal(S) {
    const d = deck();
    S.hands = [0,1,2,3].map(p => d.slice(p*13, p*13+13).sort((a, b) => a - b));
    S.bids = [null, null, null, null]; S.tricks = [0,0,0,0]; S.trick = []; S.broken = false; S.played = 0;
    S.phase = 'bid'; S.turn = (S.dealer + 1) % 4; S.msg = '';
  }
  function bid(S, p, n) {
    S.bids[p] = n; S.turn = (p + 1) % 4;
    if (S.bids.every(x => x !== null)) { S.phase = 'play'; S.turn = (S.dealer + 1) % 4; }
  }
  function play(S, p, c) {
    S.hands[p].splice(S.hands[p].indexOf(c), 1); S.trick.push({ p, c }); if (isSpade(c)) S.broken = true;
    S.msg = ''; if (S.trick.length === 4) { S.phase = 'collect'; S.turn = -1; } else S.turn = (p + 1) % 4;
  }
  function collect(S) {
    const w = winner(S.trick).p; S.tricks[w]++; S.trick = []; S.played++; S.turn = w; S.phase = 'play'; S.msg = `${NAMES[w]} took the trick.`;
    if (S.played < 13) return;
    for (const t of [0, 1]) {
      const seats = [t, t + 2];
      const want = seats.reduce((a, p) => a + S.bids[p], 0);
      const made = seats.reduce((a, p) => a + (S.bids[p] ? S.tricks[p] : 0), 0);
      const nilBags = seats.reduce((a, p) => a + (S.bids[p] ? 0 : S.tricks[p]), 0);
      let pts = 0, bags = nilBags;
      for (const p of seats) if (S.bids[p] === 0) pts += S.tricks[p] ? -100 : 100;
      if (want) { if (made >= want) { pts += want * 10; bags += made - want; } else pts -= want * 10; }
      pts += bags; S.bags[t] += bags; if (S.bags[t] >= 10) { S.bags[t] -= 10; pts -= 100; }
      S.score[t] += pts;
    }
    S.phase = 'over'; S.turn = -1;
    S.done = Math.max(...S.score) >= 500 && S.score[0] !== S.score[1];
    S.msg = S.done ? (S.score[0] > S.score[1] ? 'Your team wins!' : 'Their team wins.') : 'Round over.';
  }
  Games.spades = {
    cat: 'Cards', name: 'Spades', icon: '♤', colour: '#27406b', blurb: 'Bid and make it, with a partner.',
    rules: 'You and North play against West and East. Bid how many tricks you expect to take (0 is nil). Follow suit if you can; spades are trumps and cannot be led until one has been played. Make your team bid for 10 a trick; extra tricks are bags, and 10 bags cost 100. Nil is worth 100 either way. First team to 500 wins.',
    init() { const S = { score: [0,0], bags: [0,0], dealer: rnd(4), partners: true, done: false }; deal(S); return S; },
    render(root, S) {
      const can = S.phase === 'play' && S.turn === 0 ? legal(S, 0) : [];
      const say = p => S.bids[p] === null ? 'bidding' : `${S.tricks[p]} of ${S.bids[p]}`;
      const felt = h('div', { className: 'felt' },
        h('div', { className: 'mute' }, `Your team ${S.score[0]} · Their team ${S.score[1]}`),
        fourSeats(S, say), trickRow(S),
        h('div', { className: 'msg' }, S.msg || (S.turn === 0 ? (S.phase === 'bid' ? 'Your bid?' : 'Your turn.') : '')),
        S.bids[0] !== null ? h('div', { className: 'mute' }, `You: ${say(0)}`) : null,
        h('div', { className: 'hand' }, S.hands[0].map(c => cardEl(c, { cls: can.length && !can.includes(c) ? 'dim' : '', on: () => { if (can.includes(c)) { play(S, 0, c); App.draw(); } } }))));
      if (S.phase === 'bid' && S.turn === 0) felt.append(h('div', { className: 'row' }, [...Array(14).keys()].map(n => btn(n ? String(n) : 'Nil', () => { bid(S, 0, n); App.draw(); }, 'ghost'))));
      if (S.phase === 'over') felt.append(h('div', { className: 'row' }, btn(S.done ? 'Play again' : 'Next round', () => { if (S.done) return App.restart(); S.dealer = (S.dealer + 1) % 4; deal(S); App.draw(); })));
      root.append(felt);
    },
    tick(S) {
      if (S.phase === 'collect') App.later(() => collect(S), 1100);
      else if (S.turn > 0 && S.phase === 'bid') App.later(() => bid(S, S.turn, estimate(S.hands[S.turn])), 500);
      else if (S.turn > 0 && S.phase === 'play') App.later(() => play(S, S.turn, bot(S, S.turn)), 550);
    }
  };
})();

/* ---------- Euchre ---------- */
(() => {
  const same = s => [3, 2, 1, 0].indexOf(s) >= 0 ? { 0: 2, 2: 0, 1: 3, 3: 1 }[s] : s; // other suit of the same colour
  const isJack = c => rank(c) === 9;
  const eff = (c, t) => isJack(c) && suit(c) === same(t) ? t : suit(c);
  function power(c, t, lead) {
    if (isJack(c) && suit(c) === t) return 200;
    if (isJack(c) && suit(c) === same(t)) return 199;
    if (suit(c) === t) return 100 + rank(c);
    return eff(c, t) === lead ? 50 + rank(c) : rank(c);
  }
  const winner = (trick, t) => { const lead = eff(trick[0].c, t); return trick.reduce((w, x) => power(x.c, t, lead) > power(w.c, t, lead) ? x : w); };
  const legal = (S, p) => { if (!S.trick.length) return S.hands[p]; const lead = eff(S.trick[0].c, S.trump), f = S.hands[p].filter(c => eff(c, S.trump) === lead); return f.length ? f : S.hands[p]; };
  const strength = (hand, t) => hand.reduce((a, c) => a + (power(c, t, -1) >= 100 ? (power(c, t, -1) >= 199 ? 2 : power(c, t, -1) >= 110 ? 1.3 : 1) : rank(c) === 12 ? .9 : 0), 0);
  const low = (cards, t) => [...cards].sort((a, b) => power(a, t, -1) - power(b, t, -1))[0];
  function deal(S) {
    const d = shuffle([0,1,2,3].flatMap(s => [7,8,9,10,11,12].map(r => s*13 + r)));
    S.hands = [0,1,2,3].map(p => d.slice(p*5, p*5+5).sort((a, b) => a - b));
    S.up = d[20]; S.trump = null; S.maker = null; S.trick = []; S.tricks = [0, 0]; S.passes = 0;
    S.phase = 'order'; S.turn = (S.dealer + 1) % 4; S.msg = `${NAMES[S.dealer]} dealt.`;
  }
  const start = S => { S.phase = 'play'; S.turn = (S.dealer + 1) % 4; };
  function call(S, p, t) { // t = suit, or null to pass
    if (t === null) {
      S.passes++; S.turn = (p + 1) % 4; S.msg = `${NAMES[p]} passed.`;
      if (S.passes === 4) { S.phase = 'name'; S.turn = (S.dealer + 1) % 4; }
      return;
    }
    S.trump = t; S.maker = p; S.msg = `${NAMES[p]} made ${SUITS[t]} trumps.`;
    if (S.phase === 'order') {
      S.hands[S.dealer].push(S.up);
      if (S.dealer === 0) { S.phase = 'discard'; S.turn = 0; return; }
      const hand = S.hands[S.dealer]; hand.splice(hand.indexOf(low(hand, t)), 1);
    }
    start(S);
  }
  function botCall(S, p) {
    if (S.phase === 'order') {
      const mine = p === S.dealer ? [...S.hands[p], S.up] : S.hands[p];
      let v = strength(mine, suit(S.up)); if (p !== S.dealer && (p + 2) % 4 === S.dealer) v += .7; else if (p !== S.dealer) v -= .5;
      return call(S, p, v >= 2.9 ? suit(S.up) : null);
    }
    const best = [0,1,2,3].filter(s => s !== suit(S.up)).map(s => [strength(S.hands[p], s), s]).sort((a, b) => b[0] - a[0])[0];
    call(S, p, best[0] >= 2.4 || p === S.dealer ? best[1] : null);
  }
  function play(S, p, c) {
    S.hands[p].splice(S.hands[p].indexOf(c), 1); S.trick.push({ p, c }); S.msg = '';
    if (S.trick.length === 4) { S.phase = 'collect'; S.turn = -1; } else S.turn = (p + 1) % 4;
  }
  function bot(S, p) {
    const t = S.trump, cards = legal(S, p);
    if (!S.trick.length) {
      const boss = cards.find(c => power(c, t, -1) >= 199 || (power(c, t, -1) < 100 && rank(c) === 12));
      return boss ?? low(cards, t);
    }
    const lead = eff(S.trick[0].c, t), w = winner(S.trick, t);
    const win = cards.filter(c => power(c, t, lead) > power(w.c, t, lead));
    if (w.p === (p + 2) % 4 && power(w.c, t, lead) >= 60) return low(cards, t);
    return win.length ? low(win, t) : low(cards, t);
  }
  function collect(S) {
    const w = winner(S.trick, S.trump).p; S.tricks[w % 2]++; S.trick = []; S.turn = w; S.phase = 'play'; S.msg = `${NAMES[w]} took the trick.`;
    if (S.tricks[0] + S.tricks[1] < 5) return;
    const team = S.maker % 2, won = S.tricks[team];
    const side = won >= 3 ? team : 1 - team, pts = won === 5 ? 2 : won >= 3 ? 1 : 2;
    S.score[side] += pts; S.phase = 'over'; S.turn = -1; S.done = S.score[side] >= 10;
    S.msg = `${side ? 'Their' : 'Your'} team scores ${pts}${won < 3 ? ' (euchre!)' : ''}.` + (S.done ? (side ? ' They win.' : ' You win!') : '');
  }
  Games.euchre = {
    cat: 'Cards', name: 'Euchre', icon: '♡', colour: '#7a2e2e', blurb: 'Quick trumps with a partner.',
    rules: 'You and North play West and East with 9 to A. Order up the turned card as trumps or pass; if all pass, name another suit (the dealer must). The jack of trumps is highest, then the other jack of the same colour. The calling side needs 3 of 5 tricks for 1 point, 2 for all five; fail and the others get 2. First to 10. Going alone is not included.',
    init() { const S = { score: [0,0], dealer: rnd(4), partners: true, done: false }; deal(S); return S; },
    render(root, S) {
      const can = S.phase === 'play' && S.turn === 0 ? legal(S, 0) : [];
      const felt = h('div', { className: 'felt' },
        h('div', { className: 'mute' }, `Your team ${S.score[0]} · Their team ${S.score[1]}${S.trump !== null ? ` · Trumps ${SUITS[S.trump]} · Tricks ${S.tricks[0]}–${S.tricks[1]}` : ''}`),
        fourSeats(S, p => `${S.hands[p].length} card${S.hands[p].length === 1 ? "" : "s"}${p === S.dealer ? ' · dealer' : ''}`),
        S.phase === 'order' || S.phase === 'name' ? h('div', { className: 'table' }, cardEl(S.up, { cls: S.phase === 'name' ? 'dim' : '' })) : trickRow(S),
        h('div', { className: 'msg' }, S.phase === 'discard' ? 'You took the card. Tap one to discard.' : S.msg || (S.turn === 0 ? 'Your turn.' : '')),
        h('div', { className: 'hand' }, S.hands[0].map(c => cardEl(c, { cls: can.length && !can.includes(c) ? 'dim' : '', on: () => {
          if (S.phase === 'discard') { S.hands[0].splice(S.hands[0].indexOf(c), 1); start(S); } else if (can.includes(c)) play(S, 0, c);
          App.draw();
        } }))));
      const go = t => () => { call(S, 0, t); App.draw(); };
      if (S.turn === 0 && S.phase === 'order') felt.append(h('div', { className: 'row' }, btn(`Order up ${SUITS[suit(S.up)]}`, go(suit(S.up))), btn('Pass', go(null), 'ghost')));
      if (S.turn === 0 && S.phase === 'name') felt.append(h('div', { className: 'row' }, [0,1,2,3].filter(s => s !== suit(S.up)).map(s => btn(`Call ${SUITS[s]}`, go(s))), S.dealer !== 0 ? btn('Pass', go(null), 'ghost') : null));
      if (S.phase === 'over') felt.append(h('div', { className: 'row' }, btn(S.done ? 'Play again' : 'Next hand', () => { if (S.done) return App.restart(); S.dealer = (S.dealer + 1) % 4; deal(S); App.draw(); })));
      root.append(felt);
    },
    tick(S) {
      if (S.phase === 'collect') App.later(() => collect(S), 1100);
      else if (S.turn > 0 && (S.phase === 'order' || S.phase === 'name')) App.later(() => botCall(S, S.turn), 650);
      else if (S.turn > 0 && S.phase === 'play') App.later(() => play(S, S.turn, bot(S, S.turn)), 600);
    }
  };
})();

/* ---------- President ---------- */
(() => {
  const v = c => (rank(c) + 12) % 13; // 3 low ... 2 high
  const sortHand = x => x.sort((a, b) => v(a) - v(b) || a - b);
  const TITLES = ['President', 'Vice President', 'Vice Scum', 'Scum'];
  const groups = hand => Object.values(hand.reduce((g, c) => ((g[v(c)] ||= []).push(c), g), {}));
  function bot(S, p) {
    const gs = groups(S.hands[p]);
    if (!S.last) return gs.sort((a, b) => v(a[0]) - v(b[0]))[0];
    const fit = gs.filter(g => g.length >= S.last.n && v(g[0]) > S.last.v).sort((a, b) => (a.length !== S.last.n) - (b.length !== S.last.n) || v(a[0]) - v(b[0]));
    if (!fit.length) return null;
    const pick = fit[0];
    if (S.hands[p].length > 6 && (v(pick[0]) === 12 || pick.length > S.last.n)) return null;
    return pick.slice(0, S.last.n);
  }
  function deal(S) {
    const d = deck();
    S.hands = [0,1,2,3].map(p => sortHand(d.slice(p*13, p*13+13)));
    let note = '';
    if (S.order.length === 4) {
      const [pres, vice, vscum, scum] = S.order;
      for (const [hi, lo, n] of [[pres, scum, 2], [vice, vscum, 1]]) {
        const up = S.hands[lo].splice(-n), down = S.hands[hi].splice(0, n);
        S.hands[hi].push(...up); S.hands[lo].push(...down); sortHand(S.hands[hi]); sortHand(S.hands[lo]);
      }
      note = `Cards were swapped. You were ${TITLES[S.order.indexOf(0)]}. `;
      S.turn = scum;
    } else S.turn = S.hands.findIndex(x => x.includes(13 + 1));
    S.order = []; S.last = null; S.shown = []; S.passed = [false, false, false, false]; S.sel = []; S.over = false; S.msg = note;
  }
  const active = (S, p) => S.hands[p].length && !S.passed[p];
  function advance(S, from) {
    for (let k = 1; k <= 4; k++) {
      const p = (from + k) % 4;
      if (p === S.owner) break;
      if (active(S, p)) { S.turn = p; return; }
    }
    // everyone else passed: clear the pile
    S.last = null; S.shown = []; S.passed = [false, false, false, false];
    let p = S.owner; while (!S.hands[p].length) p = (p + 1) % 4;
    S.turn = p; S.msg = `${NAMES[p]} ${p ? 'leads' : 'lead'} a new pile.`;
  }
  function play(S, p, cs) {
    S.msg = '';
    if (!cs) { S.passed[p] = true; return advance(S, p); }
    S.hands[p] = S.hands[p].filter(c => !cs.includes(c)); S.last = { n: cs.length, v: v(cs[0]) }; S.shown = cs; S.owner = p;
    if (!S.hands[p].length) {
      S.order.push(p);
      if (S.order.length === 3) {
        S.order.push([0,1,2,3].find(x => !S.order.includes(x)));
        S.order.forEach((x, i) => S.score[x] += 3 - i);
        S.over = true; S.turn = -1; S.done = Math.max(...S.score) >= 11;
        const best = S.score.indexOf(Math.max(...S.score));
        S.msg = `You finished as ${TITLES[S.order.indexOf(0)]}.` + (S.done ? ` ${best ? NAMES[best] + ' wins' : 'You win'} the match.` : '');
        return;
      }
    }
    advance(S, p);
  }
  Games.president = {
    cat: 'Cards', name: 'President', icon: '♔', colour: '#8a6d1f', blurb: 'Climb the ranks. 3 computer players.',
    rules: 'Cards rank 3 (low) up to A, then 2. Lead one card or a set of the same rank; others must play the same number of a higher rank or pass until the pile clears. Finishing order sets your title. Next round the Scum hands the President their two best cards for two poor ones, and the vices swap one. Places score 3, 2, 1, 0; first to 11 wins.',
    init() { const S = { score: [0,0,0,0], order: [], owner: 0 }; deal(S); return S; },
    render(root, S) {
      const mine = S.turn === 0 && !S.over;
      const okSel = mine && S.sel.length && S.sel.every(c => v(c) === v(S.sel[0])) && (!S.last || (S.sel.length === S.last.n && v(S.sel[0]) > S.last.v));
      root.append(h('div', { className: 'felt' },
        fourSeats(S, p => `${S.hands[p].length} cards · ${S.score[p]} pts${S.passed[p] ? ' · passed' : ''}`),
        h('div', { className: 'table' }, S.shown.map(c => cardEl(c))),
        h('div', { className: 'msg' }, S.msg || (mine ? (S.last ? 'Beat it or pass.' : 'You lead.') : '')),
        h('div', { className: 'mute' }, `You: ${S.score[0]} pts`),
        h('div', { className: 'hand' }, S.hands[0].map(c => cardEl(c, { cls: S.sel.includes(c) ? 'sel' : '', on: () => { const i = S.sel.indexOf(c); i >= 0 ? S.sel.splice(i, 1) : S.sel.push(c); App.draw(); } }))),
        h('div', { className: 'row' }, S.over ? btn(S.done ? 'Play again' : 'Next round', () => { if (S.done) return App.restart(); deal(S); App.draw(); }) : [
          btn('Play', () => { const cs = S.sel; S.sel = []; play(S, 0, cs); App.draw(); }, '', !okSel),
          btn('Pass', () => { S.sel = []; play(S, 0, null); App.draw(); }, 'ghost', !mine || !S.last)])));
    },
    tick(S) { if (!S.over && S.turn > 0) App.later(() => play(S, S.turn, bot(S, S.turn)), 700); }
  };
})();

/* ---------- Speed ---------- */
(() => {
  const next = (a, b) => { const d = Math.abs(rank(a) - rank(b)); return d === 1 || d === 12; };
  const fill = (S, p) => { while (S.hands[p].length < 5 && S.draws[p].length) S.hands[p].push(S.draws[p].pop()); };
  const moves = (S, p) => S.hands[p].flatMap(c => [0, 1].filter(i => next(c, S.piles[i][S.piles[i].length - 1])).map(i => [c, i]));
  const stuck = S => !moves(S, 0).length && !moves(S, 1).length;
  function play(S, p, c, i) {
    S.hands[p].splice(S.hands[p].indexOf(c), 1); S.piles[i].push(c); fill(S, p); S.sel = null;
    if (!S.hands[p].length) { S.over = true; S.msg = p ? 'The computer wins.' : 'You win!'; }
  }
  function flip(S) {
    if (!S.sides[0].length) { // recycle the centre piles
      const rest = shuffle(S.piles.flatMap(x => x.splice(0, x.length - 1)));
      S.sides = [rest.filter((_, i) => i % 2 === 0), rest.filter((_, i) => i % 2 === 1)];
    }
    [0, 1].forEach(i => { const c = S.sides[i].pop() ?? S.sides[1 - i].pop(); if (c !== undefined) S.piles[i].push(c); else S.piles[i] = shuffle(S.piles[i]); });
    S.msg = 'New cards in the middle.';
  }
  const WAIT = { 1: 3200, 2: 2000, 3: 1100 };
  Games.speed = {
    cat: 'Cards', name: 'Speed', icon: '»', colour: '#a0522d', blurb: 'Race the computer to empty your hand.',
    rules: 'No turns. Play a card one higher or lower than either middle card (A and K connect): tap your card, then a pile if both fit. Your hand refills to five. When neither side can play, flip two new cards. First to run out wins.',
    init(o, prev) {
      const d = deck(), S = { level: prev?.level || 2, hands: [[], []], draws: [d.splice(0, 20), d.splice(0, 20)], sides: [d.splice(0, 5), d.splice(0, 5)], piles: [[d.pop()], [d.pop()]], sel: null, over: false, started: false, botAt: 0, msg: 'Press Start when ready.' };
      fill(S, 0); fill(S, 1); return S;
    },
    render(root, S) {
      const top = i => S.piles[i][S.piles[i].length - 1];
      const tapPile = i => () => { if (S.started && !S.over && S.sel !== null && next(S.sel, top(i))) { play(S, 0, S.sel, i); App.draw(); } };
      root.append(levelRow(S), h('div', { className: 'felt' },
        h('div', { className: 'mute' }, `Computer: ${S.hands[1].length + S.draws[1].length} cards`),
        h('div', { className: 'hand' }, S.hands[1].map(c => cardEl(c, { down: true }))),
        h('div', { className: 'table' }, [0, 1].map(i => cardEl(S.started ? top(i) : 0, { down: !S.started, on: tapPile(i), name: 'middle pile' }))),
        h('div', { className: 'msg' }, S.msg),
        h('div', { className: 'mute' }, `You: ${S.hands[0].length + S.draws[0].length} cards`),
        h('div', { className: 'hand' }, S.hands[0].map(c => cardEl(c, { cls: S.sel === c ? 'sel' : '', on: () => {
          if (!S.started || S.over) return;
          const fits = [0, 1].filter(i => next(c, top(i)));
          if (fits.length === 1) play(S, 0, c, fits[0]); else S.sel = fits.length ? c : null;
          App.draw();
        } }))),
        h('div', { className: 'row' }, S.over ? btn('Play again', () => App.restart()) :
          !S.started ? btn('Start', () => { S.started = true; S.botAt = Date.now() + WAIT[S.level]; S.msg = ''; App.draw(); }) :
          stuck(S) ? btn('Flip new cards', () => { flip(S); S.botAt = Date.now() + WAIT[S.level]; App.draw(); }) : null)));
    },
    tick(S) { // the computer keeps its own clock, so your taps do not delay it
      if (!S.started || S.over || !moves(S, 1).length) return;
      if (!S.botAt || S.botAt < Date.now() - 5000) S.botAt = Date.now() + WAIT[S.level];
      App.later(() => { const m = moves(S, 1)[0]; if (m) { play(S, 1, ...m); S.botAt = Date.now() + WAIT[S.level]; } }, Math.max(0, S.botAt - Date.now()));
    }
  };
})();
