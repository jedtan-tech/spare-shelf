/* ---------- Palace Notes (hidden-card deduction) ---------- */
(() => {
  const NAME = ['Jester', 'Scout', 'Gossip', 'Duellist', 'Warden', 'Herald', 'Envoy', 'Steward', 'Heir'];
  const COUNT = [1, 5, 2, 2, 2, 2, 1, 1, 1];
  const TEXT = ['At the showdown, beats the Heir.', 'Name a rank; if they hold it, they are out.', 'See their card.', 'Compare cards; lower is out.', 'You cannot be targeted until your next turn.', 'They (or you) discard and redraw.', 'Swap hands.', 'Must be played if held with Herald or Envoy.', 'If discarded, you are out.'];
  const name = p => p ? 'Computer' : 'You';
  function end(S, winner, why) {
    S.over = true; S.score[winner]++; S.done = S.score[winner] >= 4;
    S.msg = `${why} ${winner ? 'The computer takes' : 'You take'} the round.` + (S.done ? (winner ? ' The computer wins the match.' : ' You win the match!') : '');
  }
  function showdown(S) {
    const [a, b] = [S.hand[0][0], S.hand[1][0]], rate = (x, y) => x === 0 && y === 8 ? 9 : x;
    const x = rate(a, b), y = rate(b, a), sum = p => S.out[p].reduce((t, c) => t + c, 0);
    end(S, x !== y ? (x > y ? 0 : 1) : sum(0) >= sum(1) ? 0 : 1, `Deck empty: ${NAME[a]} against ${NAME[b]}.`);
  }
  function start(S, p) {
    if (!S.deck.length) return showdown(S);
    S.turn = p; S.safe[p] = false; S.hand[p].push(S.deck.pop());
  }
  const forced = h => h.includes(7) && (h.includes(5) || h.includes(6));
  function play(S, p, card, guess, self) {
    const o = 1 - p; S.hand[p].splice(S.hand[p].indexOf(card), 1); S.out[p].push(card);
    let msg = `${name(p)} played ${NAME[card]}.`;
    const blocked = S.safe[o] && [1, 2, 3, 5, 6].includes(card) && !(card === 5 && self);
    if (S.known[o] === card) S.known[o] = null; // their memory of this card is stale
    if (card === 8) return end(S, o, `${msg} The Heir was thrown away.`);
    if (blocked) msg += ' The Warden blocks it.';
    else if (card === 1) { msg += ` Guess: ${NAME[guess]}.`; if (S.hand[o][0] === guess) return end(S, p, `${msg} Correct!`); msg += ' Wrong.'; }
    else if (card === 2) { S.known[p] = S.hand[o][0]; msg += p ? ' It looked at your card.' : ` They hold ${NAME[S.hand[o][0]]}.`; }
    else if (card === 3) { const a = S.hand[p][0], b = S.hand[o][0]; if (a !== b) return end(S, a > b ? p : o, `${msg} ${name(a > b ? o : p)} held the lower card.`); msg += ' A tie.'; }
    else if (card === 4) S.safe[p] = true;
    else if (card === 5) {
      const t = self ? p : o, c = S.hand[t].pop(); S.out[t].push(c); S.known[1 - t] = null;
      if (c === 8) return end(S, 1 - t, `${msg} The Heir was thrown away.`);
      S.hand[t].push(S.deck.length ? S.deck.pop() : S.spare);
    } else if (card === 6) { [S.hand[p][0], S.hand[o][0]] = [S.hand[o][0], S.hand[p][0]]; S.known = [S.hand[1][0], S.hand[0][0]]; }
    S.msg = msg; start(S, o);
  }
  function bot(S) {
    const h = S.hand[1];
    const left = COUNT.map((n, r) => n - [...S.out[0], ...S.out[1], ...h].filter(x => x === r).length);
    const know = S.known[1];
    const likely = () => know !== null && know !== 1 ? know : [2,3,4,5,6,7,8,0].reduce((a, r) => left[r] > left[a] ? r : a, 2);
    const rate = card => {
      const keep = h[h.indexOf(card) === 0 ? 1 : 0];
      if (card === 8) return -1000;
      if (S.safe[0]) return 10 - card;
      if (card === 1) return know !== null && know !== 1 ? 100 : 20;
      if (card === 3) { if (know !== null) return keep > know ? 90 : keep < know ? -500 : 5; const lower = left.slice(0, keep).reduce((a, b) => a + b, 0), higher = left.slice(keep + 1).reduce((a, b) => a + b, 0); return (lower - higher) * 6; }
      if (card === 4) return 25;
      if (card === 2) return 18;
      if (card === 5) return know === 8 ? 100 : 12;
      if (card === 6) return keep < 4 ? 15 : -20;
      if (card === 7) return 5;
      return 8;
    };
    const card = forced(h) ? 7 : [...h].sort((a, b) => rate(b) - rate(a) || a - b)[0];
    play(S, 1, card, likely(), false);
  }
  Games.notes = {
    cat: 'Cards', name: 'Palace Notes', icon: '✉', colour: '#8a2f45', blurb: 'Bluff and deduce with one card in hand.', play, bot, forced,
    rules: 'Hold one card, draw one, play one. Knock the computer out, or hold the higher card when the deck runs out. First to four rounds. Cards: ' + NAME.map((n, r) => `${r} ${n} (×${COUNT[r]}): ${TEXT[r]}`).join(' '),
    init(o, prev) {
      const deck_ = shuffle(COUNT.flatMap((n, r) => Array(n).fill(r)));
      const S = { deck: deck_, hand: [[], []], out: [[], []], safe: [false, false], known: [null, null], turn: 0, over: false, done: false, sel: null, score: prev?.score && !prev.done ? prev.score : [0, 0], msg: 'Your turn: tap a card.' };
      S.spare = deck_.pop(); S.hand[0].push(deck_.pop()); S.hand[1].push(deck_.pop()); start(S, 0); return S;
    },
    render(root, S) {
      const mine = S.turn === 0 && !S.over;
      const card = (r, on, cls = '') => h(on ? 'button' : 'div', { type: 'button', className: 'note-card ' + cls, on: on || null }, h('b', {}, `${r}`), h('strong', {}, NAME[r]), h('small', {}, TEXT[r]));
      const go = (g, self) => { play(S, 0, S.sel, g, self); S.sel = null; App.draw(); };
      root.append(msgEl(S.msg), h('div', { className: 'mute' }, `Rounds: you ${S.score[0]} · computer ${S.score[1]} · deck ${S.deck.length}`),
        h('div', { className: 'mute' }, `Computer played: ${S.out[1].map(r => NAME[r]).join(', ') || 'nothing yet'}`),
        h('div', { className: 'mute' }, `You played: ${S.out[0].map(r => NAME[r]).join(', ') || 'nothing yet'}`),
        h('div', { className: 'note-row' }, S.hand[0].map((r, i) => card(r, mine ? () => { if (forced(S.hand[0]) && r !== 7) { S.msg = 'You must play the Steward.'; } else { S.sel = r; if (![1, 5].includes(r)) return go(); } App.draw(); } : null, S.sel === r ? 'sel' : ''))));
      if (S.over) return root.append(h('div', { className: 'row' }, btn(S.done ? 'Play again' : 'Next round', () => App.restart())));
      if (mine && S.sel === 1) root.append(msgEl('Guess their card:'), h('div', { className: 'row' }, [0,2,3,4,5,6,7,8].map(r => btn(`${r} ${NAME[r]}`, () => go(r), 'ghost'))));
      if (mine && S.sel === 5) root.append(h('div', { className: 'row' }, btn('Target computer', () => go(null, false)), btn('Target yourself', () => go(null, true), 'ghost')));
    },
    tick(S) { if (S.turn === 1 && !S.over) App.later(() => bot(S), 1200); }
  };
})();

