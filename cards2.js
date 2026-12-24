/* ---------- Cribbage ---------- */
(() => {
  const val = c => Math.min(grank(c) + 1, 10);
  function show(hand, cut, crib) {
    const all = cut === null ? hand : [...hand, cut]; let s = 0;
    for (let mask = 1; mask < 1 << all.length; mask++) if (all.reduce((t, c, i) => t + (mask >> i & 1 ? val(c) : 0), 0) === 15) s += 2;
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) if (grank(all[i]) === grank(all[j])) s += 2;
    const n = Array(13).fill(0); all.forEach(c => n[grank(c)]++);
    for (let i = 0; i < 13;) { let len = 0, mult = 1; while (n[i + len]) { mult *= n[i + len]; len++; } if (len >= 3) s += len * mult; i += len || 1; }
    if (hand.length === 4 && hand.every(c => suit(c) === suit(hand[0]))) { if (cut !== null && suit(cut) === suit(hand[0])) s += 5; else if (!crib) s += 4; }
    if (cut !== null && hand.some(c => grank(c) === 10 && suit(c) === suit(cut))) s += 1;
    return s;
  }
  function peg(pile) { // points for the card just added to the pile
    const t = pile.reduce((a, c) => a + val(c), 0); let s = t === 15 || t === 31 ? 2 : 0;
    let same = 1; while (same < pile.length && grank(pile[pile.length - 1 - same]) === grank(pile[pile.length - 1])) same++;
    s += [0, 0, 2, 6, 12][same];
    for (let n = pile.length; n >= 3; n--) {
      const r = pile.slice(-n).map(grank).sort((a, b) => a - b);
      if (r.every((x, i) => !i || x === r[i - 1] + 1)) { s += n; break; }
    }
    return s;
  }
  function discard(hand, myCrib) {
    let best = null, top = -Infinity;
    const rest = [...Array(52).keys()].filter(c => !hand.includes(c));
    for (const keep of combos(hand, 4)) {
      const out = hand.filter(c => !keep.includes(c));
      const crib = show(out, null, true) + (out.some(c => grank(c) === 4) ? 2 : 0) + (Math.abs(grank(out[0]) - grank(out[1])) < 3 ? 1 : 0);
      const v = rest.reduce((a, cut) => a + show(keep, cut, false), 0) / rest.length + (myCrib ? crib : -crib);
      if (v > top) { top = v; best = out; }
    }
    return best;
  }
  const who = p => p ? 'Computer' : 'You';
  function add(S, p, n) { if (!n || S.phase === 'over') return; S.score[p] += n; if (S.score[p] >= 121) { S.score[p] = 121; S.phase = 'over'; S.msg = p ? 'The computer reached 121 and wins.' : 'You reached 121 and win!'; } }
  function deal(S) {
    const d = deck(); S.hands = [d.splice(0, 6).sort((a, b) => grank(a) - grank(b)), d.splice(0, 6)];
    S.cut = null; S.starter = d[0]; S.crib = []; S.sel = []; S.pile = []; S.played = [[], []]; S.phase = 'discard';
    S.msg = `${S.dealer ? 'Computer deals' : 'You deal'}. Pick 2 cards for ${S.dealer ? 'the computer’s' : 'your'} crib.`;
  }
  const total = S => S.pile.reduce((a, c) => a + val(c), 0);
  const can = (S, p) => S.hands[p].filter(c => !S.played[p].includes(c) && total(S) + val(c) <= 31);
  const left = (S, p) => S.hands[p].length - S.played[p].length;
  function lay(S, p, c) {
    S.played[p].push(c); S.pile.push(c); S.lastBy = p;
    const n = peg(S.pile); S.msg = n ? `${who(p)} pegged ${n}.` : ''; add(S, p, n);
    advance(S, p);
  }
  function advance(S, p) {
    if (S.phase === 'over') return;
    const o = 1 - p;
    if (can(S, o).length) { S.turn = o; return; }
    if (can(S, p).length) { S.turn = p; return; }
    if (total(S) !== 31) { add(S, S.lastBy, 1); S.msg += ` ${who(S.lastBy)} got 1 for the last card.`; }
    if (S.phase === 'over') return;
    if (!left(S, 0) && !left(S, 1)) { S.phase = 'counting'; S.turn = -1; return; }
    S.turn = left(S, 1 - S.lastBy) ? 1 - S.lastBy : S.lastBy; S.phase = 'reset';
  }
  function count(S) { // non-dealer first, then dealer, then crib
    const nd = 1 - S.dealer, a = show(S.hands[nd], S.cut, false), b = show(S.hands[S.dealer], S.cut, false), c = show(S.crib, S.cut, true);
    S.phase = 'counted'; S.msg = `${who(nd)}: ${a}. ${who(S.dealer)}: ${b}, crib ${c}.`;
    const note = S.msg;
    add(S, nd, a); add(S, S.dealer, b); add(S, S.dealer, c);
    if (S.phase === 'over') S.msg = `${note} ${S.msg}`;
  }
  Games.cribbage = {
    cat: 'Cards', name: 'Cribbage', icon: '♧', colour: '#6b3d6e', blurb: 'Peg your way to 121.', show, peg,
    rules: 'Each gets 6 cards and puts 2 in the dealer’s crib. Play cards in turn, keeping the running total at 31 or less, scoring for 15, 31, pairs and runs. Then count hands and crib: each 15 is 2, pairs 2, runs 1 a card, flush 4 or 5, and the jack matching the cut suit 1. A jack cut gives the dealer 2. First to 121 wins.',
    init() { const S = { score: [0, 0], dealer: rnd(2), turn: -1, lastBy: 0 }; deal(S); return S; },
    render(root, S) {
      const showing = S.phase === 'counted' || S.phase === 'over';
      const legal = S.phase === 'play' && S.turn === 0 ? can(S, 0) : [];
      const mine = S.phase === 'discard' || showing ? S.hands[0] : S.hands[0].filter(c => !S.played[0].includes(c));
      const felt = h('div', { className: 'felt' },
        h('div', { className: 'mute' }, `Computer ${S.score[1]} · You ${S.score[0]}`),
        h('div', { className: 'hand' }, (showing ? S.hands[1] : S.hands[1].slice(S.played[1].length)).map(c => showing ? cardEl(c) : cardEl(c, { down: true }))),
        h('div', { className: 'table' },
          S.cut === null ? cardEl(0, { down: true, name: 'starter card' }) : h('div', { className: 'played' }, cardEl(S.cut), h('div', {}, 'Cut')),
          showing ? [h('div', { className: 'mute' }, 'Crib'), S.crib.map(c => cardEl(c))] : S.pile.map(c => cardEl(c))),
        h('div', { className: 'msg' }, S.msg),
        S.phase === 'play' || S.phase === 'reset' ? h('div', { className: 'mute' }, `Count: ${total(S)}`) : null,
        h('div', { className: 'hand' }, mine.map(c => cardEl(c, { cls: S.sel.includes(c) ? 'sel' : S.phase === 'play' && !legal.includes(c) ? 'dim' : '', on: () => {
          if (S.phase === 'discard') { const i = S.sel.indexOf(c); if (i >= 0) S.sel.splice(i, 1); else if (S.sel.length < 2) S.sel.push(c); }
          else if (legal.includes(c)) lay(S, 0, c);
          App.draw();
        } }))),
        h('div', { className: 'row' },
          S.phase === 'discard' ? btn('Send to crib', () => {
            const cpu = discard(S.hands[1], S.dealer === 1);
            S.crib = [...S.sel, ...cpu]; S.hands[0] = S.hands[0].filter(c => !S.sel.includes(c)); S.hands[1] = S.hands[1].filter(c => !cpu.includes(c));
            S.sel = []; S.cut = S.starter; S.phase = 'play'; S.turn = 1 - S.dealer; S.msg = '';
            if (grank(S.cut) === 10) { S.msg = `${who(S.dealer)} got 2 for the jack.`; add(S, S.dealer, 2); }
            App.draw();
          }, '', S.sel.length !== 2) : null,
          S.phase === 'reset' ? btn('Continue', () => { S.pile = []; S.phase = 'play'; S.msg = ''; App.draw(); }) : null,
          S.phase === 'counting' ? btn('Count hands', () => { count(S); App.draw(); }) : null,
          S.phase === 'counted' ? btn('Next deal', () => { S.dealer = 1 - S.dealer; deal(S); App.draw(); }) : null,
          S.phase === 'over' ? btn('Play again', () => App.restart()) : null));
      root.append(felt);
    },
    tick(S) {
      if (S.phase === 'play' && S.turn === 1) App.later(() => {
        const opts = can(S, 1);
        const rate = c => { const pile = [...S.pile, c], t = total(S) + val(c); return peg(pile) * 10 - (t === 5 || t === 21 ? 4 : 0) + val(c) * .1; };
        lay(S, 1, opts.sort((a, b) => rate(b) - rate(a))[0]);
      }, 800);
    }
  };
})();

