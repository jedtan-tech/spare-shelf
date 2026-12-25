// node --test tests/
const test = require('node:test'), assert = require('node:assert');
const K = require('../kampong-engine.js'), A = require('../kampong-ai.js'), { play } = require('./sim.js');

const ok = (S, a, p) => assert.equal(K.apply(S, a, p ?? K.actor(S)), null, JSON.stringify(a));
const no = (S, a, p) => { const before = JSON.stringify(S); assert.notEqual(K.apply(S, a, p ?? K.actor(S)), null, JSON.stringify(a)); assert.equal(JSON.stringify(S), before, 'a refused move changes nothing'); };
// a game past setup, with a clean board, player 0 to act in the main phase
function table(n = 2, seed = 1) {
  const S = K.newGame({ n, seed });
  Object.assign(S, { phase: 'main', turn: 0, turnNo: 5, need: null, step: 2 * n, history: [] });
  return S;
}
const give = (S, p, h) => h.forEach((n, g) => { S.bank[g] -= n - S.hand[p][g]; S.hand[p][g] = n; });
const put = (S, v, p, level = 1) => S.built[v] = { p, level };
// a simple path of n edges along the coast, away from nothing in particular
function path(n, start = 0) {
  const edges = [], seen = new Set([start]);
  const go = v => { if (edges.length === n) return true; for (const e of K.V[v].e) { const u = K.E[e].a === v ? K.E[e].b : K.E[e].a; if (seen.has(u)) continue; seen.add(u); edges.push(e); if (go(u)) return true; edges.pop(); seen.delete(u); } return false; };
  go(start); return { edges, verts: [...seen] };
}
const roads = (S, p, edges) => edges.forEach(e => S.road[e] = p + 1);