/* ---------- Hawker Feast (pick and pass) ---------- */
(() => {
  const D = { dumpling: ['🥟', 6, '1,3,6,10,15'], satay: ['🍢', 5, '3 = 10'], laksa: ['🍜', 5, 'pair = 7'], rice1: ['🍚', 3, '1 pt'], rice2: ['🍗', 5, '2 pts'], rice3: ['🦆', 3, '3 pts'], chilli: ['🌶', 3, 'next rice ×3'], kopi1: ['☕', 3, 'most: 6'], kopi2: ['☕☕', 4, 'most: 6'], kachang: ['🍧', 4, 'end: ±6'] };
  const NICE = { rice1: 'plain rice', rice2: 'chicken rice', rice3: 'duck rice', kopi1: 'kopi', kopi2: 'double kopi', kachang: 'ice kachang' };
  const count = (t, k) => t.filter(x => x === k).length;
  function dishes(t) {
    let n = [0,1,3,6,10,15][Math.min(5, count(t, 'dumpling'))] + Math.floor(count(t, 'satay') / 3) * 10 + Math.floor(count(t, 'laksa') / 2) * 7, chilli = 0;
    for (const x of t) { if (x === 'chilli') chilli++; else if (x.startsWith('rice')) { const v = +x[4]; n += chilli ? v * 3 : v; if (chilli) chilli--; } }
    return n;
  }
  const kopi = t => count(t, 'kopi1') + count(t, 'kopi2') * 2;
  const deal = S => { S.hand = [S.deck.splice(0, 9), S.deck.splice(0, 9)]; S.table = [[], []]; };
  function endRound(S) {
    const pts = S.table.map(dishes), k = S.table.map(kopi);
    if (k[0] !== k[1]) { pts[k[0] > k[1] ? 0 : 1] += 6; } else if (k[0]) { pts[0] += 3; pts[1] += 3; }
    S.score = S.score.map((s, p) => s + pts[p]); S.ice = S.ice.map((n, p) => n + count(S.table[p], 'kachang'));
    S.msg = `Round ${S.round}: you ${pts[0]}, computer ${pts[1]}.`; S.over = true;
    if (S.round === 3) {
      S.done = true; if (S.ice[0] !== S.ice[1]) { const w = S.ice[0] > S.ice[1] ? 0 : 1; S.score[w] += 6; S.score[1-w] -= 6; }
      const [a, b] = S.score; S.msg += ` Final ${a} to ${b}. ${a > b ? 'You win!' : a < b ? 'The computer wins.' : 'Draw.'}`;
    }
  }
  function botPick(S) {
    const t = S.table[1], hand = S.hand[1];
    const rate = x => {
      const gain = dishes([...t, x]) - dishes(t);
      let v = gain;
      if (x === 'dumpling') v += 1.5; if (x === 'satay') v += count(t, 'satay') % 3 ? 2 : hand.length > 4 ? 1.8 : 0;
      if (x === 'laksa') v += count(t, 'laksa') % 2 ? 0 : hand.length > 2 ? 2.2 : 0;
      if (x === 'chilli') v += hand.length > 4 ? 3 : 0;
      if (x.startsWith('kopi')) v += (x === 'kopi2' ? 2.6 : 1.5);
      if (x === 'kachang') v += 2;
      return v + Math.random() * .8;
    };
    return [...hand.keys()].map(i => [rate(hand[i]), i]).sort((a, b) => b[0] - a[0])[0][1];
  }
  function pick(S, i) {
    const j = botPick(S);
    S.table[0].push(...S.hand[0].splice(i, 1)); S.table[1].push(...S.hand[1].splice(j, 1));
    S.hand.reverse();
    if (!S.hand[0].length) endRound(S);
  }
  Games.hawker = {
    cat: 'Cards', name: 'Hawker Feast', icon: '♨', colour: '#b4541a', blurb: 'Pick a dish, pass the tray.', pick, dishes,
    rules: 'Three rounds. Take one dish from your tray, then swap trays with the computer. Dumplings score 1, 3, 6, 10, 15. Three satay score 10. A pair of laksa scores 7. Rice scores 1 to 3, tripled if you took chilli first. Most kopi cups scores 6 each round. After round three, most ice kachang gains 6 and the other side loses 6.',
    init() { const deck_ = shuffle(Object.entries(D).flatMap(([k, v]) => Array(v[1] * 2).fill(k))); const S = { deck: deck_, round: 1, score: [0, 0], ice: [0, 0], over: false, done: false, msg: 'Pick a dish.' }; deal(S); return S; },
    render(root, S) {
      const dish = (k, on) => h(on ? 'button' : 'div', { type: 'button', className: 'dish', on: on || null }, h('span', {}, D[k][0]), h('b', {}, NICE[k] || k), h('small', {}, D[k][2]));
      root.append(msgEl(S.msg), h('div', { className: 'mute' }, `Round ${S.round} of 3 · you ${S.score[0]} · computer ${S.score[1]}`),
        h('h3', {}, `Computer’s table · ${dishes(S.table[1])}`), h('div', { className: 'dishes small' }, S.table[1].map(k => dish(k))),
        h('h3', {}, `Your table · ${dishes(S.table[0])}`), h('div', { className: 'dishes small' }, S.table[0].map(k => dish(k))),
        h('h3', {}, 'Your tray'), h('div', { className: 'dishes' }, S.hand[0].map((k, i) => dish(k, () => { if (!S.over) { S.msg = ''; pick(S, i); App.draw(); } }))));
      if (S.over) root.append(h('div', { className: 'row' }, btn(S.done ? 'Play again' : 'Next round', () => { if (S.done) return App.restart(); S.round++; S.over = false; S.msg = 'Pick a dish.'; deal(S); App.draw(); })));
    }
  };
})();