/* ---------- Crazy Eights ---------- */
(() => {
  const isEight = c => rank(c) === 6;
  const fits = (S, c) => isEight(c) || suit(c) === S.suit || rank(c) === rank(S.pile[S.pile.length - 1]);
  const pts = c => isEight(c) ? 50 : rank(c) === 12 ? 1 : Math.min(rank(c) + 2, 10);
  function refill(S) { if (!S.stock.length && S.pile.length > 1) { const top = S.pile.pop(); S.stock = shuffle(S.pile); S.pile = [top]; } }
  function play(S, p, c, chosen) {
    S.hands[p].splice(S.hands[p].indexOf(c), 1); S.pile.push(c); S.suit = chosen ?? suit(c); S.wild = null; S.drew = false;
    S.msg = `${p ? 'Computer' : 'You'} played ${label(c)}${chosen !== undefined && chosen !== null ? ', calling ' + SUITS[chosen] : ''}.`;
    if (!S.hands[p].length) { const n = S.hands[1 - p].reduce((a, x) => a + pts(x), 0); S.score[p] += n; S.over = true; S.done = S.score[p] >= 100; S.msg = `${p ? 'Computer scores' : 'You score'} ${n}.${S.done ? (p ? ' The computer wins.' : ' You win!') : ''}`; }
    else S.turn = 1 - p;
  }
  const draw = (S, p) => { refill(S); if (S.stock.length) S.hands[p].push(S.stock.pop()); S.drew = true; };
  const pass = S => { S.msg = `${S.turn ? 'Computer' : 'You'} passed.`; S.turn = 1 - S.turn; S.drew = false; };
  Games.eights = {
    cat: 'Cards', name: 'Crazy Eights', icon: '✱', colour: '#2b7a6f', blurb: 'Match suit or rank. Eights are wild.',
    rules: 'Play a card matching the suit or rank on top. An 8 goes on anything and names the next suit. If you cannot or would rather not play, draw one card, then play or pass. Going out scores the other hand: 8s 50, pictures and tens 10, aces 1, others face value. First to 100 wins.',
    init(o, prev) {
      const d = deck(), hands = [d.splice(0, 7), d.splice(0, 7)];
      let i = d.findIndex(c => !isEight(c)); const first = d.splice(i, 1)[0];
      return { hands, stock: d, pile: [first], suit: suit(first), turn: 0, wild: null, drew: false, over: false, done: false, score: prev?.score && !prev.done ? prev.score : [0, 0], msg: 'Your turn.' };
    },
    render(root, S) {
      const mine = S.turn === 0 && !S.over, top = S.pile[S.pile.length - 1];
      root.append(h('div', { className: 'felt' },
        h('div', { className: 'mute' }, `Computer ${S.score[1]} · ${S.hands[1].length} cards`),
        h('div', { className: 'hand' }, S.hands[1].map(c => cardEl(c, { down: true }))),
        h('div', { className: 'table' }, cardEl(0, { down: true, name: 'stock' }), cardEl(top), h('div', {}, `Suit: ${SUITS[S.suit]}`)),
        h('div', { className: 'msg' }, S.msg),
        h('div', { className: 'mute' }, `You ${S.score[0]}`),
        h('div', { className: 'hand' }, [...S.hands[0]].sort((a, b) => a - b).map(c => cardEl(c, { cls: S.wild === c ? 'sel' : mine && !fits(S, c) ? 'dim' : '', on: () => {
          if (!mine || !fits(S, c)) return;
          if (isEight(c)) S.wild = c; else play(S, 0, c);
          App.draw();
        } }))),
        h('div', { className: 'row' },
          S.over ? btn(S.done ? 'Play again' : 'Next hand', () => App.restart()) :
          S.wild !== null ? ['Call', SUITS.map((s, i) => btn(s, () => { play(S, 0, S.wild, i); App.draw(); }, 'ghost'))] :
          !mine ? null : S.drew ? btn('Pass', () => { pass(S); App.draw(); }, 'ghost') : btn('Draw a card', () => { draw(S, 0); App.draw(); }, 'ghost'))));
    },
    tick(S) {
      if (S.turn !== 1 || S.over) return;
      App.later(() => {
        const hand = S.hands[1], ok = hand.filter(c => fits(S, c)), plain = ok.filter(c => !isEight(c));
        const bySuit = s => hand.filter(c => suit(c) === s && !isEight(c)).length;
        if (plain.length) play(S, 1, plain.sort((a, b) => bySuit(suit(b)) - bySuit(suit(a)) || pts(b) - pts(a))[0]);
        else if (ok.length) play(S, 1, ok[0], [0, 1, 2, 3].sort((a, b) => bySuit(b) - bySuit(a))[0]);
        else if (!S.drew) draw(S, 1);
        else pass(S);
      }, 800);
    }
  };
})();

