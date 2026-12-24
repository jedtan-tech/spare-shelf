// node tests/sim.js [games]: computer-only games, checking the board stays consistent after every move
const K = require('../kampong-engine.js'), A = require('../kampong-ai.js'), assert = require('node:assert');
function check(S) {
  for (let g = 0; g < 5; g++) assert.equal(S.bank[g] + S.hand.reduce((a, h) => a + h[g], 0), 19, 'goods are conserved');
  assert(S.bank.every(n => n >= 0) && S.hand.every(h => h.every(n => n >= 0)));
  for (let p = 0; p < S.n; p++) assert(K.owns(S, p, 1).length <= 5 && K.owns(S, p, 2).length <= 4 && K.roadCount(S, p) <= 15, 'piece limits');
  S.built.forEach((b, v) => b && assert(K.V[v].n.every(x => !S.built[x]), 'distance rule'));
  const held = S.deck.length + S.cards.reduce((a, c) => a + c.length, 0); assert(held <= 25);
}
function play(n, levels, seed) {
  const S = K.newGame({ n, seed }); let moves = 0;
  while (S.phase !== 'over') {
    assert(moves++ < 20000, `game ${seed} stuck in ${S.phase}`);
    const p = K.actor(S), action = A.choose(S, levels[p]), why = K.apply(S, action);
    assert.equal(why, null, `computer made an illegal move: ${JSON.stringify(action)} ${why}`);
    check(S);
  }
  assert(K.points(S, S.winner) >= K.goal(S)); assert.equal(S.winner, S.turn);
  return S;
}
function match(a, b, games) { // share of 1v1 games won by level a against level b, alternating seats
  let won = 0;
  for (let i = 0; i < games; i++) { const seat = i % 2, S = play(2, seat ? [b, a] : [a, b], 1000 + i); if (S.winner === seat) won++; }
  return won / games;
}
module.exports = { play, match, check };
if (require.main === module) {
  const games = +process.argv[2] || 200;
  for (const [a, b] of [[2, 1], [3, 1], [3, 2]]) console.log(`level ${a} beats level ${b}: ${(100 * match(a, b, games)).toFixed(0)}% of ${games}`);
  for (let i = 0; i < games / 4; i++) play(4, [2, 3, 2, 1], 5000 + i);
  console.log(`${games / 4} four-player games finished`);
}