/* ---------- Koi-Koi (flower cards) ---------- */
(() => {
  const MONTH = [['🌲','Pine'],['🌸','Plum'],['🌺','Cherry'],['🍇','Wisteria'],['🪻','Iris'],['🌹','Peony'],['🍀','Clover'],['🌾','Grass'],['🏵','Mum'],['🍁','Maple'],['🌿','Willow'],['🌳','Paulownia']];
  // 48 cards: kind b=bright a=animal r=ribbon c=plain
  const KINDS = ['brcc','arcc','brcc','arcc','arcc','arcc','arcc','bacc','arcc','arcc','barc','bccc'];
  const month = c => c >> 2, kind = c => KINDS[c >> 2][c & 3];
  const MARK = { 0:'🕊', 4:'🐦', 8:'🎏', 12:'🐤', 16:'🌉', 20:'🦋', 24:'🐗', 28:'🌕', 29:'🦢', 32:'🍶', 36:'🦌', 40:'☔', 41:'🐦‍⬛', 44:'🐉' };
  const POEM = [1, 5, 9], BLUE = [21, 33, 37];
  function yaku(pile) {
    const has = c => pile.includes(c), of = k => pile.filter(c => kind(c) === k).length, out = [];
    const br = of('b'), rain = has(40);
    if (br === 5) out.push(['Five brights', 10]); else if (br === 4) out.push(rain ? ['Rainy four brights', 7] : ['Four brights', 8]); else if (br === 3 && !rain) out.push(['Three brights', 5]);
    if (has(28) && has(32)) out.push(['Moon viewing', 5]);
    if (has(8) && has(32)) out.push(['Blossom viewing', 5]);
    if (has(20) && has(24) && has(36)) out.push(['Boar, deer, butterfly', 5]);
    if (POEM.every(has)) out.push(['Poetry ribbons', 5]);
    if (BLUE.every(has)) out.push(['Blue ribbons', 5]);
    if (of('a') >= 5) out.push(['Animals', of('a') - 4]);
    if (of('r') >= 5) out.push(['Ribbons', of('r') - 4]);
    if (of('c') >= 10) out.push(['Plains', of('c') - 9]);
    return out;
  }
  const total = pile => yaku(pile).reduce((a, y) => a + y[1], 0);
  const worth = c => ({ b: 20, a: 9, r: 6, c: 1 })[kind(c)] + (c === 32 ? 8 : 0);
  function capture(S, p, c, choice) {
    const same = S.table.filter(x => month(x) === month(c));
    if (!same.length) return S.table.push(c);
    const took = same.length === 3 ? same : [choice !== undefined && same.includes(choice) ? choice : same.sort((a, b) => worth(b) - worth(a))[0]];
    S.table = S.table.filter(x => !took.includes(x)); S.pile[p].push(c, ...took);
  }
  function endRound(S, winner) {
    if (winner === null) { S.msg = 'Nobody stopped with a set. No score.'; }
    else {
      let pts = total(S.pile[winner]); if (pts >= 7) pts *= 2; if (S.called[1 - winner]) pts *= 2;
      S.score[winner] += pts; S.msg = `${winner ? 'Computer scores' : 'You score'} ${pts}: ${yaku(S.pile[winner]).map(y => y[0]).join(', ')}.`;
    }
    S.over = true; S.done = Math.max(...S.score) >= 30; if (S.done) S.msg += S.score[0] >= 30 ? ' You win the match!' : ' The computer wins the match.';
  }
  function pass(S) { if (!S.hand[0].length && !S.hand[1].length) return endRound(S, null); S.turn = 1 - S.turn; S.sel = null; }
  function play(S, p, c, choice) {
    S.hand[p] = S.hand[p].filter(x => x !== c); capture(S, p, c, choice);
    const flip = S.deck.pop(); S.flip = flip; capture(S, p, flip);
    S.msg = `${p ? 'Computer' : 'You'} played ${MONTH[month(c)][1]}, flipped ${MONTH[month(flip)][1]}.`;
    const now = total(S.pile[p]);
    if (now > S.seen[p]) {
      S.seen[p] = now;
      if (!S.hand[p].length) return endRound(S, p);
      if (p === 0) { S.ask = true; return; }
      if (now >= 5 || S.hand[1].length <= 2 || total(S.pile[0]) > 0) return endRound(S, 1);
      S.called[1] = true; S.msg = 'Computer calls koi-koi and plays on.';
    }
    pass(S);
  }
  function bot(S) {
    const rate = c => { const same = S.table.filter(x => month(x) === month(c)); return same.length ? worth(c) + Math.max(...same.map(worth)) * (same.length === 3 ? 2 : 1) + 10 : -worth(c); };
    play(S, 1, [...S.hand[1]].sort((a, b) => rate(b) - rate(a))[0]);
  }
  const face = (c, cls, on) => h(on ? 'button' : 'div', { type: 'button', className: `hana k${kind(c)} ${cls || ''}`, on: on || null, ariaLabel: `${MONTH[month(c)][1]} ${c & 3}` }, h('span', {}, MARK[c] || MONTH[month(c)][0]), h('small', {}, `${month(c) + 1} ${MONTH[month(c)][0]}`), h('i', {}, { b: '光', a: '種', r: '短', c: '' }[kind(c)]));
  Games.koikoi = {
    cat: 'Cards', name: 'Koi-Koi', icon: '✿', colour: '#9b2d5c', blurb: 'Match flower cards, then push your luck.', yaku, play, bot,
    rules: 'Match a card from your hand to one on the table of the same month (number) to capture both, then a card is flipped from the deck and does the same. When you complete a new set, stop and score it, or call koi-koi to play on. Sets: brights (光) 3 to 5, moon or blossom with the sake cup, boar-deer-butterfly, three poetry ribbons (months 1, 2, 3), three blue ribbons (6, 9, 10), 5 animals (種), 5 ribbons (短), 10 plain cards. 7 or more points doubles, and beating a koi-koi call doubles. First to 30.',
    init(o, prev) {
      let d; do { d = shuffle([...Array(48).keys()]); } while ([...Array(12).keys()].some(m => d.slice(16, 24).filter(c => month(c) === m).length === 4));
      const S = { hand: [d.slice(0, 8), d.slice(8, 16)], table: d.slice(16, 24), deck: d.slice(24), pile: [[], []], seen: [0, 0], called: [false, false], turn: 0, sel: null, ask: false, over: false, done: false, flip: null, score: prev?.score && !prev.done ? prev.score : [0, 0], msg: 'Pick a card from your hand.' };
      return S;
    },
    render(root, S) {
      const mine = S.turn === 0 && !S.over && !S.ask;
      const matches = S.sel !== null ? S.table.filter(x => month(x) === month(S.sel)) : [];
      const captured = p => h('div', { className: 'captured' }, [...S.pile[p]].sort((a, b) => 'barc'.indexOf(kind(a)) - 'barc'.indexOf(kind(b))).map(c => face(c, 'mini')));
      root.append(msgEl(S.msg), h('div', { className: 'mute' }, `You ${S.score[0]} · computer ${S.score[1]} · deck ${S.deck.length}`), captured(1),
        h('div', { className: 'hanas table-row' }, S.table.map(c => face(c, matches.includes(c) ? 'can' : '', mine && matches.includes(c) ? () => { play(S, 0, S.sel, c); App.draw(); } : null))),
        captured(0), h('div', { className: 'mute' }, yaku(S.pile[0]).map(y => `${y[0]} ${y[1]}`).join(' · ')),
        h('div', { className: 'hanas' }, S.hand[0].map(c => face(c, S.sel === c ? 'sel' : '', mine ? () => { S.sel = c; App.draw(); } : null))));
      if (S.over) return root.append(h('div', { className: 'row' }, btn(S.done ? 'Play again' : 'Next round', () => App.restart())));
      if (S.ask) return root.append(msgEl(`You have ${total(S.pile[0])} points.`), h('div', { className: 'row' }, btn('Stop and score', () => { S.ask = false; endRound(S, 0); App.draw(); }), btn('Koi-koi!', () => { S.ask = false; S.called[0] = true; pass(S); App.draw(); }, 'ghost')));
      if (mine && S.sel !== null) root.append(h('div', { className: 'row' }, matches.length ? h('div', { className: 'mute' }, 'Tap a lit card to capture it.') : btn('Lay it down', () => { play(S, 0, S.sel); App.draw(); })));
    },
    tick(S) { if (S.turn === 1 && !S.over) App.later(() => bot(S), 1100); }
  };
})();