/* ---------- Go Fish ---------- */
(() => {
  function books(S, p) {
    for (let r = 0; r < 13; r++) if (S.hands[p].filter(c => rank(c) === r).length === 4) { S.hands[p] = S.hands[p].filter(c => rank(c) !== r); S.books[p].push(r); }
  }
  const over = S => S.books[0].length + S.books[1].length === 13;
  function refill(S, p) { while (!S.hands[p].length && S.stock.length) S.hands[p].push(...S.stock.splice(-5)); }
  function ask(S, p, r) {
    const o = 1 - p, got = S.hands[o].filter(c => rank(c) === r), me = p ? 'Computer' : 'You';
    if (p === 0) S.known.push(r);
    let again = false;
    if (got.length) { S.hands[o] = S.hands[o].filter(c => rank(c) !== r); S.hands[p].push(...got); again = true; S.msg = `${me} asked for ${RANKS[r]}s and got ${got.length}.`; if (p) S.known = S.known.filter(x => x !== r); }
    else {
      const c = S.stock.pop(); if (c !== undefined) S.hands[p].push(c);
      again = c !== undefined && rank(c) === r;
      S.msg = `${me} asked for ${RANKS[r]}s. Go fish!${again ? ' Drew it, so go again.' : ''}`;
    }
    books(S, 0); books(S, 1);
    S.known = S.known.filter(x => !S.books[0].includes(x) && !S.books[1].includes(x));
    refill(S, 0); refill(S, 1);
    S.turn = again ? p : o;
    if (!S.hands[S.turn].length) S.turn = 1 - S.turn;
  }
  Games.gofish = {
    cat: 'Cards', name: 'Go Fish', icon: '≋', colour: '#2f7fa3', blurb: 'Collect the most sets of four.',
    rules: 'Ask for a rank you already hold by tapping it. If the computer has any you get them all and go again; if not, you draw. Four of a rank makes a book. Most books after all 13 are made wins.',
    init() { const d = deck(); const S = { hands: [d.splice(0, 7), d.splice(0, 7)], stock: d, books: [[], []], known: [], turn: 0, msg: 'Tap a card to ask for its rank.' }; books(S, 0); books(S, 1); return S; },
    render(root, S) {
      const done = over(S), a = S.books[0].length, b = S.books[1].length;
      root.append(h('div', { className: 'felt' },
        h('div', { className: 'mute' }, `Computer · ${b} books ${S.books[1].map(r => RANKS[r]).join(' ')}`),
        h('div', { className: 'hand' }, S.hands[1].map(c => cardEl(c, { down: true }))),
        h('div', { className: 'table' }, S.stock.length ? cardEl(0, { down: true, name: 'stock' }) : null, h('div', {}, `${S.stock.length} left in the pond`)),
        h('div', { className: 'msg' }, done ? (a > b ? 'You win!' : 'The computer wins.') : S.msg),
        h('div', { className: 'mute' }, `You · ${a} books ${S.books[0].map(r => RANKS[r]).join(' ')}`),
        h('div', { className: 'hand' }, [...S.hands[0]].sort((x, y) => rank(x) - rank(y)).map(c => cardEl(c, { on: () => { if (!done && S.turn === 0) { ask(S, 0, rank(c)); App.draw(); } } }))),
        h('div', { className: 'row' }, done ? btn('Play again', () => App.restart()) : null)));
    },
    tick(S) {
      if (S.turn !== 1 || over(S) || !S.hands[1].length) return;
      App.later(() => {
        const mine = [...new Set(S.hands[1].map(rank))];
        const sure = mine.filter(r => S.known.includes(r));
        const pool = sure.length && Math.random() < .8 ? sure : mine;
        ask(S, 1, pool[rnd(pool.length)]);
      }, 1100);
    }
  };
})();

