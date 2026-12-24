# Island Kampong: rules reference

References
- Colonist ranked 1v1 settings: https://blog.colonist.io/ranked-1v1-comprehensive-strategy-guide-colonist-io/
- CATAN base game rules: https://www.catan.com/understand-catan/game-rules

1v1: 15 points, discard half when holding 10+ on a 7, no player trading, friendly robber
(no blocking or robbing a rival on 2 open points or fewer), balanced dice (our own method:
a shuffled deck of the 36 two-die results). Four players: 10 points, discard at 8+, player trading, ordinary dice.

Deck (25): 14 Knights, 5 Victory Points, 2 Road Building, 2 Year of Plenty, 2 Monopoly.
Pieces each: 5 settlements, 4 cities, 15 roads.

Ports sit on the Colonist coast sides (types shuffled). Numbers use the A to R spiral from a random corner.

Code: kampong-engine.js (rules), kampong-ai.js (computer), kampong.js (screen).
Tests: `node --test tests/*.test.js`; simulations: `node tests/sim.js 200`.