/* ---------- Spite and Malice ---------- */
(() => {
  const r = c => c % 13 === 12 ? 1 : c % 13 + 2; // A=1 ... K=13 (wild)
  const fitsPile = (pile, c) => r(c) === 13 || r(c) === pile.length + 1;
  const top = a => a[a.length - 1];
  const name = p => p ? 'Computer' : 'You';
  function refill(S, p) { while (S.hand[p].length < 5) { if (!S.draw.length) { S.draw = shuffle(S.done_); S.done_ = []; if (!S.draw.length) break; } S.hand[p].push(S.draw.pop()); } }
  function source(S, p, from) { return from.t === 'goal' ? top(S.goal[p]) : from.t === 'hand' ? S.hand[p][from.i] : top(S.side[p][from.i]); }
  function place(S, p, from, j) {
    const c = source(S, p, from); if (c === undefined || !fitsPile(S.centre[j], c)) return false;
    from.t === 'goal' ? S.goal[p].pop() : from.t === 'hand' ? S.hand[p].splice(from.i, 1) : S.side[p][from.i].pop();
    S.centre[j].push(c); if (S.centre[j].length === 12) { S.done_.push(...S.centre[j]); S.centre[j] = []; }
    if (!S.goal[p].length) { S.over = true; S.msg = p ? 'The computer emptied its goal pile and wins.' : 'You emptied your goal pile. You win!'; return true; }
    if (!S.hand[p].length) refill(S, p);
    return true;
  }
  function discard(S, p, i, j) {
    S.side[p][j].push(...S.hand[p].splice(i, 1)); S.turn = 1 - p; S.sel = null; refill(S, 1 - p);
    S.msg = p ? 'Your turn.' : '';
    if (++S.turns > 600) { S.over = true; S.msg = 'Stalemate. Deal again.'; }
  }
  function botStep(S) {
    const tries = [{ t: 'goal' }, ...[0,1,2,3].map(i => ({ t: 'side', i })), ...S.hand[1].map((_, i) => ({ t: 'hand', i }))];
    for (const from of tries) {
      const c = source(S, 1, from); if (c === undefined) continue;
      if (from.t !== 'goal' && r(c) === 13) continue;
      for (let j = 0; j < 4; j++) if (fitsPile(S.centre[j], c)) { place(S, 1, from, j); return; }
    }
    // spend a king only if it unlocks the goal card
    const g = top(S.goal[1]), k = S.hand[1].findIndex(c => r(c) === 13);
    if (k >= 0) { const j = S.centre.findIndex(p => p.length + 2 === r(g)); if (j >= 0) { place(S, 1, { t: 'hand', i: k }, j); return; } }
    let best = null;
    S.hand[1].forEach((c, i) => S.side[1].forEach((pile, j) => {
      const t = top(pile), v = (r(c) === 13 ? -100 : 0) + (t === undefined ? 20 : r(t) === r(c) ? 30 : r(t) === r(c) + 1 ? 25 : -pile.length) + r(c) / 10;
      if (!best || v > best.v) best = { v, i, j };
    }));
    if (best) discard(S, 1, best.i, best.j); else { S.turn = 0; refill(S, 0); }
  }
  Games.spite = {
    cat: 'Cards', name: 'Spite and Malice', icon: '♚', colour: '#4b2f6b', blurb: 'Empty your goal pile first.', place, discard, botStep,
    rules: 'Build the four centre piles from Ace up to Queen, any suit; Kings are wild. Play from your hand, the top of your goal pile, or the tops of your four side piles. End your turn by putting a hand card on a side pile. You draw back to five each turn. First to empty the goal pile wins.',
    init() {
      const d = shuffle([...Array(104).keys()]);
      const S = { goal: [d.splice(0, 15), d.splice(0, 15)], hand: [[], []], side: [[[],[],[],[]], [[],[],[],[]]], centre: [[],[],[],[]], draw: d, done_: [], turn: 0, sel: null, turns: 0, over: false, msg: 'Play what you can, then discard to a side pile.' };
      refill(S, 0); return S;
    },
    render(root, S) {
      const mine = S.turn === 0 && !S.over, same = f => S.sel && S.sel.t === f.t && S.sel.i === f.i;
      const c52 = (c, o = {}) => cardEl(c % 52, o);
      const pick = from => () => { if (mine) { S.sel = from; App.draw(); } };
      const sides = p => h('div', { className: 'table' }, S.side[p].map((pile, j) => pile.length ? c52(top(pile), { cls: p === 0 && same({ t: 'side', i: j }) ? 'sel' : '', on: p ? null : () => { if (!mine) return; if (S.sel?.t === 'hand') discard(S, 0, S.sel.i, j); else S.sel = { t: 'side', i: j }; App.draw(); } }) : cardEl(null, { name: `side pile ${j + 1}`, on: p ? null : () => { if (mine && S.sel?.t === 'hand') { discard(S, 0, S.sel.i, j); App.draw(); } } })));
      const goal = p => h('div', { className: 'played' }, S.goal[p].length ? c52(top(S.goal[p]), { cls: p === 0 && same({ t: 'goal' }) ? 'sel' : '', on: p ? null : pick({ t: 'goal' }) }) : cardEl(null), h('div', {}, `${p ? 'Its' : 'Your'} goal ${S.goal[p].length}`));
      root.append(felt(note(`Computer · ${S.hand[1].length} in hand`), h('div', { className: 'table' }, goal(1), sides(1)),
        h('div', { className: 'table' }, S.centre.map((pile, j) => h('div', { className: 'played' }, pile.length ? c52(top(pile), { on: () => { if (mine && S.sel && place(S, 0, S.sel, j)) { S.sel = null; App.draw(); } } }) : cardEl(null, { text: 'A', name: `centre ${j + 1}`, on: () => { if (mine && S.sel && place(S, 0, S.sel, j)) { S.sel = null; App.draw(); } } }), h('div', {}, pile.length ? `is ${pile.length}` : '')))),
        h('div', { className: 'msg' }, S.msg), h('div', { className: 'table' }, goal(0), sides(0)),
        h('div', { className: 'hand' }, S.hand[0].map((c, i) => c52(c, { cls: same({ t: 'hand', i }) ? 'sel' : '', on: pick({ t: 'hand', i }) }))),
        S.over ? h('div', { className: 'row' }, btn('Play again', () => App.restart())) : null));
    },
    tick(S) { if (S.turn === 1 && !S.over) App.later(() => botStep(S), 650); }
  };
})();

