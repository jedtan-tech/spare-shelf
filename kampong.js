/* Island Kampong: screen only, laid out for a sideways phone. Every tap becomes an action that the engine checks. */
(() => {
  const K = KE, { RES, COST, ODDS, HEX, V, E, PORT_AT, mid, sum, who } = K;
  const ICON = ['🌲', '🧱', '🐑', '🌾', '🪨'], TINT = ['#2e8b45', '#d5662f', '#97c93d', '#efc12f', '#9aa3ab'];
  const COLOUR = ['#d6342a', '#2468d8', '#e8891c', '#7b3fa0'], LEVEL = ['Easy', 'Medium', 'Hard'];
  const CARD = { guard: ['⚔️', 'Knight', 'Move the robber and steal'], landmark: ['🏆', 'Victory point', '1 point, kept hidden'], paths: ['🛣️', 'Road Building', '2 free roads'], windfall: ['🎁', 'Year of Plenty', 'Take any 2 cards'], corner: ['💰', 'Monopoly', 'Take all of one resource'] };
  const ROLL_MS = 900;
  const icons = a => a.map((n, g) => ICON[g].repeat(n)).join('') || 'nothing';
  const pretty = t => RES.reduce((s, r, g) => s.replace(new RegExp(`\\b${r}\\b`, 'g'), ICON[g]), t);
  const zero = () => [0,0,0,0,0];
  // choices being made on screen but not yet confirmed; not part of the game itself
  let ui = {}, shown = null, rolls = { seen: 0, at: 0 };
  const clear = () => ui = { mode: null, spot: null, pop: null, ask: null, give: zero(), want: zero(), drop: zero() };
  const dispatch = (S, action) => { const why = K.apply(S, action, 0); clear(); ui.error = why; App.draw(); };
  const act = f => () => { f(); App.draw(); };
  const rollCount = S => S.history.filter(x => / rolled /.test(x.t)).length;

  // ---- board ----
  const P = (x, y) => `${x.toFixed(3)},${y.toFixed(3)}`;
  const HOUSE = [[-.24,.22],[-.24,-.08],[0,-.3],[.24,-.08],[.24,.22]], CITY = [[-.4,.26],[-.4,-.14],[-.2,-.38],[0,-.14],[0,-.02],[.38,-.02],[.38,.26]];
  const shape = (x, y, p, level, extra = '') => `<polygon points="${(level === 1 ? HOUSE : CITY).map(([a, b]) => P(x + a, y + b)).join(' ')}" fill="${COLOUR[p]}" stroke="#fff" stroke-width=".065" stroke-linejoin="round" ${extra}/>`;
  const line = (e, colour, extra = '') => {
    const a = V[E[e].a], b = V[E[e].b], at = t => [a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t], [x1, y1] = at(.1), [x2, y2] = at(.9);
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#fff" stroke-width=".23" stroke-linecap="round" ${extra}/><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${colour}" stroke-width=".15" stroke-linecap="round" ${extra}/>`;
  };
  const hexPoints = (hx, k) => hx.v.map(v => P(hx.x + (V[v].x - hx.x) * k, hx.y + (V[v].y - hx.y) * k)).join(' ');
  function svg(S, spots) {
    let out = `<svg viewBox="-5.7 -5 11.4 10" role="img" aria-label="Island map">`;
    for (const hx of HEX) out += `<polygon points="${hexPoints(hx, 1.16)}" fill="#f0dca4" stroke="#8fd0e8" stroke-width=".12"/>`;
    HEX.forEach((hx, i) => {
      const t = S.map[i];
      out += `<polygon points="${hexPoints(hx, .97)}" fill="${t.r < 0 ? '#dcc98d' : TINT[t.r]}" stroke="#fbeec2" stroke-width=".07"/>`;
      out += `<text x="${hx.x}" y="${hx.y - .28}" font-size=".55" text-anchor="middle">${t.r < 0 ? '🌵' : ICON[t.r]}</text>`;
      if (t.n) { const hot = ODDS(t.n) === 5; out += `<rect x="${hx.x - .34}" y="${hx.y - .1}" width=".68" height=".64" rx=".1" fill="#f4f1e8"/><text x="${hx.x}" y="${hx.y + .28}" font-size=".41" font-weight="800" text-anchor="middle" fill="${hot ? '#c2241c' : '#1f3d22'}">${t.n}</text><text x="${hx.x}" y="${hx.y + .47}" font-size=".22" text-anchor="middle" fill="${hot ? '#c2241c' : '#1f3d22'}">${'•'.repeat(ODDS(t.n))}</text>`; }
      if (i === S.monsoon) out += `<g aria-label="robber" transform="translate(${hx.x + .5} ${hx.y + .1})"><ellipse cx="0" cy=".34" rx=".3" ry=".13" fill="#2f3238"/><path d="M-.24 .34Q-.2-.08 0-.08Q.2-.08 .24 .34Z" fill="#4a4e57" stroke="#fff" stroke-width=".04"/><circle cx="0" cy="-.2" r=".17" fill="#4a4e57" stroke="#fff" stroke-width=".04"/></g>`;
    });
    PORT_AT.forEach((e, i) => {
      // straight out from the middle of its own coast edge, with a pier to each of the two corners it serves
      const m = mid(e), own = HEX.find(hx => hx.v.includes(E[e].a) && hx.v.includes(E[e].b)), nx = m.x - own.x, ny = m.y - own.y, d = Math.hypot(nx, ny), x = m.x + nx / d * .86, y = m.y + ny / d * .86, g = S.ports[i];
      out += `<g data-port="${e}">`;
      for (const v of [E[e].a, E[e].b]) out += `<line x1="${x}" y1="${y}" x2="${V[v].x}" y2="${V[v].y}" stroke="#e8a53c" stroke-width=".17" stroke-dasharray=".11 .045"/><circle cx="${V[v].x}" cy="${V[v].y}" r=".11" fill="#7a4a1e" stroke="#fff" stroke-width=".035"/>`;
      out += `<circle cx="${x}" cy="${y}" r=".4" fill="${g < 0 ? '#fffdf4' : TINT[g]}" stroke="#fff" stroke-width=".07"/><text x="${x}" y="${y}" font-size=".3" text-anchor="middle">${g < 0 ? '?' : ICON[g]}</text><text x="${x}" y="${y + .27}" font-size=".22" font-weight="800" text-anchor="middle" fill="#111">${g < 0 ? '3:1' : '2:1'}</text></g>`;
    });
    S.road.forEach((o, i) => { if (o) out += line(i, COLOUR[o - 1]); });
    V.forEach((vx, i) => { const b = S.built[i]; if (b) out += shape(vx.x, vx.y, b.p, b.level); });
    for (const e of spots.road || []) { const a = V[E[e].a], b = V[E[e].b], m = mid(e); out += `<g data-road="${e}" class="spot" role="button" aria-label="road spot ${e}"><line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="transparent" stroke-width=".6"/>${ui.spot === e ? line(e, COLOUR[0]) : `<circle cx="${m.x}" cy="${m.y}" r=".21" fill="#fff" stroke="#222" stroke-width=".05"/>`}</g>`; }
    for (const v of spots.vertex || []) out += `<g data-v="${v}" class="spot" role="button" aria-label="corner ${v}"><circle cx="${V[v].x}" cy="${V[v].y}" r=".45" fill="transparent"/>${ui.spot === v ? shape(V[v].x, V[v].y, 0, ui.mode === 'city' ? 2 : 1) : `<circle cx="${V[v].x}" cy="${V[v].y}" r=".25" fill="#fff" fill-opacity=".9" stroke="#222" stroke-width=".06"/>`}</g>`;
    for (const i of spots.hex || []) out += `<g data-hex="${i}" class="spot" role="button" aria-label="tile ${i}"><circle cx="${HEX[i].x}" cy="${HEX[i].y}" r=".74" fill="${ui.spot === i ? '#00000066' : '#ffffff1f'}" stroke="#fff" stroke-width=".08" stroke-dasharray=".2 .14"/></g>`;
    return out + '</svg>';
  }

  // ---- dice ----
  const PIPS = { 1: [4], 2: [2,6], 3: [2,4,6], 4: [0,2,6,8], 5: [0,2,4,6,8], 6: [0,2,3,5,6,8] };
  const END = { 1: 'rotateY(0deg)', 6: 'rotateY(180deg)', 2: 'rotateY(-90deg)', 5: 'rotateY(90deg)', 3: 'rotateX(-90deg)', 4: 'rotateX(90deg)' };
  function die(value, elapsed, which) {
    const cube = h('div', { className: 'cube' + (elapsed < ROLL_MS ? ' rolling' + which : '') }, [1,2,3,4,5,6].map(f => h('div', { className: 'face f' + f }, [0,1,2,3,4,5,6,7,8].map(c => h('i', { className: PIPS[f].includes(c) ? 'on' : '' })))));
    cube.style.setProperty('--end', END[value]);
    cube.style.transform = END[value];
    cube.style.animationDelay = `-${elapsed}ms`; // a redraw in mid-roll carries on where it was
    const box = h('div', { className: 'die3d' }, cube); box.dataset.value = value; return box;
  }

  function pickScreen(root, S) {
    const level = S.level || 2;
    root.append(msgEl('New game'), h('p', { className: 'mute' }, 'Turn your phone sideways to play. Switch off rotation lock if the screen does not turn.'),
      h('div', { className: 'row' }, LEVEL.map((n, i) => btn(n, () => { S.level = i + 1; App.draw(); }, level === i + 1 ? '' : 'ghost'))),
      h('div', { className: 'row' }, btn('1 opponent · to 15', () => { Object.assign(S, K.newGame({ n: 2, level })); clear(); App.draw(); }), btn('3 opponents · to 10', () => { Object.assign(S, K.newGame({ n: 4, level })); clear(); App.draw(); })));
  }

  // ---- end of game ----
  const table = (S, heads, cells) => h('table', { className: 'kstats' },
    h('tr', {}, h('th', {}, ''), heads.map(t => h('th', {}, t))),
    [...Array(S.n).keys()].map(p => { const name = h('th', { scope: 'row' }, who(p)); name.style.setProperty('--c', COLOUR[p]); return h('tr', {}, name, cells(p).map(v => h('td', {}, String(v)))); }));
  const bars = (label, list) => {
    const top = Math.max(1, ...list.map(x => x[1]));
    return h('div', { className: 'kbars', role: 'img', ariaLabel: `${label}: ${list.map(x => `${x[2] || x[0]} ${x[1]}`).join(', ')}` }, list.map(([name, n, , cls]) => {
      const bar = h('i', { className: cls || '' }); bar.style.height = `${n / top * 100}%`;
      return h('div', {}, h('b', {}, String(n)), h('span', {}, bar), h('small', {}, name));
    }));
  };
  const KINDS = [['guard', 'Knight'], ['landmark', 'Point'], ['paths', 'Roads'], ['windfall', 'Plenty'], ['corner', 'Monopoly']];
  const TABS = {
    Overview: S => [table(S, ['Total', '🏠 Settle­ments', '🏙️ Cities', '🏆 Cards', '⚔️ Army', '🛣️ Road'], p => {
      const vp = S.cards[p].filter(c => c.t === 'landmark').length;
      return [K.points(S, p), K.owns(S, p, 1).length, 2 * K.owns(S, p, 2).length, vp, S.army === p ? 2 : 0, S.longest === p ? 2 : 0];
    }), h('p', { className: 'mute' }, 'Each column shows points, so two cities read as 4.')],
    Dice: S => [h('h4', {}, `${sum(S.stats.rolls)} rolls`), bars('Dice totals', S.stats.rolls.map((n, i) => [String(i), n, null, i === 7 ? 'seven' : '']).slice(2))],
    Cards: S => {
      const P = S.stats.p;
      return [h('h4', {}, 'Collected'), table(S, ['Total', 'Dice', 'Robber', 'Dev cards', 'Trades'], p => { const g = P[p].got; return [sum(Object.values(g)), g.dice + g.start, g.robber, g.card, g.trade]; }),
        h('h4', {}, 'Lost or spent'), table(S, ['Total', 'Building', 'Robber', '7s', 'Mono­poly', 'Trades'], p => { const l = P[p].lost; return [sum(Object.values(l)), l.spent, l.robber, l.seven, l.card, l.trade]; }),
        h('p', { className: 'mute' }, 'Dice includes your starting cards. Building includes buying dev cards.')];
    },
    'Dev cards': S => {
      const P = S.stats.p, drawn = KINDS.map(([t, name]) => [name, P.reduce((a, x) => a + (x.bought[t] || 0), 0)]);
      return [h('h4', {}, `${sum(drawn.map(x => x[1]))} cards drawn`), bars('Development cards drawn', drawn),
        h('h4', {}, 'Drawn by player'), table(S, [...KINDS.map(k => k[1]), 'Played'], p => [...KINDS.map(([t]) => P[p].bought[t] || 0), sum(Object.values(P[p].played))])];
    },
    Activity: S => [table(S, ['Bank and port trades', 'Times robbed', 'Cards blocked by robber', 'Cards lost to 7s'], p => { const x = S.stats.p[p]; return [x.trades, x.robbed, x.blocked, x.lost.seven]; }),
      S.n > 2 ? h('p', { className: 'mute' }, 'Trades with other players are counted in the first column.') : null]
  };
  function summary(S, title) {
    // a game started before totals were kept can only show its points
    const names = S.stats ? Object.keys(TABS) : ['Overview'], tab = names.includes(ui.end) ? ui.end : 'Overview';
    return h('div', { className: 'ct-end', role: 'dialog', ariaLabel: title },
      h('div', { className: 'kend-head' }, btn('Map', act(() => ui.seeMap = true), 'ghost'), h('div', {}, h('h3', {}, title), h('small', {}, `${S.turnNo} turns`)), btn('Play again', () => App.restart())),
      h('div', { className: 'kend-tabs', role: 'tablist' }, names.map(n => h('button', { type: 'button', role: 'tab', ariaSelected: String(n === tab), className: n === tab ? 'on' : '', on: act(() => ui.end = n) }, n))),
      h('div', { className: 'kend-body' }, TABS[tab](S), S.stats ? null : h('p', { className: 'mute' }, 'Full stats start with your next new game.')));
  }

  function render(root, S) {
    if (S.phase === 'pick') return pickScreen(root, S);
    if (shown !== S) { clear(); shown = S; rolls = { seen: rollCount(S), at: 0 }; }
    const count = rollCount(S); if (count !== rolls.seen) rolls = { seen: count, at: Date.now() };
    const me = S.hand[0], mine = K.actor(S) === 0, main = mine && S.phase === 'main', setup = S.phase === 'setup';

    // which spots can be tapped, and what tapping them means
    let kind = null; const spots = {};
    if (mine) {
      if (setup) kind = S.need === 'house' ? 'settle' : 'road';
      else if (S.phase === 'roads') kind = 'road';
      else if (S.phase === 'move') kind = 'rob';
      else if (main) kind = { house: 'settle', road: 'road', city: 'city' }[ui.mode] || null;
    }
    if (kind === 'settle') spots.vertex = K.houseSpots(S, 0);
    if (kind === 'city') spots.vertex = K.citySpots(S, 0);
    if (kind === 'road') spots.road = K.roadSpots(S, 0);
    if (kind === 'rob') spots.hex = K.robberSpots(S, 0);
    const map = h('div', { className: 'ct-map', innerHTML: svg(S, spots) });
    map.onclick = ev => {
      const t = ev.target.closest('.spot'); if (!t) return;
      const d = t.dataset; ui.spot = +(d.v ?? d.road ?? d.hex); ui.pop = null; App.draw();
    };

    const prompt = S.phase === 'over' ? (S.winner ? `${who(S.winner)} wins.` : 'You win!')
      : !mine ? `${who(K.actor(S))} is playing…`
      : S.phase === 'discard' ? `7 rolled: discard ${sum(me) >> 1}`
      : S.phase === 'offer' ? (S.offer.from ? `${who(S.offer.from)} offers a trade` : 'Choose who to trade with')
      : setup ? (S.need === 'house' ? 'Place a settlement' : 'Place a road next to it')
      : { roll: 'Your turn: tap the dice', move: 'Move the robber', steal: 'Choose who to rob', roads: `Place ${S.free} free road${S.free > 1 ? 's' : ''}`, windfall: `Take ${S.picks} card${S.picks > 1 ? 's' : ''}`, corner: 'Pick a resource to monopolise' }[S.phase]
      || (kind ? 'Tap a white dot' : 'Your turn');

    // dice sit on the board; tapping them rolls
    const elapsed = rolls.at ? Date.now() - rolls.at : ROLL_MS, values = S.dice || S.lastDice || [3, 4];
    if (S.dice) S.lastDice = S.dice;
    const canRoll = mine && S.phase === 'roll';
    const dice = h('button', { type: 'button', className: 'ct-dice' + (canRoll ? ' ready' : ''), ariaLabel: canRoll ? 'Roll dice' : S.dice ? `Dice show ${values[0]} and ${values[1]}` : 'Dice', disabled: !canRoll, on: () => dispatch(S, { type: 'roll' }) },
      die(values[0], elapsed, 'a'), die(values[1], elapsed, 'b'), S.dice && elapsed >= ROLL_MS ? h('b', {}, String(values[0] + values[1])) : null);

    // ---- popup: only one thing to answer at a time ----
    let pop = null;
    const sheet = (title, ...kids) => h('div', { className: 'ct-pop', role: 'dialog', ariaLabel: title }, h('h3', {}, title), kids);
    const row = (...kids) => h('div', { className: 'row' }, ...kids);
    const reader = (title, body) => { const el = sheet(title, h('div', { className: 'kread' }, body), row(btn('Close', act(() => ui.pop = null)))); el.classList.add('long'); return el; };
    if (ui.pop === 'rules') pop = reader('Rules', h('p', {}, Games.kampong.rules));
    else if (ui.pop === 'log') pop = reader('Turn history', h('div', { className: 'khist' }, [...S.history].reverse().map(x => h('div', {}, `${x.turn ? 'T' + x.turn : 'Setup'} · ${pretty(x.t)}`))));
    else if (ui.pop === 'new') pop = sheet('Leave this game and start again?', row(btn('Start again', () => { clear(); App.restart(); }), btn('Keep playing', act(() => ui.pop = null), 'ghost')));
    else if (mine && S.phase === 'discard') {
      const left = (sum(me) >> 1) - sum(ui.drop);
      pop = sheet(left ? `Discard ${left} more` : 'Discard these?', h('div', { className: 'mute' }, `Chosen: ${icons(ui.drop)}`), row(RES.map((r, g) => btn(`${ICON[g]} ${me[g] - ui.drop[g]}`, act(() => ui.drop[g]++), 'ghost', left <= 0 || me[g] <= ui.drop[g]))),
        row(btn('Discard', () => dispatch(S, { type: 'discard', cards: ui.drop }), '', left !== 0), btn('Reset', act(() => ui.drop = zero()), 'ghost')));
    } else if (mine && S.phase === 'steal') pop = sheet('Rob who?', row(K.victims(S, 0, S.monsoon).map(q => btn(`${who(q)} (${sum(S.hand[q])} cards)`, () => dispatch(S, { type: 'steal', from: q })))));
    else if (mine && (S.phase === 'windfall' || S.phase === 'corner')) pop = sheet(S.phase === 'windfall' ? `Year of Plenty: take ${S.picks}` : 'Monopoly: take all of', row(RES.map((r, g) => btn(`${ICON[g]} ${r}`, () => dispatch(S, { type: 'take', res: g }), 'ghost', S.phase === 'windfall' && !S.bank[g]))));
    else if (mine && S.phase === 'offer') {
      const o = S.offer;
      pop = o.waiting[0] === 0
        ? sheet(`${who(o.from)} offers a trade`, h('p', {}, `You give ${icons(o.want)} and get ${icons(o.give)}`), row(btn('Accept', () => dispatch(S, { type: 'answer', yes: true }), '', !o.want.every((n, g) => me[g] >= n)), btn('Decline', () => dispatch(S, { type: 'answer', yes: false }), 'ghost')))
        : sheet('Who do you trade with?', row(o.yes.map(q => btn(who(q), () => dispatch(S, { type: 'confirm', with: q }))), btn('Cancel', () => dispatch(S, { type: 'confirm', with: null }), 'ghost')));
    } else if (main && ui.pop === 'trade') {
      // 1v1 is bank only: pick one card to give and one to get. With more players, taps add up into an offer.
      const duel = K.duel(S), rate = g => K.rate(S, 0, g);
      const gi = ui.give.findIndex(n => n), wi = ui.want.findIndex(n => n);
      const bankOk = gi >= 0 && wi >= 0 && sum(ui.want) === 1 && ui.give.filter(n => n).length === 1 && ui.give[gi] === rate(gi) && gi !== wi && S.bank[wi] > 0;
      const some = sum(ui.give) && sum(ui.want) && ui.give.every((n, g) => !n || !ui.want[g]);
      const cards = (side, list, can, pick, under) => h('div', { className: 'tcards', role: 'group', ariaLabel: side }, RES.map((r, g) => {
        const c = h('button', { type: 'button', className: list[g] ? 'sel' : '', disabled: !can(g), ariaLabel: `${side} ${r}`, ariaPressed: String(!!list[g]), on: act(() => pick(g)) },
          h('span', {}, ICON[g]), h('small', {}, under(g)), list[g] ? h('b', {}, String(list[g])) : null);
        c.style.setProperty('--c', TINT[g]); return c;
      }));
      const giveCards = cards('Give', ui.give, g => duel ? me[g] >= rate(g) && !ui.want[g] : ui.give[g] < me[g],
        g => { if (duel) { const on = ui.give[g]; ui.give = zero(); if (!on) ui.give[g] = rate(g); } else ui.give[g]++; },
        g => `${rate(g)}:1 · have ${me[g]}`);
      const getCards = cards('Get', ui.want, g => duel ? S.bank[g] > 0 && !ui.give[g] : ui.want[g] < 9,
        g => { if (duel) { const on = ui.want[g]; ui.want = zero(); if (!on) ui.want[g] = 1; } else ui.want[g]++; },
        g => RES[g]);
      pop = sheet(duel ? 'Trade with bank or port' : 'Trade',
        h('h4', {}, 'You give'), giveCards, h('h4', {}, 'You get'), getCards,
        duel && !RES.some((r, g) => me[g] >= rate(g)) ? h('p', {}, 'Not enough of any one card to trade yet.') : null,
        row(btn(bankOk ? `Trade ${ui.give[gi]} ${ICON[gi]} for 1 ${ICON[wi]}` : 'Trade with bank', () => dispatch(S, { type: 'bank', give: gi, get: wi }), '', !bankOk),
          duel ? null : btn('Offer to players', () => dispatch(S, { type: 'offer', give: ui.give, want: ui.want }), '', !some),
          duel ? null : btn('Clear', act(() => { ui.give = zero(); ui.want = zero(); }), 'ghost'),
          btn('Close', act(() => { ui.pop = null; ui.give = zero(); ui.want = zero(); }), 'ghost')));
    } else if (mine && ui.pop === 'ask') pop = sheet(ui.ask.label, row(btn('Confirm', () => dispatch(S, ui.ask.action)), btn('Cancel', act(() => ui.pop = null), 'ghost')));

    // confirm bar for a chosen spot
    let confirm = null;
    if (kind && ui.spot !== null && !pop) {
      const action = kind === 'rob' ? { type: 'rob', hex: ui.spot } : kind === 'road' ? { type: 'road', e: ui.spot } : { type: kind, v: ui.spot };
      confirm = h('div', { className: 'ct-confirm' }, btn({ settle: '✓ Build settlement', city: '✓ Build city', road: '✓ Build road', rob: '✓ Move robber here' }[kind], () => dispatch(S, action)), btn('✕', act(() => ui.spot = null), 'light'));
    }

    const over = S.phase === 'over';
    if (over && ui.seeMap && !pop) confirm = h('div', { className: 'ct-confirm' }, btn('📊 Stats', act(() => ui.seeMap = false)), btn('Play again', () => App.restart(), 'light'));

    // ---- right column: log, bank, players ----
    const log = h('button', { type: 'button', className: 'ct-log', ariaLabel: 'Show turn history', on: act(() => ui.pop = 'log') }, S.history.slice(-12).map(x => h('div', {}, pretty(x.t))));
    const bank = h('div', { className: 'ct-bank' }, h('span', {}, '🏦'), RES.map((r, g) => h('span', { className: 'mini', title: `${r} in bank` }, ICON[g], h('b', {}, String(S.bank[g])))), h('span', { className: 'mini', title: 'development cards left' }, '🂠', h('b', {}, String(S.deck.length))));
    const stat = (icon, value, label, gold) => h('span', { className: 'stat' + (gold ? ' gold' : ''), title: label, ariaLabel: `${label}: ${value}` }, h('i', {}, icon), h('b', {}, String(value)));
    const player = p => {
      const el = h('div', { className: 'ct-player' + (K.actor(S) === p ? ' on' : '') + (p === 0 ? ' me' : '') },
        h('div', { className: 'who' }, h('strong', {}, who(p)), h('span', { className: 'vp', title: 'victory points' }, p ? String(K.publicPoints(S, p)) : K.points(S, 0) > K.publicPoints(S, 0) ? `${K.publicPoints(S, 0)} (${K.points(S, 0)})` : String(K.points(S, 0)))),
        stat('🂠', sum(S.hand[p]), 'resource cards', sum(S.hand[p]) > K.handLimit(S)), stat('❔', S.cards[p].length, 'development cards'),
        stat('⚔️', S.guards[p], S.army === p ? 'knights, holds Largest Army' : 'knights', S.army === p), stat('🛣️', K.roadLength(S, p), S.longest === p ? 'road length, holds Longest Road' : 'road length', S.longest === p));
      el.style.setProperty('--c', COLOUR[p]); return el;
    };
    const players = h('div', { className: 'ct-players' + (S.n > 2 ? ' many' : '') }, [...Array(S.n).keys()].slice(1).map(player), player(0));

    // ---- bottom: your hand and your actions ----
    const hand = h('div', { className: 'ct-hand' }, RES.map((r, g) => {
      const c = h('div', { className: 'res' + (me[g] ? '' : ' none'), title: r, ariaLabel: `${r}: ${me[g]}` }, h('span', {}, ICON[g]), h('b', {}, String(me[g])), h('small', {}, r));
      c.style.setProperty('--c', TINT[g]); return c;
    }), [...new Set(S.cards[0].map(c => c.t))].map(t => {
      const n = S.cards[0].filter(c => c.t === t).length, ok = mine && (S.phase === 'roll' || S.phase === 'main') && K.playable(S, 0, t) && (t !== 'paths' || K.roadSpots(S, 0).length);
      return h('button', { type: 'button', className: 'res dev' + (ok ? ' ready' : ''), title: CARD[t][2], ariaLabel: `${CARD[t][1]} card: ${n}`, disabled: !ok, on: act(() => { ui.ask = { label: `Play ${CARD[t][1]}? ${CARD[t][2]}.`, action: { type: 'play', card: t } }; ui.pop = 'ask'; ui.spot = null; }) },
        h('span', {}, CARD[t][0]), h('b', {}, String(n)), h('small', {}, CARD[t][1].split(' ')[0]));
    }));

    const tool = (label, icon, ok, on, badge, cost, active) => h('button', { type: 'button', className: 'ct-tool' + (active ? ' active' : ''), disabled: !ok, on, ariaLabel: label },
      h('span', { innerHTML: icon }), badge === null ? null : h('b', {}, String(badge)), h('small', {}, cost || label));
    const piece = pts => `<svg viewBox="-.45 -.45 .9 .75"><polygon points="${pts.map(a => a.join(',')).join(' ')}" fill="${COLOUR[0]}" stroke="#fff" stroke-width=".05"/></svg>`;
    const mode = m => act(() => { ui.mode = ui.mode === m ? null : m; ui.spot = null; ui.pop = null; });
    const tools = h('div', { className: 'ct-tools' },
      tool('Trade', '🔁', main, act(() => { ui.pop = 'trade'; ui.mode = ui.spot = null; }), null),
      tool('Buy card', '❔', main && K.can(S, 0, COST.card) && S.deck.length, act(() => { ui.ask = { label: 'Buy a development card?', action: { type: 'buy' } }; ui.pop = 'ask'; ui.mode = ui.spot = null; }), S.deck.length, icons(COST.card)),
      tool('Road', `<svg viewBox="0 0 10 10"><path d="M2 8L8 2" stroke="${COLOUR[0]}" stroke-width="2.6" stroke-linecap="round"/></svg>`, main && K.can(S, 0, COST.road) && K.roadSpots(S, 0).length, mode('road'), 15 - K.roadCount(S, 0), icons(COST.road), ui.mode === 'road'),
      tool('Settlement', piece(HOUSE), main && K.can(S, 0, COST.house) && K.houseSpots(S, 0).length, mode('house'), 5 - K.owns(S, 0, 1).length, icons(COST.house), ui.mode === 'house'),
      tool('City', piece(CITY), main && K.can(S, 0, COST.city) && K.citySpots(S, 0).length, mode('city'), 4 - K.owns(S, 0, 2).length, icons(COST.city), ui.mode === 'city'),
      tool('End turn', '⏩', main, act(() => { ui.ask = { label: 'End your turn?', action: { type: 'end' } }; ui.pop = 'ask'; ui.mode = ui.spot = null; }), null));

    const corner = (label, icon, on) => h('button', { type: 'button', ariaLabel: label, title: label, on }, icon);
    root.append(h('div', { className: 'ct' },
      h('div', { className: 'ct-board' }, map,
        h('div', { className: 'ct-menu' }, corner('Back to shelf', '←', () => App.open(null)), corner('New game', '🔄', act(() => ui.pop = 'new')), corner('Rules', '📖', act(() => ui.pop = 'rules'))),
        h('div', { className: 'ct-prompt', role: 'status' }, prompt, ui.error ? h('em', {}, ui.error) : null),
        dice, confirm, pop),
      h('div', { className: 'ct-side' }, log, bank, players),
      h('div', { className: 'ct-bar' }, hand, tools),
      over && !ui.seeMap ? summary(S, prompt) : null));
  }

  Games.kampong = {
    cat: 'Board', name: 'Island Kampong', icon: '⬡', colour: '#1f7a6d', blurb: 'Settle the hex island, build and outplay.', ver: 4, render,
    rules: `1 opponent: first to 15 points, discard half if you hold 10 or more when a 7 is rolled, no trading between players (bank and ports only), friendly robber (a rival on 2 open points or fewer cannot be blocked or robbed) and balanced dice. 3 opponents: first to 10, discard if you hold 8 or more, with player trading and ordinary dice. Ports sit where they do on the Colonist board, with their types shuffled. Number tokens follow the rulebook's A to R spiral from a random corner. Each side starts with two settlements and two roads; the second settlement collects cards. Settlement, 1 point: 🌲🧱🐑🌾 (5 each). City, 2 points: 🌾🌾🪨🪨🪨 (4 each). Road: 🌲🧱 (15 each). Development card: 🐑🌾🪨; the deck of 25 has 14 Knights, 5 Victory Points and 2 each of Road Building, Year of Plenty and Monopoly. Play one card per turn, before or after rolling, never one bought this turn. Settlements never sit next to each other. On a 7, discard half (rounded down), move the robber to a new tile and take one card from a rival there. If the bank cannot pay everyone owed a resource, nobody gets it. Longest Road (5 or more, a rival settlement breaks it) and Largest Army (3 or more Knights) are worth 2 points each. Bank trade 4:1, or 3:1 and 2:1 through your ports. You win only on your own turn.`,
    init(o, prev) { return { ver: 4, phase: 'pick', level: prev?.level || 2 }; },
    tick(S) {
      if (S.phase === 'pick' || S.phase === 'over' || K.actor(S) === 0) return;
      const wait = Math.max(750, ROLL_MS + 500 - (Date.now() - rolls.at));
      App.later(() => { const why = K.apply(S, KA.choose(S)); if (why) { console.error('Refused computer move:', why); K.apply(S, { type: S.phase === 'roll' ? 'roll' : 'end' }); } }, wait);
    }
  };
})();
