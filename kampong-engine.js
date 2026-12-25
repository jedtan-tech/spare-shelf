/* Island Kampong (Catan-style): rules engine. No DOM, no AI. Every change to a game goes through apply(). */
const KE = (() => {
  const RES = ['wood', 'brick', 'sheep', 'wheat', 'ore'];
  const COST = { road: [1,1,0,0,0], house: [1,1,1,1,0], city: [0,0,0,2,3], card: [0,0,1,1,1] };
  const DECK = { guard: 14, landmark: 5, paths: 2, windfall: 2, corner: 2 };
  const LIMIT = { house: 5, city: 4, road: 15, bank: 19 };
  const NAME = ['You', 'Blue', 'Orange', 'Purple'];
  const ODDS = n => n ? 6 - Math.abs(7 - n) : 0;

  // ---- board geometry: pointy-top hexes in rows of 3,4,5,4,3 ----
  const W = Math.sqrt(3), HEX = [], V = [], E = [];
  [3,4,5,4,3].forEach((len, row) => { for (let i = 0; i < len; i++) HEX.push({ x: (i - (len - 1) / 2) * W, y: (row - 2) * 1.5, v: [] }); });
  const vid = new Map(), eid = new Map();
  for (const hx of HEX) for (let k = 0; k < 6; k++) {
    const a = Math.PI / 180 * (60 * k - 90), x = hx.x + Math.cos(a), y = hx.y + Math.sin(a), key = Math.round(x * 100) + ',' + Math.round(y * 100);
    if (!vid.has(key)) { vid.set(key, V.length); V.push({ x, y, hex: [], e: [], n: [] }); }
    hx.v.push(vid.get(key));
  }
  HEX.forEach((hx, i) => hx.v.forEach((a, k) => {
    V[a].hex.push(i);
    const b = hx.v[(k + 1) % 6], key = Math.min(a, b) + '-' + Math.max(a, b);
    if (!eid.has(key)) { eid.set(key, E.length); E.push({ a, b, hex: 0 }); V[a].e.push(E.length - 1); V[b].e.push(E.length - 1); V[a].n.push(b); V[b].n.push(a); }
    E[eid.get(key)].hex++;
  }));
  const mid = e => ({ x: (V[E[e].a].x + V[E[e].b].x) / 2, y: (V[E[e].a].y + V[E[e].b].y) / 2 });
  const COAST = E.map((_, i) => i).filter(i => E[i].hex === 1).sort((a, b) => Math.atan2(mid(a).y, mid(a).x) - Math.atan2(mid(b).y, mid(b).x));
  // ports: walking the coast clockwise from the top-left tile's north-west side, as on the Colonist board
  const NW = COAST.findIndex(i => Math.hypot(mid(i).x - (HEX[0].x - W / 4), mid(i).y - (HEX[0].y - .75)) < .1);
  const PORT_AT = [0,3,7,10,13,17,20,23,27].map(i => COAST[(NW + i) % COAST.length]);
  // the rulebook's A to R number tokens, laid counter-clockwise from a corner tile in to the middle, skipping the desert
  const TOKENS = [5,2,6,3,8,10,9,12,11,4,8,10,9,4,5,6,3,11];
  const CORNERS = [0, 2, 7, 11, 16, 18];
  function spiral(corner) {
    const angle = i => Math.atan2(HEX[i].y, HEX[i].x), far = i => Math.hypot(HEX[i].x, HEX[i].y);
    const ring = (lo, hi) => {
      const list = HEX.map((_, i) => i).filter(i => far(i) > lo && far(i) < hi);
      const turn = i => (angle(corner) - angle(i) + 2 * Math.PI + .01) % (2 * Math.PI); // counter-clockwise on screen
      return list.sort((a, b) => turn(a) - turn(b));
    };
    return [...ring(2.5, 9), ...ring(1, 2.5), ...ring(-1, 1)];
  }
  const ADJ = HEX.map((a, i) => HEX.map((b, j) => i !== j && Math.hypot(a.x - b.x, a.y - b.y) < W + .1 ? j : -1).filter(j => j >= 0));

  // ---- seeded randomness, stored in the state so a game can be replayed exactly ----
  function random(S, n) {
    let t = S.rng = (S.rng + 0x6D2B79F5) >>> 0;
    t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return Math.floor(((t ^ (t >>> 14)) >>> 0) / 4294967296 * n);
  }
  const shuffled = (S, a) => { for (let i = a.length - 1; i > 0; i--) { const j = random(S, i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  // ---- rules that depend on the number of players ----
  const duel = S => S.n === 2;
  const goal = S => duel(S) ? 15 : 10;
  const handLimit = S => duel(S) ? 9 : 7;

  // ---- setup ----
  function makeMap(S) {
    const land = shuffled(S, [0,0,0,0, 2,2,2,2, 3,3,3,3, 1,1,1, 4,4,4, -1]);
    const map = land.map(r => ({ r, n: 0 })), tokens = [...TOKENS];
    for (const i of spiral(CORNERS[random(S, 6)])) if (map[i].r >= 0) map[i].n = tokens.shift();
    return map;
  }
  function newGame({ n = 2, level = 2, seed = Date.now() } = {}) {
    if (n !== 2 && n !== 4) throw new Error('2 or 4 players only');
    const S = { ver: 4, n, level, rng: seed >>> 0 };
    const first = random(S, n), order = [...Array(n).keys()].map(i => (first + i) % n);
    Object.assign(S, { map: makeMap(S), ports: shuffled(S, [-1,-1,-1,-1,0,1,2,3,4]) });
    Object.assign(S, {
      monsoon: S.map.findIndex(t => t.r < 0), built: Array(V.length).fill(null), road: Array(E.length).fill(0),
      hand: Array.from({ length: n }, () => [0,0,0,0,0]), bank: Array(5).fill(LIMIT.bank),
      deck: shuffled(S, Object.entries(DECK).flatMap(([t, k]) => Array(k).fill(t))),
      cards: Array.from({ length: n }, () => []), guards: Array(n).fill(0), longest: null, army: null,
      order: [...order, ...[...order].reverse()], step: 0, turn: order[0], turnNo: 0, phase: 'setup', need: 'house', last: -1,
      played: false, back: null, free: 0, picks: 0, toDiscard: [], offer: null, offered: false, dice: null, diceDeck: [], winner: null, history: [], stats: newStats(n)
    });
    note(S, `${who(order[0])} ${order[0] ? 'places' : 'place'} first.`);
    return S;
  }

  // ---- running totals for the end-of-game screen (saves from before this have none) ----
  const newStats = n => ({ rolls: Array(13).fill(0), p: Array.from({ length: n }, () => ({
    got: { dice: 0, start: 0, robber: 0, card: 0, trade: 0 }, lost: { robber: 0, seven: 0, card: 0, spent: 0, trade: 0 },
    bought: {}, played: {}, trades: 0, robbed: 0, blocked: 0 })) });
  const tally = (S, p, side, key, k) => { if (S.stats) S.stats.p[p][side][key] += k; };
  const count = (S, p, key, k = 1) => { if (S.stats) S.stats.p[p][key] += k; };
  const spend = (S, p, c) => { pay(S, p, c); tally(S, p, 'lost', 'spent', sum(c)); };

  // ---- queries ----
  const who = p => NAME[p];
  const sum = a => a.reduce((x, y) => x + y, 0);
  const note = (S, t) => { S.history.push({ turn: S.turnNo, t }); if (S.history.length > 400) S.history.shift(); };
  const owns = (S, p, level) => V.map((_, i) => i).filter(i => S.built[i]?.p === p && (!level || S.built[i].level === level));
  const roadCount = (S, p) => S.road.filter(o => o === p + 1).length;
  const can = (S, p, c) => c.every((k, g) => S.hand[p][g] >= k);
  const openSite = (S, v) => !S.built[v] && V[v].n.every(x => !S.built[x]);
  const houseSpots = (S, p) => owns(S, p, 1).length >= LIMIT.house ? [] : V.map((_, i) => i).filter(v => openSite(S, v) && (S.phase === 'setup' || V[v].e.some(e => S.road[e] === p + 1)));
  // a road needs your own building at one end, or your own road there that no rival building cuts off
  const roadJoins = (S, p, e) => [E[e].a, E[e].b].some(v => S.built[v]?.p === p || (!S.built[v] && V[v].e.some(x => x !== e && S.road[x] === p + 1)));
  const roadSpots = (S, p) => roadCount(S, p) >= LIMIT.road ? [] : E.map((_, i) => i).filter(e => !S.road[e] && (S.phase === 'setup' ? E[e].a === S.last || E[e].b === S.last : roadJoins(S, p, e)));
  const citySpots = (S, p) => owns(S, p, 2).length >= LIMIT.city ? [] : owns(S, p, 1);
  function rate(S, p, g) {
    let best = 4;
    PORT_AT.forEach((e, i) => { if ([E[e].a, E[e].b].some(v => S.built[v]?.p === p)) { if (S.ports[i] === g) best = 2; else if (S.ports[i] < 0) best = Math.min(best, 3); } });
    return best;
  }
  const publicPoints = (S, p) => owns(S, p).reduce((a, v) => a + S.built[v].level, 0) + (S.longest === p ? 2 : 0) + (S.army === p ? 2 : 0);
  const points = (S, p) => publicPoints(S, p) + S.cards[p].filter(c => c.t === 'landmark').length;
  // 1v1 friendly robber: a rival on 2 open points or fewer cannot be blocked or robbed
  const shielded = (S, q) => duel(S) && publicPoints(S, q) <= 2;
  const robberSpots = (S, p) => HEX.map((_, i) => i).filter(i => i !== S.monsoon && !HEX[i].v.some(v => { const b = S.built[v]; return b && b.p !== p && shielded(S, b.p); }));
  const victims = (S, p, i) => [...new Set(HEX[i].v.map(v => S.built[v]?.p).filter(q => q !== undefined && q !== p && !shielded(S, q) && sum(S.hand[q])))];
  const playable = (S, p, t) => t !== 'landmark' && !S.played && S.cards[p].some(c => c.t === t && c.turn < S.turnNo);

  function roadLength(S, p) {
    let best = 0; const used = new Set();
    const walk = (v, len, start) => {
      best = Math.max(best, len);
      if (!start && S.built[v] && S.built[v].p !== p) return;
      for (const e of V[v].e) if (S.road[e] === p + 1 && !used.has(e)) { used.add(e); walk(E[e].a === v ? E[e].b : E[e].a, len + 1, false); used.delete(e); }
    };
    V.forEach((_, v) => walk(v, 0, true));
    return best;
  }
  function awards(S) {
    const len = [...Array(S.n).keys()].map(p => roadLength(S, p)), top = Math.max(...len), before = S.longest;
    if (top < 5) S.longest = null;
    else if (S.longest === null || len[S.longest] < top) { const lead = len.map((l, p) => l === top ? p : -1).filter(p => p >= 0); S.longest = lead.length === 1 ? lead[0] : null; }
    if (S.longest !== before) note(S, S.longest === null ? 'Nobody holds the longest road.' : `Longest road goes to ${who(S.longest)} (+2).`);
    for (let p = 0; p < S.n; p++) if (S.guards[p] >= 3 && S.army !== p && (S.army === null || S.guards[p] > S.guards[S.army])) { S.army = p; note(S, `Largest army goes to ${who(p)} (+2).`); }
  }
  // you can only win during your own turn
  function checkWin(S) {
    if (S.phase === 'setup' || S.phase === 'over' || points(S, S.turn) < goal(S)) return;
    S.winner = S.turn; S.phase = 'over'; note(S, `${who(S.turn)} won with ${points(S, S.turn)} points.`);
  }

  // whose decision the game is waiting for
  function actor(S) {
    if (S.phase === 'over') return null;
    if (S.phase === 'discard') return S.toDiscard[0];
    if (S.phase === 'offer') return S.offer.waiting.length ? S.offer.waiting[0] : S.offer.from;
    return S.turn;
  }

  // ---- the state machine ----
  const pay = (S, p, c) => c.forEach((k, g) => { S.hand[p][g] -= k; S.bank[g] += k; });
  const gain = (S, p, g, k = 1) => { const got = Math.min(k, S.bank[g]); S.bank[g] -= got; S.hand[p][g] += got; return got; };
  const names = a => a.map((k, g) => k ? `${k} ${RES[g]}` : '').filter(Boolean).join(', ') || 'nothing';
  const isRes = g => Number.isInteger(g) && g >= 0 && g < 5;
  const isBundle = a => Array.isArray(a) && a.length === 5 && a.every(k => Number.isInteger(k) && k >= 0);
  const need = (cond, why) => { if (!cond) throw new Error(why); };

  function rollDice(S) {
    if (!duel(S)) return [1 + random(S, 6), 1 + random(S, 6)];
    // balanced dice: one card for each of the 36 combinations, reshuffled when used up
    if (!S.diceDeck.length) S.diceDeck = shuffled(S, [...Array(36).keys()]);
    const c = S.diceDeck.pop();
    return [1 + (c / 6 | 0), 1 + c % 6];
  }
  function produce(S, n) {
    const due = RES.map(() => Array(S.n).fill(0));
    const stuck = S.map[S.monsoon]; // goods the robber is holding back
    if (stuck.n === n) for (const v of HEX[S.monsoon].v) if (S.built[v]) count(S, S.built[v].p, 'blocked', S.built[v].level);
    S.map.forEach((t, i) => { if (t.n !== n || i === S.monsoon) return; for (const v of HEX[i].v) if (S.built[v]) due[t.r][S.built[v].p] += S.built[v].level; });
    const got = Array.from({ length: S.n }, () => [0,0,0,0,0]);
    due.forEach((list, g) => {
      if (sum(list) > S.bank[g] && list.filter(x => x).length > 1) return; // bank short and more than one claimant: nobody
      list.forEach((k, q) => { if (k) { const x = gain(S, q, g, k); got[q][g] += x; tally(S, q, 'got', 'dice', x); } });
    });
    return got;
  }
  function moveTo(S, phase) { S.phase = phase; }
  function afterRobber(S) { moveTo(S, S.back); S.back = null; }
  function nextTurn(S) {
    S.turn = (S.turn + 1) % S.n; S.turnNo++; S.played = false; S.offered = false; S.dice = null; moveTo(S, 'roll'); checkWin(S);
  }

  const ACTIONS = {
    settle(S, p, { v }) {
      need(S.phase === 'setup' ? S.need === 'house' : S.phase === 'main', 'Not the time to build a settlement');
      need(houseSpots(S, p).includes(v), 'A settlement cannot go there');
      if (S.phase === 'main') { need(can(S, p, COST.house), 'Not enough goods'); spend(S, p, COST.house); }
      S.built[v] = { p, level: 1 };
      note(S, `${who(p)} built a settlement.`);
      if (S.phase === 'setup') {
        S.last = v; S.need = 'road';
        if (S.step >= S.n) { const got = [0,0,0,0,0]; for (const i of V[v].hex) if (S.map[i].r >= 0) got[S.map[i].r] += gain(S, p, S.map[i].r); tally(S, p, 'got', 'start', sum(got)); note(S, `${who(p)} collected ${names(got)}.`); }
      } else { awards(S); checkWin(S); }
    },
    road(S, p, { e }) {
      need(S.phase === 'setup' ? S.need === 'road' : S.phase === 'main' || S.phase === 'roads', 'Not the time to build a road');
      need(roadSpots(S, p).includes(e), 'A road cannot go there');
      if (S.phase === 'main') { need(can(S, p, COST.road), 'Not enough goods'); spend(S, p, COST.road); }
      S.road[e] = p + 1; note(S, `${who(p)} built a road.`);
      if (S.phase === 'setup') {
        S.step++; S.need = 'house';
        if (S.step >= S.order.length) { S.turn = S.order[0]; S.turnNo = 1; S.need = null; moveTo(S, 'roll'); } else S.turn = S.order[S.step];
        return;
      }
      awards(S);
      if (S.phase === 'roads' && (--S.free <= 0 || !roadSpots(S, p).length)) { S.free = 0; afterRobber(S); }
      checkWin(S);
    },
    city(S, p, { v }) {
      need(S.phase === 'main', 'Not the time to build');
      need(citySpots(S, p).includes(v), 'A city cannot go there');
      need(can(S, p, COST.city), 'Not enough goods');
      spend(S, p, COST.city); S.built[v] = { p, level: 2 }; note(S, `${who(p)} built a city.`); checkWin(S);
    },
    roll(S, p) {
      need(S.phase === 'roll', 'You cannot roll now');
      S.dice = rollDice(S);
      const n = S.dice[0] + S.dice[1];
      if (S.stats) S.stats.rolls[n]++;
      if (n !== 7) {
        const got = produce(S, n);
        note(S, `${who(p)} rolled ${n}. ` + (got.map((a, q) => sum(a) ? `${who(q)} +${names(a)}` : '').filter(Boolean).join('; ') || 'Nobody collects.'));
        return moveTo(S, 'main');
      }
      note(S, `${who(p)} rolled 7.`);
      S.back = 'main';
      S.toDiscard = [...Array(S.n).keys()].map(i => (p + i) % S.n).filter(q => sum(S.hand[q]) > handLimit(S));
      moveTo(S, S.toDiscard.length ? 'discard' : 'move');
    },
    discard(S, p, { cards }) {
      need(S.phase === 'discard', 'Nothing to discard now');
      need(isBundle(cards) && cards.every((k, g) => k <= S.hand[p][g]), 'You do not hold those goods');
      need(sum(cards) === Math.floor(sum(S.hand[p]) / 2), 'Discard exactly half, rounded down');
      pay(S, p, cards); tally(S, p, 'lost', 'seven', sum(cards)); note(S, `${who(p)} discarded ${sum(cards)} goods.`);
      S.toDiscard.shift();
      if (!S.toDiscard.length) moveTo(S, 'move');
    },
    rob(S, p, { hex }) {
      need(S.phase === 'move', 'Not the time to move the robber');
      need(robberSpots(S, p).includes(hex), 'The robber cannot go there');
      S.monsoon = hex; note(S, `${who(p)} moved the robber.`);
      const list = victims(S, p, hex);
      if (list.length > 1) moveTo(S, 'steal'); else { if (list.length) takeCard(S, p, list[0]); afterRobber(S); }
      checkWin(S);
    },
    steal(S, p, { from }) {
      need(S.phase === 'steal' && victims(S, p, S.monsoon).includes(from), 'You cannot steal from them');
      takeCard(S, p, from); afterRobber(S);
    },
    buy(S, p) {
      need(S.phase === 'main', 'Not the time to buy');
      need(S.deck.length, 'No cards left');
      need(can(S, p, COST.card), 'Not enough goods');
      spend(S, p, COST.card); const t = S.deck.pop(); S.cards[p].push({ t, turn: S.turnNo }); if (S.stats) S.stats.p[p].bought[t] = (S.stats.p[p].bought[t] || 0) + 1; note(S, `${who(p)} bought a card.`); checkWin(S);
    },
    play(S, p, { card }) {
      need(S.phase === 'roll' || S.phase === 'main', 'Not the time to play a card');
      need(playable(S, p, card), 'That card cannot be played now');
      if (card === 'paths') need(roadSpots(S, p).length, 'No room for a road');
      if (card === 'windfall') need(sum(S.bank), 'The bank is empty');
      S.cards[p].splice(S.cards[p].findIndex(c => c.t === card && c.turn < S.turnNo), 1); if (S.stats) S.stats.p[p].played[card] = (S.stats.p[p].played[card] || 0) + 1; S.played = true; S.back = S.phase;
      note(S, `${who(p)} played ${{ guard: 'Knight', paths: 'Road Building', windfall: 'Year of Plenty', corner: 'Monopoly' }[card]}.`);
      if (card === 'guard') { S.guards[p]++; moveTo(S, 'move'); awards(S); checkWin(S); }
      else if (card === 'paths') { S.free = Math.min(2, LIMIT.road - roadCount(S, p)); moveTo(S, 'roads'); }
      else if (card === 'windfall') { S.picks = Math.min(2, sum(S.bank)); moveTo(S, 'windfall'); }
      else moveTo(S, 'corner');
    },
    take(S, p, { res }) {
      need(S.phase === 'windfall' || S.phase === 'corner', 'Nothing to choose now');
      need(isRes(res), 'No such good');
      if (S.phase === 'windfall') {
        need(S.bank[res], 'The bank has none');
        tally(S, p, 'got', 'card', gain(S, p, res)); note(S, `${who(p)} took 1 ${RES[res]} from the bank.`);
        if (--S.picks <= 0) afterRobber(S);
      } else {
        let got = 0; for (let q = 0; q < S.n; q++) if (q !== p) { got += S.hand[q][res]; tally(S, q, 'lost', 'card', S.hand[q][res]); S.hand[q][res] = 0; }
        S.hand[p][res] += got; tally(S, p, 'got', 'card', got); note(S, `${who(p)} took all the ${RES[res]} (${got}).`); afterRobber(S);
      }
    },
    bank(S, p, { give, get }) {
      need(S.phase === 'main', 'Trade after rolling');
      need(isRes(give) && isRes(get) && give !== get, 'Choose two different goods');
      const k = rate(S, p, give);
      need(S.hand[p][give] >= k, `You need ${k} ${RES[give]}`);
      need(S.bank[get], 'The bank has none');
      S.hand[p][give] -= k; S.bank[give] += k; tally(S, p, 'lost', 'trade', k); tally(S, p, 'got', 'trade', gain(S, p, get)); count(S, p, 'trades'); note(S, `${who(p)} traded ${k} ${RES[give]} for 1 ${RES[get]} at the bank.`);
    },
    offer(S, p, { give, want }) {
      need(!duel(S), 'No player trading in 1v1');
      need(S.phase === 'main', 'Trade after rolling');
      need(isBundle(give) && isBundle(want) && sum(give) && sum(want) && give.every((k, g) => !k || !want[g]), 'Offer goods for different goods');
      need(give.every((k, g) => k <= S.hand[p][g]), 'You do not hold those goods');
      S.offer = { from: p, give: [...give], want: [...want], waiting: [...Array(S.n - 1).keys()].map(i => (p + 1 + i) % S.n), yes: [] };
      S.offered = true; note(S, `${who(p)} offered ${names(give)} for ${names(want)}.`); moveTo(S, 'offer');
    },
    answer(S, p, { yes }) {
      need(S.phase === 'offer' && S.offer.waiting[0] === p, 'No offer for you');
      if (yes) need(S.offer.want.every((k, g) => k <= S.hand[p][g]), 'You do not hold those goods');
      S.offer.waiting.shift(); if (yes) S.offer.yes.push(p);
      note(S, `${who(p)} ${yes ? 'accepted' : 'declined'}.`);
      if (!S.offer.waiting.length && !S.offer.yes.length) { S.offer = null; moveTo(S, 'main'); }
    },
    confirm(S, p, { with: q }) {
      need(S.phase === 'offer' && !S.offer.waiting.length && p === S.offer.from, 'No trade to confirm');
      if (q !== null) {
        need(S.offer.yes.includes(q), 'They did not accept');
        const { give, want } = S.offer;
        give.forEach((k, g) => { S.hand[p][g] -= k; S.hand[q][g] += k; }); want.forEach((k, g) => { S.hand[q][g] -= k; S.hand[p][g] += k; });
        for (const [a, out, in_] of [[p, give, want], [q, want, give]]) { tally(S, a, 'lost', 'trade', sum(out)); tally(S, a, 'got', 'trade', sum(in_)); count(S, a, 'trades'); }
        note(S, `${who(p)} traded ${names(give)} for ${names(want)} with ${who(q)}.`);
      } else note(S, `${who(p)} withdrew the offer.`);
      S.offer = null; moveTo(S, 'main');
    },
    end(S, p) {
      need(S.phase === 'main', 'You cannot end the turn now');
      note(S, `${who(p)} ended the turn.`); nextTurn(S);
    }
  };
  function takeCard(S, p, q) {
    const pool = S.hand[q].flatMap((k, g) => Array(k).fill(g)), g = pool[random(S, pool.length)];
    S.hand[q][g]--; S.hand[p][g]++;
    tally(S, q, 'lost', 'robber', 1); tally(S, p, 'got', 'robber', 1); count(S, q, 'robbed');
    note(S, `${who(p)} stole ${p === 0 || q === 0 ? RES[g] : 'a card'} from ${who(q)}.`);
  }

  // The only way to change a game. Returns null on success, or the reason the move was refused.
  function apply(S, action, player = actor(S)) {
    if (S.phase === 'over') return 'The game is over';
    if (!action || !Object.hasOwn(ACTIONS, action.type)) return 'Unknown action';
    if (player !== actor(S)) return 'Not your turn';
    const before = JSON.stringify(S);
    try { ACTIONS[action.type](S, player, action); return null; }
    catch (err) {
      const old = JSON.parse(before); for (const k of Object.keys(S)) delete S[k]; Object.assign(S, old); // never leave a half-made move
      return err.message;
    }
  }

  return { RES, COST, DECK, LIMIT, NAME, ODDS, HEX, V, E, ADJ, PORT_AT, TOKENS, CORNERS, spiral, mid, newGame, apply, actor, duel, goal, handLimit, sum, who, owns, roadCount, can, openSite, houseSpots, roadSpots, citySpots, rate, publicPoints, points, robberSpots, victims, playable, roadLength, awards, random };
})();
if (typeof module !== 'undefined') module.exports = KE;