/* ---------- Golf solitaire ---------- */
(() => {
  const r = c => c % 13;
  const near = (a, b) => { const d = Math.abs(r(a) - r(b)); return d === 1 || d === 12; };
  Games.golf = {
    cat: 'Dice and solo', name: 'Golf', icon: '⛳', colour: '#3c7a3c', blurb: 'Clear the fairway in one long run.',
    rules: 'Move the bottom card of any column onto the waste if it is one rank higher or lower (King and Ace touch). Stuck? Turn a card from the stock. Your score is the number of cards left: zero is a clear course.',
    init(o, prev) { const d = deck(); return { cols: Array.from({ length: 7 }, () => d.splice(0, 5)), waste: [d.pop()], stock: d, hist: [], best: prev?.best ?? null }; },
    render(root, S) {
      const left = S.cols.reduce((a, c) => a + c.length, 0), top = S.waste[S.waste.length - 1];
      const over = !left || (!S.stock.length && !S.cols.some(c => c.length && near(c[c.length - 1], top)));
      if (over) S.best = S.best === null ? left : Math.min(S.best, left);
      root.append(felt(h('div', { className: 'msg' }, !left ? 'Course cleared!' : over ? `Round over: ${left} left. Best ${S.best}.` : `${left} cards left`),
        h('div', { className: 'sol' }, S.cols.map((col, i) => h('div', { className: 'col' }, col.length ? col.map((c, k) => cardEl(c, { on: k === col.length - 1 ? () => { if (near(c, top)) { S.hist.push(JSON.stringify([S.cols, S.waste, S.stock])); S.waste.push(S.cols[i].pop()); App.draw(); } } : null })) : cardEl(null)))),
        h('div', { className: 'row' }, S.stock.length ? cardEl(0, { down: true, name: 'stock', on: () => { S.hist.push(JSON.stringify([S.cols, S.waste, S.stock])); S.waste.push(S.stock.pop()); App.draw(); } }) : cardEl(null), cardEl(top), h('div', { className: 'mute' }, `Stock ${S.stock.length}`)),
        h('div', { className: 'row' }, btn('Undo', () => { [S.cols, S.waste, S.stock] = JSON.parse(S.hist.pop()); App.draw(); }, 'ghost', !S.hist.length), over ? btn('Play again', () => App.restart()) : null)));
    }
  };
})();