/* ---------- War ---------- */
(() => {
  function flip(S) {
    const pot = []; S.war = false;
    const next = p => { if (!S.decks[p].length) { S.decks[p] = shuffle(S.won[p]); S.won[p] = []; } return S.decks[p].pop(); };
    const count = p => S.decks[p].length + S.won[p].length;
    for (;;) {
      if (!count(0) || !count(1)) break;
      const a = next(0), b = next(1); pot.push(a, b); S.shown = [a, b];
      if (rank(a) !== rank(b)) { const w = rank(a) > rank(b) ? 0 : 1; S.won[w].push(...shuffle(pot)); S.msg = `${w ? 'Computer takes' : 'You take'} ${pot.length} cards.`; break; }
      S.war = true;
      for (const p of [0, 1]) for (let k = 0; k < 3 && count(p) > 1; k++) pot.push(next(p));
      if (!count(0) || !count(1)) { const w = count(0) ? 0 : 1; S.won[w].push(...pot); break; }
    }
    if (S.war) S.msg = 'War! ' + S.msg;
    S.turns++;
    if (!count(0) || !count(1) || S.turns >= 300) { S.over = true; S.msg = count(0) === count(1) ? 'A draw.' : count(0) > count(1) ? 'You win!' : 'The computer wins.'; }
  }
  Games.war = {
    cat: 'Cards', name: 'War', icon: '⚔', colour: '#8c2f45', blurb: 'Pure luck. Highest card takes all.', flip,
    rules: 'Each flips a card and the higher one takes both; aces are high. On a tie each lays three face down and flips again. Take all the cards to win; after 300 flips whoever holds more wins.',
    init() { const d = deck(); return { decks: [d.slice(0, 26), d.slice(26)], won: [[], []], shown: [], turns: 0, war: false, over: false, msg: 'Flip to begin.' }; },
    render(root, S) {
      const n = p => S.decks[p].length + S.won[p].length;
      const side = p => h('div', { className: 'played' }, S.shown.length ? cardEl(S.shown[p]) : cardEl(0, { down: true }), h('div', {}, `${p ? 'Computer' : 'You'}: ${n(p)}`));
      root.append(h('div', { className: 'felt' }, h('div', { className: 'table' }, side(0), side(1)), h('div', { className: 'msg' }, S.msg),
        h('div', { className: 'row' }, S.over ? btn('Play again', () => App.restart()) : btn('Flip', () => { flip(S); App.draw(); }))));
    }
  };
})();
