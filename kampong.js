/* ---------- Island Kampong: hex-board settling and trading ---------- */
(() => {
  const RES = ['timber', 'clay', 'goats', 'rice', 'tin'], ICON = ['🪵', '🧱', '🐐', '🌾', '⛏️'], TINT = ['#3f7d4a', '#c4673f', '#9ccc65', '#e8c54a', '#8d96a3'];
  const COST = { road: [1,1,0,0,0], house: [1,1,1,1,0], city: [0,0,0,2,3], card: [0,0,1,1,1] };
  const CARD = { guard: ['Guard', 'Move the monsoon and steal'], landmark: ['Landmark', '1 point, kept hidden'], paths: ['Gotong Royong', '2 free boardwalks'], windfall: ['Windfall', 'Take any 2 goods'], corner: ['Corner the Market', 'Take all of one good'] };
  const COLOUR = ['#d6342a', '#2b4f9c', '#e8891c', '#7b3fa0'], NAME = ['You', 'Blue', 'Orange', 'Purple'];
  const ODDS = n => n ? 6 - Math.abs(7 - n) : 0;

  // ---- geometry: pointy-top hexes in rows of 3,4,5,4,3 ----
  const W = Math.sqrt(3), HEX = [], V = [], E = [];
  [3,4,5,4,3].forEach((len, row) => { for (let i = 0; i < len; i++) HEX.push({ x: (i - (len - 1) / 2) * W, y: (row - 2) * 1.5, v: [] }); });
  const vid = new Map(), eid = new Map();
  for (const hx of HEX) {
    for (let k = 0; k < 6; k++) {
      const a = Math.PI / 180 * (60 * k - 90), x = hx.x + Math.cos(a), y = hx.y + Math.sin(a), key = Math.round(x * 100) + ',' + Math.round(y * 100); // rounding also folds -0 into 0
      if (!vid.has(key)) { vid.set(key, V.length); V.push({ x, y, hex: [], e: [], n: [] }); }
      hx.v.push(vid.get(key));
    }
  }
  HEX.forEach((hx, i) => hx.v.forEach((a, k) => {
    V[a].hex.push(i);
    const b = hx.v[(k + 1) % 6], key = Math.min(a, b) + '-' + Math.max(a, b);
    if (!eid.has(key)) { eid.set(key, E.length); E.push({ a, b, hex: 0 }); V[a].e.push(E.length - 1); V[b].e.push(E.length - 1); V[a].n.push(b); V[b].n.push(a); }
    E[eid.get(key)].hex++;
  }));
  const mid = e => ({ x: (V[E[e].a].x + V[E[e].b].x) / 2, y: (V[E[e].a].y + V[E[e].b].y) / 2 });
  const COAST = E.map((_, i) => i).filter(i => E[i].hex === 1).sort((a, b) => Math.atan2(mid(a).y, mid(a).x) - Math.atan2(mid(b).y, mid(b).x));
  const PORT_AT = [0,3,7,10,13,17,20,23,27].map(i => COAST[i]);
  const ADJ = HEX.map((a, i) => HEX.map((b, j) => i !== j && Math.hypot(a.x - b.x, a.y - b.y) < W + .1 ? j : -1).filter(j => j >= 0));

  // two-player rules: play to 15, no player trading, and the monsoon spares anyone still on their starting points
  const duel = S => S.n === 2, goal = S => duel(S) ? 15 : 10;
  const spared = (S, p, i) => duel(S) && HEX[i].v.some(v => { const b = S.built[v]; return b && b.p !== p && publicPoints(S, b.p) < 3; });
  const targets = (S, p) => HEX.map((_, i) => i).filter(i => i !== S.monsoon && !spared(S, p, i));

  // ---- setup ----
  function makeMap() {
    const land = shuffle([0,0,0,0, 2,2,2,2, 3,3,3,3, 1,1,1, 4,4,4, -1]);
    for (;;) {
      const nums = shuffle([2,3,3,4,4,5,5,6,6,8,8,9,9,10,10,11,11,12]);
      const map = land.map(r => ({ r, n: r < 0 ? 0 : nums.pop() }));
      if (map.every((h_, i) => (h_.n !== 6 && h_.n !== 8) || ADJ[i].every(j => map[j].n !== 6 && map[j].n !== 8))) return map;
    }
  }
  function newGame(n) {
    const map = makeMap(), first = rnd(n), order = [...Array(n).keys()].map(i => (first + i) % n);
    return {
      ver: 2, n, map, ports: shuffle([-1,-1,-1,-1,0,1,2,3,4]), monsoon: map.findIndex(h_ => h_.r < 0),
      built: Array(54).fill(null), road: Array(72).fill(0), hand: Array.from({ length: n }, () => [0,0,0,0,0]), bank: [19,19,19,19,19],
      deck: shuffle([...Array(14).fill('guard'), ...Array(5).fill('landmark'), 'paths','paths','windfall','windfall','corner','corner']),
      cards: Array.from({ length: n }, () => []), guards: Array(n).fill(0), longest: null, army: null,
      order: [...order, ...[...order].reverse()], step: 0, turn: order[0], round: 0, phase: 'setup', need: 'house', last: -1,
      free: 0, played: false, offered: false, dice: null, pick: null, offer: null, replies: null, mode: null, give: [0,0,0,0,0], want: [0,0,0,0,0], disc: null, winner: null,
      log: [order[0] === 0 ? 'You start. Tap a corner for your first stilt house.' : `${NAME[order[0]]} starts.`]
    };
  }
  const say = (S, t) => { S.log.push(t); if (S.log.length > 6) S.log.shift(); };
  const who = p => NAME[p], has_ = p => p ? 'has' : 'have';
  const sum = a => a.reduce((x, y) => x + y, 0);
  const icons = a => a.map((n, g) => ICON[g].repeat(n)).join('') || 'nothing';

  // ---- queries ----
  const owns = (S, p, level) => V.map((_, i) => i).filter(i => S.built[i]?.p === p && (!level || S.built[i].level === level));
  const roads = (S, p) => S.road.filter(o => o === p + 1).length;
  const can = (S, p, c) => c.every((n, g) => S.hand[p][g] >= n);
  const open = (S, v) => !S.built[v] && V[v].n.every(x => !S.built[x]);
  const houseSpots = (S, p) => V.map((_, i) => i).filter(v => open(S, v) && (S.phase === 'setup' || V[v].e.some(e => S.road[e] === p + 1)));
  const roadAt = (S, p, e) => !S.road[e] && [E[e].a, E[e].b].some(v => S.built[v]?.p === p || (!S.built[v] && V[v].e.some(x => S.road[x] === p + 1)));
  const roadSpots = (S, p) => roads(S, p) >= 15 ? [] : E.map((_, i) => i).filter(e => S.phase === 'setup' ? !S.road[e] && (E[e].a === S.last || E[e].b === S.last) : roadAt(S, p, e));
  const citySpots = (S, p) => owns(S, p, 2).length >= 4 ? [] : owns(S, p, 1);
  const canHouse = (S, p) => owns(S, p, 1).length < 5 && houseSpots(S, p).length > 0;
  const rate = (S, p, g) => { let best = 4; PORT_AT.forEach((e, i) => { if ([E[e].a, E[e].b].some(v => S.built[v]?.p === p)) { if (S.ports[i] === g) best = 2; else if (S.ports[i] < 0) best = Math.min(best, 3); } }); return best; };
  const hidden = (S, p) => S.cards[p].filter(c => c.t === 'landmark').length;
  const publicPoints = (S, p) => owns(S, p).reduce((a, v) => a + S.built[v].level, 0) + (S.longest === p ? 2 : 0) + (S.army === p ? 2 : 0);
  const points = (S, p) => publicPoints(S, p) + hidden(S, p);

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
    if (S.longest !== before && S.longest !== null) say(S, `${who(S.longest)} now ${has_(S.longest)} the longest road (+2).`);
    for (let p = 0; p < S.n; p++) if (S.guards[p] >= 3 && S.army !== p && (S.army === null || S.guards[p] > S.guards[S.army])) { S.army = p; say(S, `${who(p)} now ${has_(p)} the largest guard (+2).`); }
  }
  function checkWin(S) {
    if (S.phase === 'setup' || S.phase === 'over' || points(S, S.turn) < goal(S)) return;
    S.winner = S.turn; S.phase = 'over'; say(S, S.turn ? `${who(S.turn)} reaches ${points(S, S.turn)} points and wins.` : `You reach ${points(S, 0)} points. You win!`);
  }

  // ---- actions ----
  const pay = (S, p, c) => c.forEach((n, g) => { S.hand[p][g] -= n; S.bank[g] += n; });
  const gain = (S, p, g, n = 1) => { const k = Math.min(n, S.bank[g]); S.bank[g] -= k; S.hand[p][g] += k; return k; };
  function setupHouse(S, v) {
    const p = S.turn; S.built[v] = { p, level: 1 }; S.last = v; S.need = 'road';
    if (S.step >= S.n) for (const i of V[v].hex) if (S.map[i].r >= 0) gain(S, p, S.map[i].r);
  }
  function setupRoad(S, e) {
    S.road[e] = S.turn + 1; S.step++; S.need = 'house';
    if (S.step >= S.order.length) { S.turn = S.order[0]; S.phase = 'roll'; say(S, S.turn ? `${who(S.turn)} rolls first.` : 'Your turn. Roll the dice.'); }
    else S.turn = S.order[S.step];
  }
  function build(S, kind, at) {
    const p = S.turn;
    if (kind === 'road') { if (S.free) S.free--; else pay(S, p, COST.road); S.road[at] = p + 1; if (S.free && !roadSpots(S, p).length) S.free = 0; }
    else if (kind === 'house') { pay(S, p, COST.house); S.built[at] = { p, level: 1 }; say(S, `${who(p)} built a stilt house.`); }
    else { pay(S, p, COST.city); S.built[at].level = 2; say(S, `${who(p)} raised a shophouse.`); }
    S.mode = null; awards(S); checkWin(S);
  }
  function buyCard(S) { const p = S.turn; pay(S, p, COST.card); S.cards[p].push({ t: S.deck.pop(), at: S.round }); say(S, `${who(p)} bought a card.`); checkWin(S); }
  const playable = (S, p, t) => !S.played && S.cards[p].some(c => c.t === t && c.at < S.round);
  function useCard(S, t) {
    const p = S.turn; S.cards[p].splice(S.cards[p].findIndex(c => c.t === t && c.at < S.round), 1); S.played = true;
    say(S, `${who(p)} played ${CARD[t][0]}.`);
    if (t === 'guard') { S.guards[p]++; awards(S); S.back = S.phase; S.phase = 'move'; checkWin(S); }
    else if (t === 'paths') S.free = Math.min(2, 15 - roads(S, p), roadSpots(S, p).length ? 2 : 0);
  }
  function takeAll(S, g) { const p = S.turn; let got = 0; for (let q = 0; q < S.n; q++) if (q !== p) { got += S.hand[q][g]; S.hand[q][g] = 0; } S.hand[p][g] += got; say(S, `${who(p)} cornered ${RES[g]}: ${got} taken.`); }
  function roll(S, forced) {
    const d = forced || [1 + rnd(6), 1 + rnd(6)], n = d[0] + d[1], p = S.turn; S.dice = d;
    if (n === 7) {
      say(S, `${who(p)} rolled 7. Monsoon!`);
      S.back = 'main';
      for (let q = 1; q < S.n; q++) if (sum(S.hand[q]) > 7) botDiscard(S, q);
      if (sum(S.hand[0]) > 7) { S.disc = [0,0,0,0,0]; S.phase = 'discard'; } else S.phase = 'move';
      return;
    }
    const due = RES.map(() => Array(S.n).fill(0));
    S.map.forEach((hx, i) => { if (hx.n !== n || i === S.monsoon) return; for (const v of HEX[i].v) if (S.built[v]) due[hx.r][S.built[v].p] += S.built[v].level; });
    const got = Array.from({ length: S.n }, () => [0,0,0,0,0]);
    due.forEach((list, g) => { const claimers = list.filter(x => x).length; if (sum(list) > S.bank[g] && claimers > 1) return; list.forEach((k, q) => { if (k) got[q][g] += gain(S, q, g, k); }); });
    say(S, `${who(p)} rolled ${n}. ` + (got.map((a, q) => sum(a) ? `${who(q)} +${icons(a)}` : '').filter(Boolean).join(', ') || 'Nobody collects.'));
    S.phase = 'main';
  }
  function discard(S, q, drop) { drop.forEach((n, g) => { S.hand[q][g] -= n; S.bank[g] += n; }); say(S, `${who(q)} lost ${sum(drop)} goods to the flood.`); }
  function botDiscard(S, q) {
    const h_ = [...S.hand[q]], drop = [0,0,0,0,0];
    for (let k = sum(h_) >> 1; k > 0; k--) { const g = [0,1,2,3,4].filter(x => h_[x]).sort((a, b) => worth(S, q, minus(h_, b)) - worth(S, q, minus(h_, a)))[0]; h_[g]--; drop[g]++; }
    discard(S, q, drop);
  }
  const minus = (a, g) => a.map((n, i) => i === g ? n - 1 : n);
  const victims = (S, p, i) => [...new Set(HEX[i].v.map(v => S.built[v]?.p).filter(q => q !== undefined && q !== p && sum(S.hand[q])))];
  function moveMonsoon(S, i) {
    S.monsoon = i; const list = victims(S, S.turn, i);
    if (list.length > 1) { S.phase = 'steal'; S.pick = list; }
    else { if (list.length) steal(S, list[0]); else S.phase = S.back; }
  }
  function steal(S, q) {
    const p = S.turn, pool = S.hand[q].flatMap((n, g) => Array(n).fill(g)), g = pool[rnd(pool.length)];
    S.hand[q][g]--; S.hand[p][g]++; say(S, `${who(p)} stole ${p === 0 || q === 0 ? ICON[g] : 'a card'} from ${q ? who(q) : 'you'}.`); S.phase = S.back; S.pick = null;
  }
  function bankTrade(S, give, want) { const p = S.turn, k = rate(S, p, give); S.hand[p][give] -= k; S.bank[give] += k; gain(S, p, want); }
  function swap(S, a, b, give, want) { give.forEach((n, g) => { S.hand[a][g] -= n; S.hand[b][g] += n; }); want.forEach((n, g) => { S.hand[b][g] -= n; S.hand[a][g] += n; }); say(S, `${who(a)} traded ${icons(give)} for ${icons(want)} with ${b ? who(b) : 'you'}.`); }
  function endTurn(S) { S.turn = (S.turn + 1) % S.n; S.round++; S.phase = 'roll'; S.played = false; S.offered = false; S.free = 0; S.mode = null; S.replies = null; S.give = [0,0,0,0,0]; S.want = [0,0,0,0,0]; checkWin(S); }

  // ---- computer players ----
  const vValue = (S, p, v) => {
    const mine = new Set(owns(S, p).flatMap(x => V[x].hex.map(i => S.map[i].r)));
    let n = V[v].hex.reduce((a, i) => { const hx = S.map[i]; return hx.r < 0 ? a : a + ODDS(hx.n) * (mine.has(hx.r) ? 1 : 1.35) * (hx.r === 4 ? .9 : 1); }, 0);
    PORT_AT.forEach(e => { if (E[e].a === v || E[e].b === v) n += 1; });
    return n;
  };
  // how useful a hand is toward the things this player could build
  function worth(S, p, h_) {
    const goals = [[COST.city, owns(S, p, 1).length && owns(S, p, 2).length < 4 ? 3 : 0], [COST.house, canHouse(S, p) ? 3.2 : 1.4], [COST.road, canHouse(S, p) || roads(S, p) >= 15 ? .5 : 1.6], [COST.card, S.deck.length ? 1.3 : 0]];
    let v = sum(h_) * .04;
    for (const [c, weight] of goals) { const need = sum(c), got = c.reduce((a, n, g) => a + Math.min(n, h_[g]), 0); v += weight * (got / need) ** 2; }
    return v;
  }
  function botAccepts(S, q, give, want) { // q receives `give`, hands over `want`
    if (!want.every((n, g) => S.hand[q][g] >= n)) return false;
    if (publicPoints(S, S.turn) >= goal(S) - 2 && q !== S.turn) return false;
    const after = S.hand[q].map((n, g) => n + give[g] - want[g]);
    return worth(S, q, after) > worth(S, q, S.hand[q]) + .12;
  }
  // first boardwalk on the shortest route to the most attractive free corner
  function roadPlan(S, p) {
    const start = V.map((_, v) => v).filter(v => S.built[v]?.p === p || V[v].e.some(e => S.road[e] === p + 1));
    const seen = new Map(start.map(v => [v, { d: 0, first: null }])), q = [...start];
    let best = null;
    while (q.length) {
      const v = q.shift(), at = seen.get(v);
      if (at.d && open(S, v)) { const s = vValue(S, p, v) / (at.d + .5); if (!best || s > best.s) best = { s, e: at.first, d: at.d }; }
      if (at.d >= 4 || (S.built[v] && S.built[v].p !== p)) continue;
      for (const e of V[v].e) {
        if (S.road[e] && S.road[e] !== p + 1) continue;
        const u = E[e].a === v ? E[e].b : E[e].a, step = S.road[e] ? 0 : 1;
        if (!seen.has(u)) { seen.set(u, { d: at.d + step, first: at.first ?? (step ? e : null) }); q.push(u); }
      }
    }
    return best && best.e !== null && roadSpots(S, p).includes(best.e) ? best.e : null;
  }
  const bestOf = (list, f) => list.map(x => [f(x), x]).sort((a, b) => b[0] - a[0])[0]?.[1];
  const hexScore = (S, p, i) => HEX[i].v.reduce((a, v) => { const b = S.built[v]; if (!b) return a; const val = ODDS(S.map[i].n) * b.level; return a + (b.p === p ? -2.5 * val : val * (1 + publicPoints(S, b.p) / 5)); }, 0);
  const bestHex = (S, p) => bestOf(targets(S, p), i => hexScore(S, p, i) + Math.random());
  const blocked = (S, p) => HEX[S.monsoon].v.some(v => S.built[v]?.p === p) && S.map[S.monsoon].n;

  function botAct(S) { // one visible step for the player whose turn it is
    const p = S.turn;
    if (S.phase === 'setup') {
      if (S.need === 'house') setupHouse(S, bestOf(houseSpots(S, p), v => vValue(S, p, v) + Math.random()));
      else setupRoad(S, bestOf(roadSpots(S, p), e => { const u = E[e].a === S.last ? E[e].b : E[e].a; return Math.max(...V[u].n.filter(x => x !== S.last && open(S, x)).map(x => vValue(S, p, x)), 0) + Math.random(); }));
      return;
    }
    if (S.phase === 'move') return moveMonsoon(S, bestHex(S, p));
    if (S.phase === 'steal') return steal(S, bestOf(S.pick, q => publicPoints(S, q) * 10 + sum(S.hand[q])));
    if (S.phase === 'roll') {
      if (playable(S, p, 'guard') && (blocked(S, p) || (S.guards[p] >= 2 && S.army !== p))) return useCard(S, 'guard');
      return roll(S);
    }
    if (S.phase !== 'main') return;
    const h_ = S.hand[p];
    if (S.free) { const e = roadPlan(S, p) ?? bestOf(roadSpots(S, p), () => Math.random()); if (e === undefined) S.free = 0; else build(S, 'road', e); return; }
    if (citySpots(S, p).length && can(S, p, COST.city)) return build(S, 'city', bestOf(citySpots(S, p), v => vValue(S, p, v)));
    if (canHouse(S, p) && can(S, p, COST.house)) return build(S, 'house', bestOf(houseSpots(S, p), v => vValue(S, p, v)));
    if (playable(S, p, 'guard')) return useCard(S, 'guard');
    if (playable(S, p, 'paths') && roadSpots(S, p).length) return useCard(S, 'paths');
    if (playable(S, p, 'windfall')) { useCard(S, 'windfall'); for (let k = 0; k < 2; k++) { const g = bestOf([0,1,2,3,4].filter(x => S.bank[x]), x => worth(S, p, minus(S.hand[p], x).map((n, i) => i === x ? n + 2 : n))); gain(S, p, g); } return; }
    if (playable(S, p, 'corner')) { const g = bestOf([0,1,2,3,4], x => S.hand.reduce((a, hh, q) => a + (q === p ? 0 : hh[x]), 0)); if (S.hand.reduce((a, hh, q) => a + (q === p ? 0 : hh[g]), 0) >= 3) { useCard(S, 'corner'); return takeAll(S, g); } }
    const plan = roads(S, p) < 15 && can(S, p, COST.road) ? roadPlan(S, p) : null;
    if (plan !== null && !canHouse(S, p)) return build(S, 'road', plan);
    // chase the longest road when it is within reach
    if (can(S, p, COST.road) && S.longest !== p && roadLength(S, p) >= 4 && sum(h_) > 4) { const e = bestOf(roadSpots(S, p), x => { S.road[x] = p + 1; const l = roadLength(S, p); S.road[x] = 0; return l + Math.random(); }); if (e !== undefined) return build(S, 'road', e); }
    if (S.deck.length && can(S, p, COST.card) && (!canHouse(S, p) || sum(h_) > 5)) return buyCard(S);
    // bank or harbour trade when it clearly helps
    let deal = null;
    for (let a = 0; a < 5; a++) { const k = rate(S, p, a); if (h_[a] < k) continue; for (let b = 0; b < 5; b++) { if (a === b || !S.bank[b]) continue; const v = worth(S, p, h_.map((n, g) => n - (g === a ? k : 0) + (g === b ? 1 : 0))) - worth(S, p, h_); if (v > .25 && (!deal || v > deal.v)) deal = { v, a, b }; } }
    if (deal) { bankTrade(S, deal.a, deal.b); say(S, `${who(p)} traded with the bank.`); return; }
    if (!S.offered && !duel(S)) {
      S.offered = true;
      let best = null;
      for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) if (a !== b && h_[a]) for (const k of [1, 2]) {
        if (h_[a] < k) continue;
        const v = worth(S, p, h_.map((n, g) => n - (g === a ? k : 0) + (g === b ? 1 : 0))) - worth(S, p, h_) - k * .05;
        if (v > .2 && (!best || v > best.v)) best = { v, a, b, k };
      }
      if (best) {
        const give = [0,0,0,0,0], want = [0,0,0,0,0]; give[best.a] = best.k; want[best.b] = 1;
        S.offer = { from: p, give, want };
        if (S.hand[0][best.b] >= 1 && p !== 0 && publicPoints(S, p) < goal(S) - 1) { S.phase = 'offer'; return; }
        return settleOffer(S, false);
      }
    }
    say(S, `${who(p)} ended the turn.`); endTurn(S);
  }
  function settleOffer(S, accepted) {
    const { from, give, want } = S.offer;
    if (accepted) swap(S, from, 0, give, want);
    else { const q = [...Array(S.n).keys()].find(x => x && x !== from && botAccepts(S, x, give, want)); if (q !== undefined) swap(S, from, q, give, want); }
    S.offer = null; S.phase = 'main';
  }

  // ---- drawing ----
  const P = (x, y) => `${x.toFixed(3)},${y.toFixed(3)}`;
  function svg(S, spots) {
    let out = `<svg viewBox="-5.4 -4.85 10.8 9.7" role="img" aria-label="Island map">`;
    HEX.forEach((hx, i) => {
      const t = S.map[i];
      out += `<polygon points="${hx.v.map(v => P(V[v].x, V[v].y)).join(' ')}" fill="${t.r < 0 ? '#e6d3a3' : TINT[t.r]}" stroke="#f3e6c2" stroke-width=".09"/>`;
      out += `<text x="${hx.x}" y="${hx.y - .3}" font-size=".5" text-anchor="middle">${t.r < 0 ? '🏝️' : ICON[t.r]}</text>`;
      if (t.n) { const hot = ODDS(t.n) === 5; out += `<circle cx="${hx.x}" cy="${hx.y + .2}" r=".36" fill="#fffdf8"/><text x="${hx.x}" y="${hx.y + .28}" font-size=".38" font-weight="800" text-anchor="middle" fill="${hot ? '#c2241c' : '#222'}">${t.n}</text><text x="${hx.x}" y="${hx.y + .48}" font-size=".22" text-anchor="middle" fill="${hot ? '#c2241c' : '#555'}">${'•'.repeat(ODDS(t.n))}</text>`; }
      if (i === S.monsoon) out += `<circle cx="${hx.x + .42}" cy="${hx.y - .05}" r=".28" fill="#2a2f3a"/><text x="${hx.x + .42}" y="${hx.y + .07}" font-size=".34" text-anchor="middle">🌀</text>`;
    });
    PORT_AT.forEach((e, i) => {
      const m = mid(e), d = Math.hypot(m.x, m.y), x = m.x + m.x / d * .7, y = m.y + m.y / d * .7, g = S.ports[i];
      for (const v of [E[e].a, E[e].b]) out += `<line x1="${x}" y1="${y}" x2="${V[v].x}" y2="${V[v].y}" stroke="#fff" stroke-width=".05" stroke-dasharray=".1 .08"/>`;
      out += `<circle cx="${x}" cy="${y}" r=".37" fill="#fffdf8"/><text x="${x}" y="${y - .02}" font-size=".28" text-anchor="middle">${g < 0 ? '?' : ICON[g]}</text><text x="${x}" y="${y + .27}" font-size=".24" font-weight="700" text-anchor="middle" fill="#222">${g < 0 ? '3:1' : '2:1'}</text>`;
    });
    E.forEach((ed, i) => { const o = S.road[i]; if (!o) return; const a = V[ed.a], b = V[ed.b], at = t => P(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t).split(','); const [x1, y1] = at(.12), [x2, y2] = at(.88); out += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#fff" stroke-width=".22" stroke-linecap="round"/><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${COLOUR[o-1]}" stroke-width=".14" stroke-linecap="round"/>`; });
    V.forEach((vx, i) => {
      const b = S.built[i]; if (!b) return;
      const shape = b.level === 1 ? [[-.22,.2],[-.22,-.06],[0,-.28],[.22,-.06],[.22,.2]] : [[-.36,.24],[-.36,-.12],[-.18,-.34],[0,-.12],[0,-.02],[.34,-.02],[.34,.24]];
      out += `<polygon points="${shape.map(([x, y]) => P(vx.x + x, vx.y + y)).join(' ')}" fill="${COLOUR[b.p]}" stroke="#fff" stroke-width=".06"/>`;
    });
    if (spots.road) for (const e of spots.road) { const a = V[E[e].a], b = V[E[e].b], m = mid(e); out += `<g data-road="${e}" class="spot" role="button" aria-label="boardwalk spot ${e}"><line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="transparent" stroke-width=".55"/><circle cx="${m.x}" cy="${m.y}" r=".2" fill="#fff" stroke="#222" stroke-width=".05"/></g>`; }
    if (spots.vertex) for (const v of spots.vertex) out += `<g data-v="${v}" class="spot" role="button" aria-label="corner ${v}"><circle cx="${V[v].x}" cy="${V[v].y}" r=".42" fill="transparent"/><circle cx="${V[v].x}" cy="${V[v].y}" r=".24" fill="#fff" fill-opacity=".85" stroke="#222" stroke-width=".06"/></g>`;
    if (spots.hex) for (const i of spots.hex) out += `<g data-hex="${i}" class="spot" role="button" aria-label="tile ${i}"><circle cx="${HEX[i].x}" cy="${HEX[i].y}" r=".72" fill="#ffffff22" stroke="#fff" stroke-width=".08" stroke-dasharray=".2 .14"/></g>`;
    return out + '</svg>';
  }

  function render(root, S) {
    if (S.phase === 'pick') {
      root.append(msgEl('How many opponents?'), h('div', { className: 'row' }, btn('1 opponent · to 15', () => { Object.assign(S, newGame(2)); App.draw(); }), btn('3 opponents · to 10', () => { Object.assign(S, newGame(4)); App.draw(); })));
      return;
    }
    const me = S.hand[0], your = S.turn === 0, main = your && S.phase === 'main', act = f => () => { f(); App.draw(); };
    const setup = S.phase === 'setup';
    const spots = {
      vertex: your && setup && S.need === 'house' ? houseSpots(S, 0) : main && S.mode === 'house' ? houseSpots(S, 0) : main && S.mode === 'city' ? citySpots(S, 0) : null,
      road: your && setup && S.need === 'road' ? roadSpots(S, 0) : main && (S.mode === 'road' || S.free) ? roadSpots(S, 0) : null,
      hex: your && S.phase === 'move' ? targets(S, 0) : null
    };
    const map = h('div', { className: 'hexmap', innerHTML: svg(S, spots) });
    map.onclick = ev => {
      const t = ev.target.closest('.spot'); if (!t) return;
      const d = t.dataset;
      if (d.v !== undefined) { if (setup) { setupHouse(S, +d.v); say(S, 'Now lay a boardwalk from it.'); } else build(S, S.mode, +d.v); }
      else if (d.road !== undefined) { if (setup) setupRoad(S, +d.road); else build(S, 'road', +d.road); }
      else moveMonsoon(S, +d.hex);
      App.draw();
    };
    const prompt = S.phase === 'over' ? (S.winner ? `${who(S.winner)} wins.` : 'You win!')
      : S.phase === 'discard' ? `Monsoon: discard ${sum(me) >> 1} goods.` : S.phase === 'offer' ? `${who(S.offer.from)} offers you a trade.`
      : !your ? `${who(S.turn)} is playing…` : setup ? (S.need === 'house' ? 'Tap a corner for a stilt house.' : 'Tap a boardwalk next to it.')
      : S.phase === 'roll' ? 'Your turn. Roll the dice.' : S.phase === 'move' ? 'Tap a tile to move the monsoon.' : S.phase === 'steal' ? 'Choose who to steal from.'
      : S.free ? `Place ${S.free} free boardwalk${S.free > 1 ? 's' : ''}.` : S.mode ? 'Tap a marked spot.' : 'Trade, build or end your turn.';
    root.append(h('div', { className: 'kmsg' }, prompt), map);
    root.append(h('div', { className: 'klog' }, S.log.slice(-3).map(t => h('div', {}, t))));
    if (S.dice) root.append(h('div', { className: 'mute' }, `Dice ${S.dice[0]} + ${S.dice[1]} = ${S.dice[0] + S.dice[1]}`));

    if (S.phase === 'offer') root.append(h('div', { className: 'panel' }, `You give ${icons(S.offer.want)} and get ${icons(S.offer.give)}.`, h('div', { className: 'row' }, btn('Accept', act(() => settleOffer(S, true))), btn('Decline', act(() => settleOffer(S, false)), 'ghost'))));
    if (S.phase === 'discard') {
      const need = sum(me) >> 1, left = need - sum(S.disc);
      root.append(h('div', { className: 'panel' }, `Tap ${left} more: ${icons(S.disc)}`, h('div', { className: 'row' }, RES.map((r, g) => btn(`${ICON[g]} ${me[g] - S.disc[g]}`, act(() => S.disc[g]++), 'ghost', !left || me[g] <= S.disc[g]))),
        h('div', { className: 'row' }, btn('Discard', act(() => { discard(S, 0, S.disc); S.disc = null; S.phase = 'move'; }), '', left > 0), btn('Reset', act(() => S.disc = [0,0,0,0,0]), 'ghost'))));
    }
    if (your && S.phase === 'steal') root.append(h('div', { className: 'row' }, S.pick.map(q => btn(`${who(q)} (${sum(S.hand[q])} cards)`, act(() => steal(S, q))))));

    root.append(h('div', { className: 'goods' }, RES.map((r, g) => h('div', {}, h('span', {}, ICON[g]), h('b', {}, String(me[g])), h('small', {}, r)))));

    if (your && S.phase === 'roll') root.append(h('div', { className: 'row' }, btn('Roll dice', act(() => roll(S))), playable(S, 0, 'guard') ? btn('Play Guard first', act(() => useCard(S, 'guard')), 'ghost') : null));
    if (main && !S.free) {
      const mode = (m, t, ok) => btn(t, act(() => S.mode = S.mode === m ? null : m), S.mode === m ? '' : 'ghost', !ok);
      root.append(h('div', { className: 'row' },
        mode('road', `Boardwalk ${icons(COST.road)}`, can(S, 0, COST.road) && roadSpots(S, 0).length),
        mode('house', `Stilt house ${icons(COST.house)}`, can(S, 0, COST.house) && canHouse(S, 0)),
        mode('city', `Shophouse ${icons(COST.city)}`, can(S, 0, COST.city) && citySpots(S, 0).length),
        btn(`Card ${icons(COST.card)}`, act(() => buyCard(S)), 'ghost', !can(S, 0, COST.card) || !S.deck.length),
        btn('End turn', act(() => endTurn(S)))));
    }

    if (S.cards[0].length) {
      const kinds = [...new Set(S.cards[0].map(c => c.t))];
      root.append(h('div', { className: 'panel' }, h('b', {}, 'Your cards'), kinds.map(t => {
        const n = S.cards[0].filter(c => c.t === t).length, ok = your && (main || (t === 'guard' && S.phase === 'roll')) && !S.free && t !== 'landmark' && playable(S, 0, t);
        return h('div', { className: 'kcard' }, h('span', {}, `${CARD[t][0]}${n > 1 ? ' ×' + n : ''} · ${CARD[t][1]}`), t === 'landmark' ? null : btn('Play', act(() => { if (t === 'windfall') S.mode = 'windfall', S.pick = 2; else if (t === 'corner') S.mode = 'corner'; else return useCard(S, t); useCard(S, t); }), 'ghost', !ok));
      })));
    }
    if (main && (S.mode === 'windfall' || S.mode === 'corner')) root.append(h('div', { className: 'panel' }, S.mode === 'corner' ? 'Which good do you corner?' : `Pick ${S.pick} goods from the bank.`,
      h('div', { className: 'row' }, RES.map((r, g) => btn(ICON[g], act(() => { if (S.mode === 'corner') { takeAll(S, g); S.mode = null; } else { gain(S, 0, g); if (!--S.pick) { S.mode = null; S.pick = null; } } checkWin(S); }), 'ghost', S.mode === 'windfall' && !S.bank[g])))));

    if (main && !S.free) {
      const step = (list, g, d) => act(() => { list[g] = Math.max(0, list[g] + d); S.replies = null; });
      const line = (label, list, max) => h('div', { className: 'tline' }, h('em', {}, label), RES.map((r, g) => h('div', {}, h('button', { type: 'button', ariaLabel: `${label} more ${r}`, on: step(list, g, list[g] < max(g) ? 1 : 0) }, ICON[g]), h('b', {}, String(list[g])), h('button', { type: 'button', ariaLabel: `${label} less ${r}`, on: step(list, g, -1) }, '−'))));
      const some = sum(S.give) && sum(S.want) && S.give.every((n, g) => !n || !S.want[g]);
      const gi = S.give.findIndex(n => n), wi = S.want.findIndex(n => n);
      const bankOk = sum(S.want) === 1 && gi >= 0 && S.give.filter(n => n).length === 1 && S.give[gi] === rate(S, 0, gi) && gi !== wi && S.bank[wi] > 0;
      root.append(h('div', { className: 'panel' }, h('b', {}, duel(S) ? 'Bank and harbour trade' : 'Trade'), h('div', { className: 'mute' }, `Bank rates: ${RES.map((r, g) => `${ICON[g]}${rate(S, 0, g)}:1`).join(' ')}`),
        line('Give', S.give, g => me[g]), line('Get', S.want, () => 9),
        h('div', { className: 'row' }, duel(S) ? null : btn('Offer to players', act(() => { S.replies = [...Array(S.n).keys()].filter(q => q && botAccepts(S, q, S.give, S.want)); }), '', !some), btn('Trade with bank', act(() => { bankTrade(S, gi, wi); say(S, 'You traded with the bank.'); S.give = [0,0,0,0,0]; S.want = [0,0,0,0,0]; }), 'ghost', !bankOk)),
        S.replies ? h('div', { className: 'row' }, S.replies.length ? S.replies.map(q => btn(`Trade with ${who(q)}`, act(() => { swap(S, 0, q, S.give, S.want); S.give = [0,0,0,0,0]; S.want = [0,0,0,0,0]; S.replies = null; }))) : h('span', { className: 'mute' }, 'Nobody accepts that.')) : null));
    }

    root.append(h('div', { className: 'panel' }, [...Array(S.n).keys()].map(p => h('div', { className: 'kplayer' }, h('i', { className: 'p' + p }), h('span', {}, `${who(p)}: ${p ? publicPoints(S, p) : points(S, 0)} pts · ${sum(S.hand[p])} goods · ${S.cards[p].length} cards · ${S.guards[p]} guards · road ${roadLength(S, p)}${S.longest === p ? ' · longest road' : ''}${S.army === p ? ' · largest guard' : ''}`))), h('div', { className: 'mute' }, `First to ${goal(S)} points.${duel(S) ? ' No player trading. A player on 2 points cannot be robbed.' : ''}`)));
    if (S.phase === 'over') root.append(h('div', { className: 'row' }, btn('Play again', () => App.restart())));
  }

  Games.kampong = {
    cat: 'Board', name: 'Island Kampong', icon: '⬡', colour: '#1f7a6d', blurb: 'Settle the hex island, trade and build.', ver: 2,
    lab: { targets, publicPoints, newGame, botAct, settleOffer, botDiscard, discard, moveMonsoon, roll, endTurn, points, roadLength, awards, buyCard, useCard, build, V, E, HEX },
    rules: `Against 1 opponent: first to 15, no trading between players, and the monsoon cannot go beside a player who is still on their 2 starting points. Against 3: first to 10, with trading. Stilt house: 1 point (🪵🧱🐐🌾). Shophouse, an upgrade: 2 points (🌾🌾⛏️⛏️⛏️). Boardwalk: 🪵🧱. Card: 🐐🌾⛏️. Each roll pays every house on a matching tile; shophouses collect two. Houses never sit next to each other. A 7 brings the monsoon: anyone holding more than 7 goods discards half, then the roller moves the storm to block a tile and steals one good. Longest road (5 or more) and largest guard (3 or more Guard cards played) are worth 2 each. One card per turn, not on the turn you buy it. You can also trade with the bank at 4:1, or better through a harbour you have built on.`,
    init(o, prev) { return { ver: 2, phase: 'pick', n: 0 }; },
    render,
    tick(S) { if (!['pick', 'over', 'discard', 'offer'].includes(S.phase) && S.turn !== 0) App.later(() => botAct(S), 750); }
  };
})();