test('board: 19 tiles, 54 corners, 72 paths, 9 ports, right mix, 6 and 8 apart', () => {
  assert.deepEqual([K.HEX.length, K.V.length, K.E.length, K.PORT_AT.length], [19, 54, 72, 9]);
  for (let seed = 0; seed < 200; seed++) {
    const S = K.newGame({ seed });
    assert.deepEqual([-1, 0, 1, 2, 3, 4].map(r => S.map.filter(t => t.r === r).length), [1, 4, 3, 4, 4, 3]);
    assert.deepEqual(S.map.map(t => t.n).filter(Boolean).sort((a, b) => a - b), [2,3,3,4,4,5,5,6,6,8,8,9,9,10,10,11,11,12]);
    S.map.forEach((t, i) => (t.n === 6 || t.n === 8) && K.ADJ[i].forEach(j => assert(S.map[j].n !== 6 && S.map[j].n !== 8)));
  }
});
test('deck: 25 cards as listed', () => {
  const S = K.newGame({ seed: 3 }), count = t => S.deck.filter(x => x === t).length;
  assert.equal(S.deck.length, 25);
  assert.deepEqual(['guard', 'landmark', 'paths', 'windfall', 'corner'].map(count), [14, 5, 2, 2, 2]);
});
test('1v1 plays to 15 with a 9-card limit, four players to 10 with 7', () => {
  assert.deepEqual([K.goal({ n: 2 }), K.handLimit({ n: 2 }), K.goal({ n: 4 }), K.handLimit({ n: 4 })], [15, 9, 10, 7]);
});
test('same seed and moves give the same game', () => {
  assert.equal(JSON.stringify(K.newGame({ seed: 9 }).map), JSON.stringify(K.newGame({ seed: 9 }).map));
});
test('setup: snake order, road touches the new settlement, second one pays out', () => {
  const S = K.newGame({ seed: 4 }), [a, b] = S.order;
  assert.deepEqual(S.order, [a, b, b, a]);
  no(S, { type: 'roll' }); no(S, { type: 'road', e: 0 });
  for (let i = 0; i < 4; i++) {
    const v = K.houseSpots(S, K.actor(S))[0], p = K.actor(S), before = K.sum(S.hand[p]);
    ok(S, { type: 'settle', v });
    assert.equal(K.sum(S.hand[p]) - before, i >= 2 ? K.V[v].hex.filter(h => S.map[h].r >= 0).length : 0);
    no(S, { type: 'road', e: K.E.findIndex(e => e.a !== v && e.b !== v) });
    ok(S, { type: 'road', e: K.roadSpots(S, p)[0] });
  }
  assert.equal(S.phase, 'roll'); assert.equal(S.turn, a);
});
test('only the player whose turn it is may move', () => { const S = table(); no(S, { type: 'end' }, 1); no(S, { type: 'nonsense' }); });
test('distance rule, road connection and cost', () => {
  const S = table(), { edges, verts } = path(3);
  give(S, 0, [5, 5, 5, 5, 0]); put(S, verts[0], 0); roads(S, 0, edges.slice(0, 1));
  no(S, { type: 'settle', v: verts[1] }); // next door
  no(S, { type: 'settle', v: verts[2] }); // no road there yet
  ok(S, { type: 'road', e: edges[1] });
  ok(S, { type: 'settle', v: verts[2] });
  assert.deepEqual(S.hand[0], [3, 3, 4, 4, 0]);
});
test('a rival settlement blocks building through it', () => {
  const S = table(), { edges, verts } = path(3);
  give(S, 0, [5, 5, 0, 0, 0]); roads(S, 0, edges.slice(0, 2)); put(S, verts[2], 1);
  assert(!K.roadSpots(S, 0).includes(edges[2])); no(S, { type: 'road', e: edges[2] });
});
test('cities: need your own settlement and 2 wheat 3 ore; 4 at most', () => {
  const S = table(); give(S, 0, [0, 0, 0, 10, 15]);
  const spots = []; for (let v = 0; v < 54 && spots.length < 5; v++) if (K.openSite(S, v)) { put(S, v, 0); spots.push(v); }
  for (let i = 0; i < 4; i++) ok(S, { type: 'city', v: spots[i] });
  no(S, { type: 'city', v: spots[4] });
});
test('5 settlements and 15 roads at most', () => {
  const S = table(); give(S, 0, [19, 19, 9, 9, 0]);
  let n = 0; for (let v = 0; v < 54 && n < 5; v++) if (K.openSite(S, v)) { put(S, v, 0); n++; }
  assert.deepEqual(K.houseSpots(S, 0), []);
  roads(S, 0, [...Array(15).keys()]); assert.deepEqual(K.roadSpots(S, 0), []);
});
test('production: settlement 1, city 2, robber blocks', () => {
  for (const robbed of [false, true]) {
    const S = table(), i = S.map.findIndex(t => t.r >= 0), r = S.map[i].r, n = S.map[i].n;
    S.map.forEach((t, j) => { if (j !== i && t.n === n) t.n = 0; });
    put(S, K.HEX[i].v[0], 0); put(S, K.HEX[i].v[3], 1, 2); S.monsoon = robbed ? i : S.map.findIndex(t => t.r < 0);
    S.phase = 'roll'; S.diceDeck = [(Math.min(6, n - 1) - 1) * 6 + (n - Math.min(6, n - 1) - 1)];
    ok(S, { type: 'roll' });
    assert.deepEqual([S.hand[0][r], S.hand[1][r]], robbed ? [0, 0] : [1, 2]);
  }
});
test('bank shortage: two claimants get nothing, a single claimant gets what is left', () => {
  for (const both of [true, false]) {
    const S = table(), i = S.map.findIndex(t => t.r >= 0), r = S.map[i].r, n = S.map[i].n;
    S.map.forEach((t, j) => { if (j !== i && t.n === n) t.n = 0; });
    put(S, K.HEX[i].v[0], 0, 2); if (both) put(S, K.HEX[i].v[3], 1);
    S.bank[r] = 1; S.phase = 'roll'; S.diceDeck = [(Math.min(6, n - 1) - 1) * 6 + (n - Math.min(6, n - 1) - 1)];
    ok(S, { type: 'roll' });
    assert.equal(S.hand[0][r], both ? 0 : 1); assert.equal(S.hand[1][r], 0);
  }
});
const SEVEN = 0 * 6 + 5;
test('a 7: 9 cards are safe, 10 must discard 5', () => {
  for (const [hand, phase] of [[[9,0,0,0,0], 'move'], [[10,0,0,0,0], 'discard']]) {
    const S = table(); give(S, 0, hand); S.phase = 'roll'; S.diceDeck = [SEVEN]; ok(S, { type: 'roll' });
    assert.equal(S.phase, phase);
    if (phase === 'discard') { no(S, { type: 'discard', cards: [4,0,0,0,0] }); no(S, { type: 'discard', cards: [0,5,0,0,0] }); ok(S, { type: 'discard', cards: [5,0,0,0,0] }); assert.equal(S.phase, 'move'); }
  }
});
test('friendly robber and stealing', () => {
  const S = table(), i = 9, v = K.HEX[i].v;
  S.monsoon = 0; put(S, v[0], 1); put(S, v[2], 1); give(S, 1, [1,0,0,0,0]); S.phase = 'move'; S.back = 'main';
  assert(!K.robberSpots(S, 0).includes(i), 'rival on 2 points is protected');
  no(S, { type: 'rob', hex: i }); no(S, { type: 'rob', hex: 0 });
  put(S, v[4], 1);
  ok(S, { type: 'rob', hex: i });
  assert.equal(S.hand[0][0], 1); assert.equal(S.hand[1][0], 0); assert.equal(S.phase, 'main');
});
test('bank and port trades only in 1v1', () => {
  const S = table(); give(S, 0, [4,0,0,0,0]); give(S, 1, [0,3,0,0,0]);
  no(S, { type: 'offer', give: [1,0,0,0,0], want: [0,1,0,0,0] });
  no(S, { type: 'bank', give: 0, get: 0 }); no(S, { type: 'bank', give: 1, get: 0 });
  ok(S, { type: 'bank', give: 0, get: 1 }); assert.deepEqual(S.hand[0], [0,1,0,0,0]);
});
test('port rates', () => {
  const S = table(), two = S.ports.findIndex(g => g === 2), any = S.ports.findIndex(g => g < 0);
  put(S, K.E[K.PORT_AT[two]].a, 0); assert.equal(K.rate(S, 0, 2), 2); assert.equal(K.rate(S, 0, 0), 4);
  put(S, K.E[K.PORT_AT[any]].a, 0); assert.equal(K.rate(S, 0, 0), 3); assert.equal(K.rate(S, 0, 2), 2);
});
test('player trade with four players', () => {
  const S = table(4); give(S, 0, [1,0,0,0,0]); give(S, 2, [0,1,0,0,0]);
  ok(S, { type: 'offer', give: [1,0,0,0,0], want: [0,1,0,0,0] });
  ok(S, { type: 'answer', yes: false }); ok(S, { type: 'answer', yes: true }); ok(S, { type: 'answer', yes: false });
  no(S, { type: 'confirm', with: 1 }); ok(S, { type: 'confirm', with: 2 });
  assert.deepEqual([S.hand[0], S.hand[2]], [[0,1,0,0,0], [1,0,0,0,0]]);
});
test('development cards: cost, not the turn bought, one per turn, allowed before rolling', () => {
  const S = table(); give(S, 0, [0,0,1,1,1]); S.deck.push('windfall'); ok(S, { type: 'buy' });
  no(S, { type: 'play', card: 'windfall' });
  S.turnNo++; S.cards[0].push({ t: 'guard', turn: 1 });
  S.phase = 'roll'; ok(S, { type: 'play', card: 'guard' }); assert.equal(S.phase, 'move'); assert.equal(S.guards[0], 1);
  ok(S, { type: 'rob', hex: K.robberSpots(S, 0)[0] }); assert.equal(S.phase, 'roll', 'still has to roll');
  no(S, { type: 'play', card: 'windfall' });
});
test('year of plenty, monopoly, road building', () => {
  let S = table(); S.cards[0] = [{ t: 'windfall', turn: 1 }]; ok(S, { type: 'play', card: 'windfall' });
  ok(S, { type: 'take', res: 4 }); ok(S, { type: 'take', res: 4 }); assert.equal(S.hand[0][4], 2); assert.equal(S.phase, 'main');
  S = table(); give(S, 1, [0,0,0,3,0]); S.cards[0] = [{ t: 'corner', turn: 1 }]; ok(S, { type: 'play', card: 'corner' }); ok(S, { type: 'take', res: 3 });
  assert.deepEqual([S.hand[0][3], S.hand[1][3]], [3, 0]);
  S = table(); put(S, 0, 0); S.cards[0] = [{ t: 'paths', turn: 1 }]; ok(S, { type: 'play', card: 'paths' });
  ok(S, { type: 'road', e: K.roadSpots(S, 0)[0] }); ok(S, { type: 'road', e: K.roadSpots(S, 0)[0] });
  assert.equal(K.roadCount(S, 0), 2); assert.equal(S.phase, 'main'); assert.equal(K.sum(S.hand[0]), 0);
});
test('longest road: 5 needed, ties keep the holder, a rival settlement breaks it', () => {
  const S = table(), { edges, verts } = path(6);
  roads(S, 0, edges.slice(0, 4)); K.awards(S); assert.equal(S.longest, null);
  roads(S, 0, edges); K.awards(S); assert.equal(S.longest, 0); assert.equal(K.publicPoints(S, 0), 2);
  const other = path(6, 53).edges; if (other.every(e => !S.road[e])) { roads(S, 1, other); K.awards(S); assert.equal(S.longest, 0, 'a tie does not take it'); }
  put(S, verts[3], 1); K.awards(S); assert.notEqual(S.longest, 0);
});
test('largest army: 3 knights, then strictly more', () => {
  const S = table(); S.guards = [2, 0]; K.awards(S); assert.equal(S.army, null);
  S.guards = [3, 0]; K.awards(S); assert.equal(S.army, 0);
  S.guards = [3, 3]; K.awards(S); assert.equal(S.army, 0);
  S.guards = [3, 4]; K.awards(S); assert.equal(S.army, 1);
});
test('you win only on your own turn, at 15', () => {
  const S = table(); S.cards[1] = Array(5).fill({ t: 'landmark', turn: 1 });
  let n = 0; for (let v = 0; v < 54 && n < 5; v++) if (K.openSite(S, v)) { put(S, v, 1, 2); n++; }
  assert.equal(K.points(S, 1), 15); assert.equal(S.winner, null);
  ok(S, { type: 'end' }); assert.equal(S.winner, 1); assert.equal(S.phase, 'over'); no(S, { type: 'end' });
});
test('balanced dice: each of the 36 combinations once per cycle', () => {
  const S = table(), seen = [];
  for (let i = 0; i < 36; i++) { S.phase = 'roll'; S.hand = [[0,0,0,0,0],[0,0,0,0,0]]; S.bank = [19,19,19,19,19]; ok(S, { type: 'roll' }); seen.push(S.dice.join()); }
  assert.equal(new Set(seen).size, 36);
});
test('random junk is refused without changing anything, or keeps the game consistent', () => {
  const { check } = require('./sim.js'), types = ['settle','road','city','roll','discard','rob','steal','buy','play','take','bank','offer','answer','confirm','end','toString','x'];
  for (let g = 0; g < 20; g++) {
    const S = K.newGame({ n: g % 2 ? 4 : 2, seed: g }); const r = n => Math.floor(Math.random() * n);
    const bundle = () => [0,1,2,3,4].map(() => r(4) - 1);
    for (let i = 0; i < 1500 && S.phase !== 'over'; i++) {
      const a = { type: types[r(types.length)], v: r(60) - 3, e: r(80) - 3, hex: r(24) - 2, res: r(8) - 1, give: r(2) ? r(6) : bundle(), get: r(6), want: bundle(), cards: bundle(), from: r(5), with: r(2) ? null : r(5), yes: r(2) === 1, card: ['guard','paths','windfall','corner','landmark','x'][r(6)] };
      const before = JSON.stringify(S);
      if (K.apply(S, a) !== null) assert.equal(JSON.stringify(S), before); else check(S);
      if (i % 3 === 0 && S.phase !== 'over') { ok(S, A.choose(S, 2)); check(S); }
    }
  }
});
test('computer-only games finish legally', () => { for (let i = 0; i < 20; i++) play(2, [3, 2], i); for (let i = 0; i < 5; i++) play(4, [1, 2, 3, 2], i); });
test('ports sit on the same nine coast sides as the Colonist board', () => {
  // midpoints read clockwise from the top-left tile: tile number and the side of it
  const side = { NW: [-.433, -.75], NE: [.433, -.75], E: [.866, 0], SE: [.433, .75], SW: [-.433, .75], W: [-.866, 0] };
  const want = [[0,'NW'], [1,'NE'], [6,'NE'], [11,'E'], [15,'SE'], [17,'SE'], [16,'SW'], [12,'W'], [3,'W']];
  want.forEach(([h, s], i) => {
    const m = K.mid(K.PORT_AT[i]);
    assert(Math.hypot(m.x - K.HEX[h].x - side[s][0], m.y - K.HEX[h].y - side[s][1]) < .01, `port ${i} is not on tile ${h} ${s}`);
  });
});
test('numbers follow the A to R spiral, and red numbers never touch', () => {
  assert.deepEqual(K.TOKENS, [5,2,6,3,8,10,9,12,11,4,8,10,9,4,5,6,3,11]);
  for (const corner of K.CORNERS) {
    const order = K.spiral(corner);
    assert.equal(order[0], corner); assert.equal(new Set(order).size, 19); assert.equal(order[18], 9);
    order.slice(1, 12).forEach((h, i) => assert(K.ADJ[order[i]].includes(h), 'outer ring is continuous'));
    for (let desert = 0; desert < 19; desert++) {
      const n = Array(19).fill(0), tokens = [...K.TOKENS];
      for (const i of order) if (i !== desert) n[i] = tokens.shift();
      n.forEach((v, i) => (v === 6 || v === 8) && K.ADJ[i].forEach(j => assert(n[j] !== 6 && n[j] !== 8, `corner ${corner} desert ${desert}`)));
    }
  }
});

test('end-of-game totals add up over whole computer games', () => {
  for (let seed = 0; seed < 60; seed++) {
    const n = seed % 3 ? 2 : 4, S = play(n, [2, 3, 2, 3], 9000 + seed);
    const P = S.stats.p, total = o => Object.values(o).reduce((a, b) => a + b, 0);
    P.forEach((x, p) => {
      assert.equal(total(x.got) - total(x.lost), K.sum(S.hand[p]), `cards in hand, seed ${seed} player ${p}`);
      assert.equal(total(x.bought) - total(x.played), S.cards[p].length, 'development cards held');
    });
    assert(S.stats.rolls.reduce((a, b) => a + b, 0) > 0);
    assert.equal(P.reduce((a, x) => a + total(x.bought), 0), 25 - S.deck.length);
  }
});

test('a game saved before totals existed still plays', () => {
  const S = K.newGame({ seed: 5 }); delete S.stats;
  let moves = 0;
  while (S.phase !== 'over') { assert(moves++ < 20000); assert.equal(K.apply(S, A.choose(S, 2)), null); }
  assert.equal(S.stats, undefined);
});
