/* Island Kampong: computer players. Reads the public board and its own hand; only ever returns an action for the engine to check. */
const KA = (K => {
  const { RES, COST, ODDS, HEX, V, E, PORT_AT, sum, owns, roadCount, can, openSite, houseSpots, roadSpots, citySpots, rate, publicPoints, points, robberSpots, victims, playable, roadLength, goal, handLimit, duel } = K;
  const ALL = [0,1,2,3,4];
  const best = (list, f) => { let top, v = -Infinity; for (const x of list) { const s = f(x); if (s > v) { v = s; top = x; } } return top; };
  const noise = k => Math.random() * k;
  const add = (h, g, k) => h.map((n, i) => i === g ? n + k : n);
  const minusCost = (h, c) => h.map((n, i) => n - c[i]);

  function corner(S, p, v, level) {
    const have = new Set(owns(S, p).flatMap(x => V[x].hex.map(i => S.map[i].r)));
    const nums = new Set(owns(S, p).flatMap(x => V[x].hex.map(i => S.map[i].n)));
    let score = 0;
    // scarce goods are worth more on this particular island
    const supply = ALL.map(g => S.map.reduce((a, t) => a + (t.r === g ? ODDS(t.n) : 0), 0));
    const seen = new Set();
    for (const i of V[v].hex) {
      const t = S.map[i]; if (t.r < 0) continue;
      let value = ODDS(t.n) * (have.has(t.r) || seen.has(t.r) ? 1 : 1.35);
      if (level === 3) value *= Math.min(1.35, Math.max(.85, 11 / (supply[t.r] || 11))) * [1.05, 1, .95, 1.12, 1.08][t.r] * (nums.has(t.n) ? .93 : 1);
      score += value; seen.add(t.r);
    }
    PORT_AT.forEach((e, i) => {
      if (E[e].a !== v && E[e].b !== v) return;
      const g = S.ports[i];
      score += level === 3 && g >= 0 ? .4 + owns(S, p).flatMap(x => V[x].hex).concat(V[v].hex).reduce((a, h) => a + (S.map[h].r === g ? ODDS(S.map[h].n) : 0), 0) * .18 : 1;
    });
    return score;
  }
  // how useful a hand is toward the things this player could build
  function worth(S, p, h) {
    const open = hasSite(S, p);
    const goals = [[COST.city, owns(S, p, 1).length && owns(S, p, 2).length < 4 ? 3 : 0], [COST.house, open ? 3.2 : 1.4], [COST.road, open || roadCount(S, p) >= 15 ? .5 : 1.6], [COST.card, S.deck.length ? 1.3 : 0]];
    let v = sum(h) * .04;
    for (const [c, weight] of goals) v += weight * (c.reduce((a, n, g) => a + Math.min(n, h[g]), 0) / sum(c)) ** 2;
    return v;
  }
  const hasSite = (S, p) => houseSpots(S, p).length > 0;

  // first boardwalk on the shortest route to the most attractive free corner
  function roadPlan(S, p, level) {
    const start = V.map((_, v) => v).filter(v => S.built[v]?.p === p || V[v].e.some(e => S.road[e] === p + 1));
    const seen = new Map(start.map(v => [v, { d: 0, first: null }])), queue = [...start], legal = roadSpots(S, p);
    let top = null;
    while (queue.length) {
      const v = queue.shift(), at = seen.get(v);
      if (at.d && openSite(S, v)) { const s = corner(S, p, v, level) / (at.d + .5); if (legal.includes(at.first) && (!top || s > top.s)) top = { s, e: at.first }; }
      if (at.d >= 4 || (S.built[v] && S.built[v].p !== p)) continue;
      for (const e of V[v].e) {
        if (S.road[e] && S.road[e] !== p + 1) continue;
        const u = E[e].a === v ? E[e].b : E[e].a, step = S.road[e] ? 0 : 1;
        if (!seen.has(u)) { seen.set(u, { d: at.d + step, first: at.first ?? (step ? e : null) }); queue.push(u); }
      }
    }
    return top ? top.e : null;
  }
  const lengthWith = (S, p, e) => { S.road[e] = p + 1; const l = roadLength(S, p); S.road[e] = 0; return l; };

  function robScore(S, p, i, level) {
    let v = 0;
    for (const x of HEX[i].v) {
      const b = S.built[x]; if (!b) continue;
      let val = ODDS(S.map[i].n) * b.level;
      if (b.p === p) { v -= 2.5 * val; continue; }
      // 1v1 guide advice: choke rice first, then tin, then goats
      if (level === 3) val *= ({ 3: 1.35, 4: 1.25, 2: 1.1 })[S.map[i].r] || 1;
      v += val * (1 + publicPoints(S, b.p) / goal(S));
    }
    if (level === 3 && victims(S, p, i).length) v += 1.5;
    return v;
  }
  function discardChoice(S, p, level) {
    let h = [...S.hand[p]]; const drop = [0,0,0,0,0];
    for (let k = sum(h) >> 1; k > 0; k--) {
      const list = ALL.filter(g => h[g]);
      const g = level === 1 ? list[Math.floor(noise(list.length))] : best(list, x => worth(S, p, add(h, x, -1)));
      h = add(h, g, -1); drop[g]++;
    }
    return drop;
  }
  // bank trades that finish a build this turn (hard), or clearly improve the hand (medium)
  function bankMove(S, p, level) {
    const h = S.hand[p];
    if (level === 3) {
      const targets = [[COST.city, citySpots(S, p).length], [COST.house, houseSpots(S, p).length], [COST.card, S.deck.length && sum(h) > handLimit(S) - 3], [COST.road, !hasSite(S, p) && roadSpots(S, p).length]];
      for (const [cost, ok] of targets) {
        if (!ok || can(S, p, cost)) continue;
        const short = ALL.filter(g => h[g] < cost[g]), missing = short.reduce((a, g) => a + cost[g] - h[g], 0);
        const power = ALL.reduce((a, g) => a + Math.floor(Math.max(0, h[g] - cost[g]) / rate(S, p, g)), 0);
        if (power < missing || !short.every(g => S.bank[g])) continue;
        const give = ALL.find(g => h[g] - cost[g] >= rate(S, p, g));
        return { type: 'bank', give, get: short[0] };
      }
    }
    let deal = null;
    for (const a of ALL) {
      const k = rate(S, p, a); if (h[a] < k) continue;
      for (const b of ALL) {
        if (a === b || !S.bank[b]) continue;
        const v = worth(S, p, add(add(h, a, -k), b, 1)) - worth(S, p, h);
        if (v > (level === 3 ? .45 : .25) && (!deal || v > deal.v)) deal = { v, type: 'bank', give: a, get: b };
      }
    }
    return deal && { type: 'bank', give: deal.give, get: deal.get };
  }
  const likes = (S, p, give, want) => worth(S, p, S.hand[p].map((n, g) => n + give[g] - want[g])) > worth(S, p, S.hand[p]) + .12;

  function choose(S, level = S.level) {
    const p = K.actor(S), h = S.hand[p], easy = level === 1, jitter = easy ? 9 : level === 2 ? 1.5 : .2;
    switch (S.phase) {
      case 'setup':
        if (S.need === 'house') return { type: 'settle', v: best(houseSpots(S, p), v => corner(S, p, v, level) + noise(jitter)) };
        return { type: 'road', e: best(roadSpots(S, p), e => { const u = E[e].a === S.last ? E[e].b : E[e].a; return Math.max(0, ...V[u].n.filter(x => x !== S.last && openSite(S, x)).map(x => corner(S, p, x, level))) + noise(jitter); }) };
      case 'discard': return { type: 'discard', cards: discardChoice(S, p, level) };
      case 'move': return { type: 'rob', hex: best(robberSpots(S, p), i => easy ? noise(1) : robScore(S, p, i, level) + noise(.5)) };
      case 'steal': return { type: 'steal', from: best(victims(S, p, S.monsoon), q => publicPoints(S, q) * 10 + sum(S.hand[q])) };
      case 'roads': {
        const e = (level > 1 && S.longest !== p && roadLength(S, p) >= 3 ? best(roadSpots(S, p), x => lengthWith(S, p, x) + noise(.5)) : null) ?? (easy ? null : roadPlan(S, p, level)) ?? best(roadSpots(S, p), () => noise(1));
        return { type: 'road', e };
      }
      case 'windfall': return { type: 'take', res: best(ALL.filter(g => S.bank[g]), g => worth(S, p, add(h, g, 2)) + noise(easy ? 3 : .05)) };
      case 'corner': return { type: 'take', res: best(ALL, g => 19 - S.bank[g] - h[g] + noise(easy ? 6 : .1)) };
      case 'offer': {
        const o = S.offer;
        if (o.waiting.length) {
          const able = o.want.every((n, g) => h[g] >= n);
          return { type: 'answer', yes: able && publicPoints(S, o.from) < goal(S) - 2 && likes(S, p, o.give, o.want) };
        }
        return { type: 'confirm', with: best(o.yes, q => -publicPoints(S, q)) };
      }
    }
    const card = t => playable(S, p, t);
    const blocked = HEX[S.monsoon].v.some(v => S.built[v]?.p === p) && S.map[S.monsoon].n;
    const guard = card('guard') && !easy && robberSpots(S, p).length && (blocked || (S.guards[p] >= (level === 3 ? 2 : 2) && S.army !== p));
    if (S.phase === 'roll') return guard ? { type: 'play', card: 'guard' } : { type: 'roll' };
    // main phase
    const city = () => citySpots(S, p).length && can(S, p, COST.city) ? { type: 'city', v: best(citySpots(S, p), v => corner(S, p, v, level) + noise(jitter)) } : null;
    const house = () => can(S, p, COST.house) && hasSite(S, p) ? { type: 'settle', v: best(houseSpots(S, p), v => corner(S, p, v, level) + noise(jitter)) } : null;
    if (easy) {
      if (Math.random() < .25) return { type: 'end' };
      const move = city() || house();
      if (move) return move;
      if (card('guard') && Math.random() < .5) return { type: 'play', card: 'guard' };
      for (const t of ['windfall', 'corner']) if (card(t) && Math.random() < .5) return { type: 'play', card: t };
      if (card('paths') && roadSpots(S, p).length) return { type: 'play', card: 'paths' };
      if (S.deck.length && can(S, p, COST.card) && Math.random() < .4) return { type: 'buy' };
      if (!hasSite(S, p) && can(S, p, COST.road) && roadSpots(S, p).length) return { type: 'road', e: best(roadSpots(S, p), () => noise(1)) };
      const give = ALL.find(g => h[g] >= rate(S, p, g) + 2), get = ALL.find(g => !h[g] && S.bank[g] && g !== give);
      return give !== undefined && get !== undefined ? { type: 'bank', give, get } : { type: 'end' };
    }
    const move = city() || house();
    if (move) return move;
    if (guard) return { type: 'play', card: 'guard' };
    if (card('guard') && level === 3 && S.army !== p) return { type: 'play', card: 'guard' };
    if (card('paths') && roadSpots(S, p).length) return { type: 'play', card: 'paths' };
    if (card('windfall') && sum(S.bank)) return { type: 'play', card: 'windfall' };
    if (card('corner') && Math.max(...ALL.map(g => 19 - S.bank[g] - h[g])) >= (level === 3 ? 4 : 3)) return { type: 'play', card: 'corner' };
    if (can(S, p, COST.road) && roadSpots(S, p).length) {
      const plan = !hasSite(S, p) ? roadPlan(S, p, level) : null;
      if (plan !== null) return { type: 'road', e: plan };
      const len = roadLength(S, p);
      if (S.longest !== p && len >= 4 && sum(h) > 4) {
        const e = best(roadSpots(S, p), x => lengthWith(S, p, x) + noise(.5));
        if (level === 2 || lengthWith(S, p, e) > len) return { type: 'road', e };
      }
    }
    if (S.deck.length && can(S, p, COST.card) && (!hasSite(S, p) || sum(h) > 5)) return { type: 'buy' };
    const deal = bankMove(S, p, level);
    if (deal) return deal;
    if (!duel(S) && !S.offered) {
      let top = null;
      for (const a of ALL) for (const b of ALL) if (a !== b) for (const k of [1, 2]) {
        if (h[a] < k) continue;
        const v = worth(S, p, add(add(h, a, -k), b, 1)) - worth(S, p, h) - k * .05;
        if (v > .2 && (!top || v > top.v)) top = { v, a, b, k };
      }
      if (top) return { type: 'offer', give: add([0,0,0,0,0], top.a, top.k), want: add([0,0,0,0,0], top.b, 1) };
    }
    return { type: 'end' };
  }
  return { choose, worth, corner };
})(typeof module !== 'undefined' ? require('./kampong-engine.js') : KE);
if (typeof module !== 'undefined') module.exports = KA;
